'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Code2, Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { mediaUrl, posterPath } from '@/lib/projectMedia';
import type { Project } from '@/types';

export interface MonitorHandle {
  start: (project: Project) => void;
  stop: () => void;
}

function reset(video: HTMLVideoElement) {
  video.pause();
  video.removeAttribute('poster');
  video.removeAttribute('src');
  video.load();
}

export default function ProjectMonitor({ ref, project, open }: {
  ref: Ref<MonitorHandle>;
  project: Project;
  open: boolean;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const request = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [missingImage, setMissingImage] = useState('');
  const path = project.monitorPath;
  const videoMode = path?.endsWith('.mp4') && !failed;
  const image = path && !failed ? mediaUrl(path) : project.thumbnailUrl;

  useEffect(() => {
    const video = player.current!;
    const updateControls = () => { video.controls = document.fullscreenElement === video; };
    document.addEventListener('fullscreenchange', updateControls);
    return () => {
      document.removeEventListener('fullscreenchange', updateControls);
      reset(video);
    };
  }, []);

  // Called in the original click/key event, before the door animation starts.
  function play(video: HTMLVideoElement) {
    const id = ++request.current;
    video.play().catch((error) => {
      if (!video.isConnected || id !== request.current || error.name === 'AbortError') return;
      if (error.name !== 'NotAllowedError') {
        setFailed(true);
        return;
      }
      setBlocked(true);
      video.muted = true;
      video.play().catch(() => {
        if (id === request.current) setPlaying(false);
      });
    });
  }

  useImperativeHandle(ref, () => ({
    start({ monitorPath, thumbnailUrl }) {
      const video = player.current!;
      request.current++;
      video.pause();
      setBlocked(false);
      setFailed(false);
      setMissingImage('');
      setPlaying(false);
      if (!monitorPath?.endsWith('.mp4')) {
        reset(video);
        return;
      }
      video.poster = thumbnailUrl || mediaUrl(posterPath(monitorPath));
      video.src = mediaUrl(monitorPath);
      video.muted = false;
      setMuted(false);
      play(video);
    },
    stop() {
      request.current++;
      reset(player.current!);
    },
  }));

  function fullscreen() {
    const video = player.current! as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (video.webkitEnterFullscreen && !document.fullscreenEnabled) {
      video.webkitEnterFullscreen();
    } else {
      video.requestFullscreen().catch(() => video.webkitEnterFullscreen?.());
    }
  }

  const button = 'grid size-9 place-items-center rounded-full hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white';
  return (
    <>
      <video ref={player} playsInline preload="none" aria-label={project.title + ' demo'}
        className={`absolute inset-0 size-full object-contain bg-black ${videoMode ? '' : 'opacity-0 pointer-events-none'}`}
        aria-hidden={!videoMode}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onVolumeChange={e => setMuted(e.currentTarget.muted)}
        onError={e => { if (e.currentTarget.error) setFailed(true); }}
      />
      {open && (videoMode ? (
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-1 bg-gradient-to-t from-black/85 to-transparent p-1 pt-4 text-white">
          <button className={button} aria-label={playing ? 'Pause video' : 'Play video'}
            onClick={() => {
              if (playing) { request.current++; player.current!.pause(); }
              else play(player.current!);
            }}>
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button className={button} aria-label={muted ? 'Unmute video' : 'Mute video'}
            onClick={() => { player.current!.muted = !muted; setBlocked(false); }}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          {blocked && (
            <button className="rounded-full bg-white px-2 py-1 text-xs font-medium text-black"
              onClick={() => {
                const video = player.current!;
                video.muted = false;
                setBlocked(false);
                if (video.paused) play(video);
              }}>Tap for sound</button>
          )}
          <button className={button + ' ml-auto'} aria-label="Fullscreen video" onClick={fullscreen}>
            <Maximize size={17} />
          </button>
        </div>
      ) : image && missingImage !== image ? (
        // The storage CDN already serves the final WebP. Use the same URL as hover preload.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={image} src={image} alt={project.title + ' interface preview'}
          className={`absolute inset-0 size-full ${path && !failed ? 'object-contain' : 'object-cover object-top'}`}
          onError={() => { setMissingImage(image); setFailed(true); }} />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 p-6 text-sm">
          <Code2 className="text-[#0B7658]" />{project.title}
          <span className="text-xs text-neutral-400">Preview unavailable</span>
        </div>
      ))}
    </>
  );
}
