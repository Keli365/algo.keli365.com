import type { IsoTone } from '../../types/content';

const ARROW_TONES: IsoTone[] = ['accent', 'info', 'ok', 'warn', 'muted', 'ink'];

/**
 * 每个舞台 SVG 共享的箭头 marker 定义。
 * orient="auto-start-reverse" 让同一 marker 既可用于 markerEnd 也可用于 markerStart。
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
    </defs>
  );
}
