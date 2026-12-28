import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

import { PageHeader } from './layout';

/** Inputs beside a drawing; on phones the drawing comes first. */
export function DesignerLayout({
  title,
  actions,
  inputs,
  children,
}: {
  title: string;
  actions: ReactNode;
  inputs: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="page wide">
      <PageHeader title={title}>
        <nav className="switch" aria-label="Kind of layout">
          <NavLink to="/layout/bench">Bench</NavLink>
          <NavLink to="/layout/tunnel">Tunnel</NavLink>
        </nav>
        {actions}
      </PageHeader>
      <div className="designer">
        <div className="designer-output">{children}</div>
        <div className="designer-inputs">{inputs}</div>
      </div>
    </div>
  );
}

/** Stands in for a drawing and says why there is none. */
export function EmptyDrawing({
  message,
  wrong,
  onExample,
}: {
  message: string;
  /** Whether the inputs are wrong rather than missing. */
  wrong: boolean;
  onExample: (() => void) | null;
}) {
  return (
    <div className={`empty-drawing${wrong ? ' wrong' : ''}`}>
      <p role="status">{message}</p>
      {onExample && (
        <button type="button" className="button" onClick={onExample}>
          Try an example
        </button>
      )}
    </div>
  );
}
