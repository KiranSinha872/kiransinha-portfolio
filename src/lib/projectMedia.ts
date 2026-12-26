export const mediaBucket = 'project-media';
export const maxImageBytes = 5 * 1024 * 1024;
export const maxVideoBytes = 12 * 1024 * 1024;

export function supportedFrame(width?: number, height?: number) {
  return (width === 1280 && height === 800) || (width === 1920 && height === 1200);
}

export function mediaUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${mediaBucket}/${path}`;
}

export function posterPath(path: string) {
  return path.replace(/\.mp4$/, '.webp');
}

export function mediaFiles(path: string) {
  return path.endsWith('.mp4') ? [path, posterPath(path)] : [path];
}

export function fileError(file: Pick<File, 'type' | 'size'>) {
  if (!['video/mp4', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return 'Choose an MP4, JPG, PNG or WebP file.';
  }
  if (!file.size) return 'This file is empty.';
  const video = file.type === 'video/mp4';
  if (file.size > (video ? maxVideoBytes : maxImageBytes)) {
    return video ? 'Video must be 12 MB or smaller.' : 'Image must be 5 MB or smaller.';
  }
}
