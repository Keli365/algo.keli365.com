import type { CSSProperties, ReactNode } from 'react';
import { isoBox, shadowOpacity } from '../../engine/iso';
import { useSpringVector } from '../../hooks/useSpring';
import type { SpringConfig, SpringPreset } from '../../engine/spring';
import type { IsoTone } from '../../types/content';

export interface IsoBlockProps {
  x: number;
  y: number;
  z?: number;
  w?: number;
  d?: number;
  h: number;
  scale?: number;
  /** 垂直压扁系数（默认 1）：以底面 z 为锚点缩放高度，落地瞬间产生细腻的弹性压扁回弹。 */
  scaleZ?: number;
  tone?: IsoTone;
  opacity?: number;
  /** 虚线描边的半透明占位块（空槽位、入栈/出栈幽灵、已取走空位等）。 */
  ghost?: boolean;
  /** 是否绘制地面投影（默认 true）。 */
  shadow?: boolean;
  /** 是否绘制顶面高光棱线（默认 true）。 */
  ridge?: boolean;
  /** 激活焦点块的克制强调（干净墨线加粗，不使用模糊荧光）。 */
  glow?: boolean;
  /** 悬停呼吸微浮（±2.5px 极温和浮动，CSS 驱动并尊重 prefers-reduced-motion）。 */
  bob?: boolean;
  /** 飞行偏移（世界单位），叠加在弹簧坐标之上，用于交换弧线。 */
  offset?: { dy?: number; dz?: number };
  /** 关闭弹簧（纯静态装饰）。 */
  animated?: boolean;
  spring?: Partial<SpringConfig> | SpringPreset;
  topLabel?: ReactNode;
  frontLabel?: ReactNode;
  topLabelClass?: string;
  frontLabelClass?: string;
  /**
   * 顶面数字刻字：true 时用等距顶面仿射矩阵把文字平贴在菱形顶面中央
   * （像真实雕刻在陶瓷积木顶面上），默认 false 保持水平。
   */
  projectTopLabel?: boolean;
  /** 覆盖顶面标签颜色（默认取 tone 的 label 色）。 */
  topLabelStyle?: CSSProperties;
  className?: string;
  style?: CSSProperties;
  /** 稳定实体 ID（排序方砖等），输出为 data-entity 便于调试与端到端验证。 */
  entityId?: string;
}

/** 等距顶面仿射矩阵：把平面文字 (u, v) 映射到顶面两条世界轴方向。 */
export const TOP_LABEL_MATRIX = 'matrix(0.866 0.5 -0.866 0.5 0 0)';

/**
 * 陶瓷积木等距六面体：
 *  - x / y / z / w / d / h 全部由阻尼弹簧驱动（共享一个 rAF 调度器，可中断、带速度连续性）；
 *  - 三个可见面使用 CSS 变量手工精调的三面纯色（换色可 transition），
 *    叠加干净利落的建筑轴测墨线（1.15px stroke-linejoin: round），顶面仅有一层极轻白色高光；
 *  - 顶面两段细柔亮棱线，赋予实体积木的雕刻感；
 *  - 地面投影随海拔偏移、放大并变淡，产生真实悬浮空间感；
 *  - projectTopLabel 开启时，顶面数字按等距顶面平面透视刻字，服帖高级。
 */
export function IsoBlock({
  x,
  y,
  z = 0,
  w = 1,
  d = 1,
  h,
  scale = 1,
  scaleZ = 1,
  tone = 'muted',
  opacity = 1,
  ghost = false,
  shadow = true,
  ridge = true,
  glow = false,
  bob = false,
  offset,
  animated = true,
  spring = 'default',
  topLabel,
  frontLabel,
  topLabelClass,
  frontLabelClass,
  projectTopLabel = false,
  topLabelStyle,
  className,
  style,
  entityId,
}: IsoBlockProps) {
  const [xv, yv, zv, wv, dv, hv] = useSpringVector([x, y, z, w, d, h], {
    config: spring,
    disabled: !animated,
  });
  const dy = offset?.dy ?? 0;
  const dz = offset?.dz ?? 0;
  const safeScaleZ = Number.isFinite(scaleZ) && scaleZ > 0 ? scaleZ : 1;
  const geo = isoBox(xv, yv + dy, zv + dz, wv, dv, hv * safeScaleZ, scale);

  const classes = [
    'iso-block',
    `tone-${tone}`,
    ghost ? 'is-ghost' : '',
    glow ? 'is-glow' : '',
    bob && !ghost ? 'is-bobbing' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const hasTopLabel = topLabel !== undefined && topLabel !== null && topLabel !== '';
  const hasFrontLabel = frontLabel !== undefined && frontLabel !== null && frontLabel !== '';

  const projected = projectTopLabel && hasTopLabel;
  const topLabelTransform = projected
    ? `translate(${geo.centerTop.x.toFixed(2)} ${geo.centerTop.y.toFixed(2)}) ${TOP_LABEL_MATRIX}`
    : undefined;

  return (
    <g className={classes} style={{ opacity, ...style }} data-entity={entityId}>
      {shadow && !ghost ? (
        <polygon
          className="iso-shadow"
          points={geo.shadowPoints}
          filter="url(#iso-shadow-soft)"
          style={{ opacity: shadowOpacity(zv) }}
        />
      ) : null}
      <g className="iso-body">
        <polygon className="iso-face iso-right" points={geo.rightPoints} />
        <polygon className="iso-face iso-left" points={geo.leftPoints} />
        <polygon className="iso-face iso-top" points={geo.topPoints} />
        {!ghost ? <polygon className="iso-shade iso-shade--top" points={geo.topPoints} /> : null}
        {ridge && !ghost ? (
          <>
            <polyline className="iso-ridge iso-ridge--back" points={geo.specularPoints} />
            <polyline className="iso-ridge iso-ridge--front" points={geo.frontEdgePoints} />
          </>
        ) : null}
        {hasTopLabel ? (
          <text
            className={`iso-label iso-top-label ${projected ? 'iso-top-label--projected' : ''} ${topLabelClass ?? ''}`}
            x={projected ? 0 : geo.centerTop.x}
            y={projected ? 0 : geo.centerTop.y + 5}
            textAnchor="middle"
            dominantBaseline={projected ? 'central' : undefined}
            transform={topLabelTransform}
            style={topLabelStyle}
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
    </g>
  );
}
