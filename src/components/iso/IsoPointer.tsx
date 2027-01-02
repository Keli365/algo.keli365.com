import { useSpringVector } from '../../hooks/useSpring';
import { chipWidth } from './IsoChip';
import type { IsoTone } from '../../types/content';

export interface IsoPointerProps {
  /** 锚点屏幕坐标（通常是柱块顶面中心）。 */
  x: number;
  y: number;
  label: string;
  tone?: IsoTone;
  /** 浮标显示在锚点上方（默认）还是下方。 */
  side?: 'above' | 'below';
  /** 多个浮标同侧堆叠的层号（0 最靠近锚点）。 */
  stack?: number;
  /** 自定义浮标相对锚点的屏幕偏移；给出时忽略 side / stack（用于环形、侧向等布局）。 */
  dx?: number;
  dy?: number;
  className?: string;
}

export const POINTER_GAP = 34;
export const POINTER_STACK_GAP = 24;

/**
 * 带引线的指针浮标：锚点 → 1px 引线 → 胶囊标签，整组坐标经弹簧插值，
 * 以 `key={label}` 挂载后即可在柱块之间平滑滑行追踪。
 */
export function IsoPointer({
  x,
  y,
  label,
  tone = 'muted',
  side = 'above',
  stack = 0,
  dx,
  dy,
  className,
}: IsoPointerProps) {
  const custom = dx !== undefined || dy !== undefined;
  const dir = side === 'above' ? -1 : 1;
  const chipX = custom ? x + (dx ?? 0) : x;
  const chipY = custom ? y + (dy ?? 0) : y + dir * (POINTER_GAP + stack * POINTER_STACK_GAP);
  const [ax, ay, cx, cy] = useSpringVector([x, y, chipX, chipY], { config: 'chip' });
  const width = chipWidth(label);

  // 引线：从锚点沿“锚点 → 胶囊中心”方向出发，止于胶囊边缘。
  const vx = cx - ax;
  const vy = cy - ay;
  const len = Math.hypot(vx, vy) || 1;
  const ux = vx / len;
  const uy = vy / len;
  const halfW = width / 2 + 2;
  const halfH = 13;
  const edge = Math.min(Math.abs(halfW / (ux || 1e-6)), Math.abs(halfH / (uy || 1e-6)));
  const stemEndX = cx - ux * edge;
  const stemEndY = cy - uy * edge;
  const stemStartX = ax + ux * 5;
  const stemStartY = ay + uy * 5;

  return (
    <g className={`iso-pointer pointer-tone-${tone} pointer-${side} ${className ?? ''}`}>
      {/* 温润胶囊浮标：底部小落点 + 柔光晕 + 轻细垂线 + 微阴影胶囊 */}
      <circle className="iso-pointer-halo" cx={ax} cy={ay} r={6.5} />
      <circle className="iso-pointer-dot" cx={ax} cy={ay} r={2.6} />
      <line className="iso-pointer-stem" x1={stemStartX} y1={stemStartY} x2={stemEndX} y2={stemEndY} />
      <g transform={`translate(${cx} ${cy})`} className="iso-chip">
        <rect className="iso-chip-shadow" x={-width / 2} y={-9.5} width={width} height={22} rx={11} />
        <rect className="iso-chip-bg" x={-width / 2} y={-11} width={width} height={22} rx={11} />
        <text className="iso-chip-text" x={0} y={4} textAnchor="middle">
          {label}
        </text>
      </g>
    </g>
  );
}
