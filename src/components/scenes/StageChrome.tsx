import type { ReactNode } from 'react';

export type BadgeTone = 'accent' | 'info' | 'ok' | 'warn' | 'muted' | 'ink';

export function StageBadge({ children, tone = 'muted' }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={`stage-badge stage-badge--${tone}`}>{children}</span>;
}

export function StageTop({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="stage-top">
      <div className="stage-top__group">{left}</div>
      <div className="stage-top__group">{right}</div>
    </div>
  );
}

export function StageCaption({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div className="stage-caption">
      <span className="stage-caption__dot" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
