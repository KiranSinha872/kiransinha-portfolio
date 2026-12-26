import { fileError, supportedFrame } from '@/lib/projectMedia';

async function request(action: string, fields: Record<string, string | Blob>) {
  const body = new FormData();
  body.set('action', action);
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  const response = await fetch('/api/project-media', { method: 'POST', body });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Media request failed.');
  return result;
}

async function firstFrame(file: File): Promise<Blob> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Video preview timed out.')), 15000);
      video.onloadeddata = () => { clearTimeout(timer); resolve(); };
      video.onerror = () => { clearTimeout(timer); reject(new Error('Cannot decode this MP4. Use H.264 video.')); };
      video.src = url;
    });
    if (!supportedFrame(video.videoWidth, video.videoHeight)) {
      throw new Error('Export the video at 1280×800 or 1920×1200.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 800;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Cannot create poster.')), 'image/jpeg', 0.92));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadMonitor(file: File, progress: (percent: number) => void): Promise<string> {
  const problem = fileError(file);
  if (problem) throw new Error(problem);
  const poster = file.type === 'video/mp4' ? await firstFrame(file) : null;
  const { key, url } = await request('sign', { type: file.type, size: String(file.size) });
  // Send bytes straight to the signed storage URL, avoiding the function request size limit.
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.timeout = 180000;
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Storage rejected the upload. Check file type and size.'));
    xhr.onerror = xhr.ontimeout = () => reject(new Error('Upload interrupted. Check your connection and retry.'));
    xhr.send(file);
  });
  progress(100);
  const result = await request('publish', poster ? { key, poster } : { key });
  return result.path;
}

export async function removeMonitor(path: string) {
  await request('remove', { path });
}
