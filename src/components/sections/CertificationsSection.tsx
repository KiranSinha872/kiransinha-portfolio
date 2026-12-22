import { ArrowUpRight } from 'lucide-react';
import CertificatePreview from '@/components/ui/CertificatePreview';
import type { Certification } from '@/types';

export default function CertificationsSection({ certifications }: { certifications: Certification[] }) {
  return (
    <section id="certifications" className="scroll-mt-20 border-b border-[var(--line)] py-10 sm:py-14">
      <div className="shell">
        <h2 className="reveal text-3xl sm:text-4xl font-semibold tracking-tight">Certifications</h2>
        {!certifications.length && <p className="mt-4">No certificates available.</p>}
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {certifications.map(cert => (
            <article key={cert.id || cert.title}
              className="reveal lift flex min-w-0 flex-col rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 [overflow-wrap:anywhere] transition-colors hover:border-[var(--accent)]">
              <CertificatePreview certificate={cert} />
              <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
                <p className="text-sm text-[var(--accent)]">{cert.issuer}</p>
                <h3 className="mt-1 mb-4 text-lg leading-snug font-semibold">{cert.title}</h3>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3 text-sm">
                  <div>
                    {cert.issueDate && <p>Issued {cert.issueDate}</p>}
                    {cert.expiryDate && <p>Expires {cert.expiryDate}</p>}
                    {cert.credentialId && <p className="text-[var(--accent)]">ID {cert.credentialId}</p>}
                  </div>
                  {cert.credentialUrl && (
                    <a href={cert.credentialUrl} target="_blank" rel="noopener noreferrer"
                      aria-label={'Verify ' + cert.title}
                      className="group inline-flex items-center gap-1 py-2 font-semibold hover:underline">
                      Verify <ArrowUpRight size={16} aria-hidden className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
