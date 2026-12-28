import { CircleCheck, CircleX, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

let firstPage = true;

/**
 * The page heading. Takes focus after moving to a new page, so that screen
 * readers announce it and the keyboard continues from the top.
 */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!firstPage) heading.current?.focus({ preventScroll: true });
    firstPage = false;
  }, [title]);
  return (
    <header className="page-header">
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </header>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="section">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

const noticeIcons: Record<string, LucideIcon> = {
  info: Info,
  good: CircleCheck,
  warning: TriangleAlert,
  bad: CircleX,
};

/** A line of text led by an icon. */
export function Notice({
  tone = 'info',
  icon,
  children,
}: {
  tone?: 'info' | 'good' | 'warning' | 'bad';
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const Icon = icon ?? noticeIcons[tone]!;
  return (
    <div className={`notice ${tone}`}>
      <Icon size={20} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
