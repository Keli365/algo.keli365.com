import type { CSSProperties, ReactNode } from 'react';
import { isoBox } from '../../engine/iso';
import { useTweenedValue } from '../../hooks/useTween';
import type { IsoTone } from '../../types/content';

export interface IsoBlockProps {
  x: number;
  y: number;
  z?: number;
  w?: number;
  d?: number;
  h: number;
  scale?: number;
  tone?: IsoTone;
  opacity?: number;
  /** 虚线描边的半透明占位块（空槽位、入栈/出栈幽灵等）。 */
  ghost?: boolean;
  shadow?: boolean;
  topLabel?: ReactNode;
  frontLabel?: ReactNode;
  topLabelClass?: string;
  frontLabelClass?: string;
  className?: string;
  style?: CSSProperties;
  duration?: number;
}

/**
 * 等距六面体柱块：位置（x / y / z）与高度（h）用 rAF 平滑插值，
 * 颜色与透明度用 CSS transition 过渡，因此步骤切换时不会生硬跳变。
 */
export function IsoBlock({
  x,
  y,
  z = 0,
  w = 1,
  d = 1,
  h,
  scale = 1,
  tone = 'muted',
  opacity = 1,
  ghost = false,
  shadow = true,
  topLabel,
  frontLabel,
  topLabelClass,
  frontLabelClass,
  className,
  style,
  duration = 420,
}: IsoBlockProps) {
  const xv = useTweenedValue(x, duration);
  const yv = useTweenedValue(y, duration);
  const zv = useTweenedValue(z, duration);
  const hv = useTweenedValue(h, duration);
  const geo = isoBox(xv, yv, zv, w, d, hv, scale);

  const classes = [
    'iso-block',
    `tone-${tone}`,
    ghost ? 'is-ghost' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const hasTopLabel = topLabel !== undefined && topLabel !== null && topLabel !== '';
  const hasFrontLabel = frontLabel !== undefined && frontLabel !== null && frontLabel !== '';

  return (
    <g className={classes} style={{ opacity, ...style }}>
      {shadow && !ghost ? <polygon className="iso-shadow" points={geo.shadowPoints} /> : null}
      <polygon className="iso-face iso-right" points={geo.rightPoints} />
      <polygon className="iso-face iso-left" points={geo.leftPoints} />
      <polygon className="iso-face iso-top" points={geo.topPoints} />
      {hasTopLabel ? (
        <text
          className={`iso-label iso-top-label ${topLabelClass ?? ''}`}
          x={geo.centerTop.x}
          y={geo.centerTop.y + 5}
          textAnchor="middle"
        >
          {topLabel}
        </text>
      ) : null}
      {hasFrontLabel ? (
        <text
          className={`iso-label iso-front-label ${frontLabelClass ?? ''}`}
          x={geo.centerBase.x}
          y={geo.centerBase.y + 24}
          textAnchor="middle"
        >
          {frontLabel}
        </text>
      ) : null}
    </g>
  );
}
