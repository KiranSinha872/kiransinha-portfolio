import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { fileError, mediaBucket, mediaFiles, posterPath } from '@/lib/projectMedia';
import { monitorImage, monitorVideo } from '@/lib/projectMedia.server';

const failure = (error: string, status = 400) => Response.json({ error }, { status });
const upload = z.object({ type: z.string(), size: z.number().int().positive() });
const mediaPath = z.string().regex(/^[0-9a-f-]{36}\.(mp4|webp)$/);

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get('host'))) {
    return failure('Invalid origin.', 403);
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return failure('Sign in again to manage project media.', 401);
  const { data: allowed, error } = await db.rpc('is_admin');
  if (error || allowed !== true) return failure('Admin access required.', 403);

  const staging = db.storage.from('project-uploads');
  const assets = db.storage.from(mediaBucket);
  const form = await request.formData().catch(() => null);
  if (!form) return failure('Invalid upload request.');

  switch (form.get('action')) {
    case 'sign': {
      const input = upload.safeParse({ type: form.get('type'), size: Number(form.get('size')) });
      if (!input.success) return failure('Check the file type and size.');
      const problem = fileError(input.data);
      if (problem) return failure(problem);
      const key = crypto.randomUUID();
      const { data, error } = await staging.createSignedUploadUrl(key);
      if (error) return failure('Could not prepare upload. Check the project storage setup.', 502);
      return Response.json({ key, url: data.signedUrl });
    }
    case 'publish': {
      const key = z.uuid().safeParse(form.get('key'));
      if (!key.success) return failure('Invalid upload key.');
      const { data: file, error } = await staging.download(key.data);
      if (error || !file) return failure('Upload missing. Please choose the file again.');
      const video = file.type === 'video/mp4';
      const path = crypto.randomUUID() + (video ? '.mp4' : '.webp');
      try {
        const problem = fileError(file);
        if (problem) return failure(problem);
        const poster = video ? form.get('poster') : file;
        if (!(poster instanceof Blob)) return failure('Could not read the video poster.');
        const image = await monitorImage(poster);
        const clip = video ? await monitorVideo(file) : null;
        const options = { cacheControl: '31536000', contentType: 'image/webp' };
        const result = await assets.upload(posterPath(path), image, options);
        if (result.error) return failure('Could not store the preview image.', 502);
        if (clip) {
          const result = await assets.upload(path, clip, { ...options, contentType: 'video/mp4' });
          if (result.error) {
            await assets.remove([posterPath(path)]);
            return failure('Could not store the video.', 502);
          }
        }
        return Response.json({ path });
      } catch {
        return failure(video ? 'Use a readable 1280×800 or 1920×1200 H.264 MP4 with faststart and AAC audio if present.'
          : 'Use a readable JPG, PNG or WebP image up to 40 megapixels.');
      } finally {
        await staging.remove([key.data]);
      }
    }
    case 'remove': {
      const path = mediaPath.safeParse(form.get('path'));
      if (!path.success) return failure('Invalid media path.');
      const { data, error } = await db.from('projects').select('id')
        .in('monitor_path', mediaFiles(path.data.replace(/\.webp$/, '.mp4'))).limit(1);
      if (error || data?.length) return failure('Media may still be in use.', 409);
      const removed = await assets.remove(mediaFiles(path.data));
      if (removed.error) return failure('Could not remove the old project media.', 502);
      return Response.json({ success: true });
    }
    default: return failure('Unknown media action.');
  }
}
