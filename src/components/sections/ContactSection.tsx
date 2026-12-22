'use client';

import Script from 'next/script';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Loader2, Mail, MapPin, MessageCircle, RotateCw } from 'lucide-react';
import SocialLogo from '@/components/ui/SocialLogo';
import { submitContactMessage } from '@/lib/services/contact';
import { contactMessageSchema } from '@/lib/security/validation';
import { contactLinks, instagramDM } from '@/lib/utils/contactLinks';
import type { Profile } from '@/types';

const networks = ['linkedin', 'instagram', 'github'];
const fields = ['name', 'email', 'message'] as const;
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

declare global {
  interface Window {
    turnstile?: {
      render: (target: HTMLElement, options: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
  }
}

export default function ContactSection({ profile }: { profile: Profile | null }) {
  const email = profile?.contactEmail || profile?.email || 'sinhakiran872@gmail.com';
  const links = contactLinks(profile);
  const others = links.filter(link => !networks.includes(link.platform.toLowerCase()));
  const [copy, setCopy] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const [loadVerification, setLoadVerification] = useState(false);
  const widget = useRef<string | undefined>(undefined);
  const target = useRef<HTMLDivElement>(null);
  const token = useRef('');

  useEffect(() => () => {
    if (widget.current) window.turnstile?.remove(widget.current);
    widget.current = undefined;
  }, []);

  useEffect(() => {
    if (!siteKey || !target.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setLoadVerification(true);
        observer.disconnect();
      }
    }, { rootMargin: '600px' });
    observer.observe(target.current);
    return () => observer.disconnect();
  }, []);

  function verificationFailed() {
    token.current = '';
    setError('Verification failed. Please retry or email me directly.');
    setStatus('error');
  }

  function verify() {
    if (!window.turnstile || !target.current || widget.current) return;
    widget.current = window.turnstile.render(target.current, {
      sitekey: siteKey, theme: 'auto', size: 'flexible',
      callback: (value: string) => { token.current = value; },
      'expired-callback': () => { token.current = ''; },
      'error-callback': verificationFailed,
    });
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopy('Copied');
    } catch {
      setCopy('Copy failed');
    }
    setTimeout(() => setCopy(''), 2200);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'sending') return;
    const form = e.currentTarget;
    const result = contactMessageSchema.safeParse(Object.fromEntries(new FormData(form)));
    setError('');
    if (!result.success) {
      const issues = result.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(fields.map(key => [key, issues[key]?.[0] || ''])));
      document.getElementById('contact-' + String(result.error.issues[0].path[0]))?.focus();
      return;
    }
    if (siteKey && !token.current) {
      setStatus('error');
      setError('Please complete verification before sending.');
      return;
    }

    setStatus('sending');
    try {
      await submitContactMessage(result.data, token.current);
      form.reset();
      setStatus('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again or email me directly.');
      setStatus('error');
    } finally {
      token.current = '';
      if (widget.current) window.turnstile?.reset(widget.current);
    }
  }

  return (
    <section id="contact" className="shell grid items-start gap-8 py-10 md:grid-cols-2 md:py-16 lg:gap-20">
      <div className="min-w-0">
        <div className="stagger">
          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Let’s Connect</h2>
          <p className="mt-3 text-[var(--accent)]">Have a project or internship in mind? Send me a note.</p>
        </div>
        <ul className="stagger mt-6 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          <li className="contact-row">
            <a href={'mailto:' + email}>
              <Mail size={20} aria-hidden />
              <span><small className="block text-[var(--accent)]">Email</small>{email}</span>
            </a>
            <button type="button" onClick={copyEmail} aria-label="Copy email address"
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-xs hover:bg-[var(--surface-2)]">
              <span role="status">{copy}</span>
              {!copy && <Copy size={18} aria-hidden />}
            </button>
          </li>
          {networks.map((name) => {
            const link = links.find(item => item.platform.toLowerCase() === name);
            if (!link) return null;
            const dm = name === 'instagram' && instagramDM(link.url);
            return (
              <li className="contact-row" key={name}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <SocialLogo name={name}/>{link.label || link.platform}
                  <ArrowUpRight size={18} aria-hidden className="ml-auto" />
                </a>
                {dm && <a href={dm} target="_blank" rel="noopener noreferrer" aria-label="Message on Instagram"
                  className="ml-2 rounded-full border border-[var(--line)] px-3 py-2 text-xs hover:bg-[var(--surface-2)]">
                  <MessageCircle size={16} aria-hidden /> DM
                </a>}
              </li>
            );
          })}
          <li className="contact-row text-sm">
            <MapPin size={20} aria-hidden />
            <span>{profile?.location || 'Delhi'}, India · Available for internships</span>
          </li>
        </ul>
        <div className="stagger mt-4 flex flex-wrap gap-x-5 text-sm text-[var(--accent)]">
          {others.map(link => (
            <a key={link.url + link.platform} href={link.url} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 py-2 hover:underline">
              <SocialLogo name={link.platform}/> {link.label || link.platform} <ArrowUpRight aria-hidden size={14} />
            </a>
          ))}
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit} aria-label="Send a message"
        className="stagger connect-form grid min-w-0 gap-5 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 lg:p-8">
        <h2 className="text-2xl font-semibold tracking-tight">Send a message</h2>
        {fields.map(key => {
          const props = {
            id: 'contact-' + key, name: key, required: true, readOnly: status === 'sending',
            'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? key + '-error' : undefined,
            onChange: () => {
              if (errors[key]) setErrors({ ...errors, [key]: '' });
              setStatus('idle');
              setError('');
            },
          };
          return (
            <div key={key}>
              <label htmlFor={props.id} className="mb-2 block text-sm font-medium capitalize">{key}</label>
              {key === 'message' ? <textarea {...props} rows={5} maxLength={3000} placeholder="What would you like to discuss?" />
                : <input {...props} type={key === 'email' ? 'email' : 'text'} autoComplete={key} maxLength={100} />}
              {errors[key] && <p id={key + '-error'} className="mt-1 text-sm font-medium" role="alert">{errors[key]}</p>}
            </div>
          );
        })}
        {siteKey && (
          <div className="min-w-0">
            <div ref={target} />
            {loadVerification && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={verify} onError={verificationFailed} />}
          </div>
        )}
        <div>
          {error && <p role="alert" className="mb-3 text-sm">{error}</p>}
          <button className="action-link w-full cursor-pointer disabled:cursor-default" type="submit" aria-live="polite"
            disabled={status === 'sending' || status === 'success'}>
            {status === 'idle' && <>Send <ArrowRight size={18} aria-hidden /></>}
            {status === 'sending' && <>Sending <Loader2 className="motion-safe:animate-spin" size={18} aria-hidden /></>}
            {status === 'success' && <>Message sent <Check size={18} aria-hidden /></>}
            {status === 'error' && <>Try again <RotateCw size={18} aria-hidden /></>}
          </button>
        </div>
      </form>
    </section>
  );
}
