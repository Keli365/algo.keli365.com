import { useSpringVector } from '../../hooks/useSpring';
import type { SpringPreset } from '../../engine/spring';
import type { IsoTone } from '../../types/content';

export interface IsoChipProps {
  x: number;
  y: number;
  label: string;
  tone?: IsoTone;
  /** 弹簧预设（默认 chip：略快、略克制）。 */
  spring?: SpringPreset;
  /** 关闭弹簧（静态标签）。 */
  animated?: boolean;
  className?: string;
}

/** 估算胶囊宽度：等宽字体 11px ≈ 7.1px/字符，两侧留白。 */
export function chipWidth(label: string): number {
  return Math.max(28, label.length * 7.1 + 16);
}

/**
 * 舞台内的指针浮标：x / y 经弹簧插值，在元素之间平滑滑行而非原地闪现。
 * 配色仅描边 + 文字，背景为半透明深色胶囊，极简清爽。
 */
export function IsoChip({ x, y, label, tone = 'muted', spring = 'chip', animated = true, className }: IsoChipProps) {
  const [xv, yv] = useSpringVector([x, y], { config: spring, disabled: !animated });
  const width = chipWidth(label);
  return (
    <g transform={`translate(${xv} ${yv})`} className={`iso-chip chip-tone-${tone} ${className ?? ''}`}>
      <rect className="iso-chip-bg" x={-width / 2} y={-11} width={width} height={22} rx={11} />
      <text className="iso-chip-text" x={0} y={4} textAnchor="middle">
        {label}
      </text>
    </g>
  );
}
