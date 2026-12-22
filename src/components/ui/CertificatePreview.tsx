'use client';

import { useRef, useState } from 'react';
import { Award, Expand, X } from 'lucide-react';
import type { Certification } from '@/types';

export default function CertificatePreview({ certificate }: { certificate: Certification }) {
  const { title, badgeUrl, issuer } = certificate;
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);

  if (!badgeUrl || failed) {
    return (
      <div className="flex aspect-[3/2] items-center justify-center rounded-lg bg-black/5">
        <Award className="size-14" strokeWidth={1.25} aria-hidden />
      </div>
    );
  }

  return (
    <>
      <button type="button" aria-label={'Enlarge ' + title} aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="group relative block aspect-[3/2] w-full cursor-zoom-in overflow-hidden rounded-lg bg-white">
        {/* Use the original file so the lettering stays sharp at full size. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={badgeUrl} alt="" loading="lazy" onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-contain motion-safe:transition-transform duration-500 motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105" />
        <span className="absolute right-2 top-2 rounded-lg border border-black/10 bg-white p-2 text-stone-800 transition-colors group-hover:bg-[#0B7658] group-hover:text-white">
          <Expand size={16} aria-hidden />
        </span>
      </button>
      <dialog ref={dialog} aria-label={title} data-lenis-prevent
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}
        className="certificate-dialog m-auto w-[min(94vw,68rem)] rounded-2xl bg-[var(--background)] text-[var(--foreground)] backdrop:bg-black/70">
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="[overflow-wrap:anywhere]">
              <p className="font-semibold">{title}</p>
              <p className="text-sm text-[var(--accent)]">{issuer}</p>
            </div>
            <button type="button" aria-label="Close certificate" onClick={() => dialog.current?.close()}
              className="cursor-pointer rounded-full bg-[var(--surface)] p-3 hover:bg-[var(--surface-2)]"><X size={20} /></button>
          </div>
          <a href={badgeUrl} target="_blank" rel="noopener noreferrer" aria-label="Open original image in a new tab">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={badgeUrl} alt={title} loading="lazy" className="mx-auto max-h-[70dvh] w-full object-contain" />
            <span className="mt-3 block text-center text-sm underline underline-offset-4">Open original image</span>
          </a>
        </div>
      </dialog>
    </>
  );
}
