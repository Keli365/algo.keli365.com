import type { IsoTone } from '../../types/content';

export interface IsoChipProps {
  x: number;
  y: number;
  label: string;
  tone?: IsoTone;
}

/** 舞台内的胶囊标签：用于 top / head / tail / i / j / pivot 等指针与状态标注。 */
export function IsoChip({ x, y, label, tone = 'muted' }: IsoChipProps) {
  const width = Math.max(28, label.length * 7.1 + 16);
  return (
    <g transform={`translate(${x} ${y})`} className={`iso-chip chip-tone-${tone}`}>
      <rect className="iso-chip-bg" x={-width / 2} y={-11} width={width} height={22} rx={11} />
      <text className="iso-chip-text" x={0} y={4} textAnchor="middle">
        {label}
      </text>
    </g>
  );
}
