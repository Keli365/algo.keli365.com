import { isoProject } from '../../engine/iso';

export interface IsoGridProps {
  x: number;
  y: number;
  w: number;
  d: number;
  scale: number;
  /** 网格步长（世界单位），默认 1。 */
  step?: number;
  className?: string;
}

/**
 * 极淡的等距地面参考网格：在 z = 0 平面上沿 x / y 方向各画一组直线，
 * 只作为空间尺度提示，不参与任何交互。
 */
export function IsoGrid({ x, y, w, d, scale, step = 1, className }: IsoGridProps) {
  const safeStep = step > 0 ? step : 1;
  const lines: Array<{ key: string; d: string }> = [];
  for (let gx = 0; gx <= w + 1e-9; gx += safeStep) {
    const a = isoProject(x + gx, y, 0, scale);
    const b = isoProject(x + gx, y + d, 0, scale);
    lines.push({ key: `x${gx}`, d: `M ${a.x} ${a.y} L ${b.x} ${b.y}` });
  }
  for (let gy = 0; gy <= d + 1e-9; gy += safeStep) {
    const a = isoProject(x, y + gy, 0, scale);
    const b = isoProject(x + w, y + gy, 0, scale);
    lines.push({ key: `y${gy}`, d: `M ${a.x} ${a.y} L ${b.x} ${b.y}` });
  }
  return (
    <g className={`iso-grid ${className ?? ''}`} aria-hidden="true">
      {lines.map((line) => (
        <path key={line.key} d={line.d} className="iso-grid-line" />
      ))}
    </g>
  );
}
