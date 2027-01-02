import type { IsoTone } from '../../types/content';

const ARROW_TONES: IsoTone[] = ['accent', 'info', 'ok', 'warn', 'muted', 'ink'];

/**
 * 每个舞台 SVG 共享的 <defs>：
 *  - 按 tone 区分的箭头 marker（orient="auto-start-reverse" 让同一 marker 既可用于 markerEnd 也可用于 markerStart）；
 *  - 顶面仅保留一层极微妙的斜向白色高光渐变（#ffffff 0.28 → 0），
 *    左右侧面直接呈现手工精调的陶瓷三面色 + 建筑轴测墨线，不再叠加任何暗脏遮罩或模糊荧光；
 *  - 柔和的落地投影滤镜（只作用于地面阴影多边形）。
 */
export function StageDefs() {
  return (
    <defs>
      {ARROW_TONES.map((tone) => (
        <marker
          key={tone}
          id={`arrow-${tone}`}
          viewBox="0 0 10 10"
          refX="8.4"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9 5 L 0 8.8 Z" className={`arrow-head arrow-head--${tone}`} />
        </marker>
      ))}

      {/* 顶面：后左角极轻白透高光，向前右柔和消散（纯白，不含黑色叠层） */}
      <linearGradient id="iso-shade-top" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>

      {/* 柔和投影：把地面阴影多边形轻微模糊，让积木稳稳落在托盘上 */}
      <filter id="iso-shadow-soft" x="-20%" y="-40%" width="140%" height="180%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="2.4" />
      </filter>
    </defs>
  );
}
