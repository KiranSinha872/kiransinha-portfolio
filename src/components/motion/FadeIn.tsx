import type { ReactNode } from 'react';

export default function FadeIn({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'page-enter ' + className}>{children}</div>;
}
