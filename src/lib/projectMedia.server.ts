import { createFile, MP4BoxBuffer } from 'mp4box';
import sharp from 'sharp';
import { maxImageBytes, maxVideoBytes, supportedFrame } from './projectMedia';

export async function monitorImage(file: Blob) {
  if (file.size > maxImageBytes) throw new Error('Image exceeds 5 MB.');
  const image = sharp(await file.arrayBuffer(), { limitInputPixels: 40000000 });
  const meta = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages ?? 1) > 1) {
    throw new Error('Use a still JPG, PNG or WebP image.');
  }
  return image.rotate().resize(1280, 800, { fit: 'contain' }).webp({ quality: 86 }).toBuffer();
}

export async function monitorVideo(file: Blob) {
  if (!file.size || file.size > maxVideoBytes) throw new Error('Invalid video size.');
  const data = await file.arrayBuffer();
  const mp4 = createFile(false);
  mp4.appendBuffer(MP4BoxBuffer.fromArrayBuffer(data, 0), true);
  const info = mp4.getInfo();
  const track = info.videoTracks[0];
  if (!info.isProgressive || !info.duration || info.videoTracks.length !== 1 ||
      !track?.codec.startsWith('avc1.') || !track.nb_samples ||
      !supportedFrame(track.video?.width, track.video?.height) ||
      info.audioTracks.some(audio => !audio.codec.startsWith('mp4a.40.'))) {
    throw new Error('Use a 1280×800 or 1920×1200 H.264 MP4 with faststart and AAC audio if present.');
  }
  return data;
}
