/**
 * 原创 2.5D 等距投影引擎（纯数学，无任何第三方依赖）。
 *
 * 世界坐标约定（右手直觉，单位：格）：
 *   +x → 屏幕右下     +y → 屏幕左下     +z → 屏幕正上
 * 屏幕坐标以 SVG 像素为单位，y 轴向下。
 *
 * 投影公式：
 *   sx = (x - y) * cos(30°) * scale
 *   sy = (x + y) * sin(30°) * scale - z * scale
 */

export const ISO_COS = Math.cos(Math.PI / 6);
export const ISO_SIN = 0.5;

export interface IsoPoint {
  x: number;
  y: number;
}

export interface IsoBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface IsoBoxGeometry {
  /** 顶面四个顶点（后 → 右 → 前 → 左）。 */
  top: IsoPoint[];
  /** 左前侧面（可见）。 */
  left: IsoPoint[];
  /** 右前侧面（可见）。 */
  right: IsoPoint[];
  /** 落在地面 z = 0 上的投影阴影（海拔越高越偏、越大、越淡）。 */
  shadow: IsoPoint[];
  /** 可直接用于 <polygon points="..."> 的字符串。 */
  topPoints: string;
  leftPoints: string;
  rightPoints: string;
  shadowPoints: string;
  /** 顶面高光棱线：两条后沿 topD → topA → topB。 */
  specular: IsoPoint[];
  specularPoints: string;
  /** 顶面前沿亮线 topD → topC → topB。 */
  frontEdge: IsoPoint[];
  frontEdgePoints: string;
  /** 顶面中心，适合放顶部数值标签。 */
  centerTop: IsoPoint;
  /** 底面（占地）中心，适合放地址等前置标签。 */
  centerBase: IsoPoint;
  anchor: IsoPoint;
  /** 全部可见面顶点（用于包围盒与测试）。 */
  vertices: IsoPoint[];
  bounds: IsoBounds;
}

export interface IsoCurveOptions {
  /** 贝塞尔控制点整体上抬的像素数。 */
  lift?: number;
  /** 沿弦的垂直方向弯曲比例（正数向屏幕右下，负数向左上）。 */
  bend?: number;
}

export interface IsoArrowOptions extends IsoCurveOptions {
  /** 起点沿弦方向内缩的像素数。 */
  trimStart?: number;
  /** 终点沿弦方向内缩的像素数，避免箭头压住目标。 */
  trimEnd?: number;
}

export interface IsoArrowGeometry {
  path: string;
  from: IsoPoint;
  to: IsoPoint;
  control1: IsoPoint;
  control2: IsoPoint;
}

export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function isFinitePoint(point: IsoPoint): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

/** 把世界坐标投影为舞台内的 2D 坐标（相对于舞台原点）。 */
export function isoProject(x: number, y: number, z = 0, scale = 1): IsoPoint {
  return {
    x: (x - y) * ISO_COS * scale,
    y: (x + y) * ISO_SIN * scale - z * scale,
  };
}

/** 将点列序列化为 SVG polygon 的 points 属性。 */
export function polygonPoints(points: readonly IsoPoint[]): string {
  return points.map((p) => `${roundTo(p.x)},${roundTo(p.y)}`).join(' ');
}

/** 计算点列包围盒；空数组返回退化包围盒。 */
export function getBounds(points: readonly IsoPoint[]): IsoBounds {
  if (points.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, maxX, minY, maxY };
}

/**
 * 海拔关联投影：z 越高，阴影沿 (+x, +y) 方向（屏幕右下）偏移越多、外扩越大。
 * 返回世界单位；透明度由渲染层按 z 降低。
 */
export function shadowGeometry(z: number, w = 1, d = 1): { dx: number; dy: number; pad: number } {
  const lift = Math.max(0, Number.isFinite(z) ? z : 0);
  return {
    dx: 0.06 * lift,
    dy: 0.035 * lift,
    pad: 0.08 * Math.max(1, Math.min(w, d)) + 0.025 * lift,
  };
}

/** 海拔越高阴影越淡（0.28 ~ 1），用于渲染层设置 opacity。 */
export function shadowOpacity(z: number): number {
  const lift = Math.max(0, Number.isFinite(z) ? z : 0);
  return Math.min(1, Math.max(0.28, 1 - lift * 0.7));
}

/**
 * 等距六面体柱块：返回顶面、左右两个可见侧面、地面阴影、高光棱线与标签锚点。
 * 高度变化时只有顶面与侧面上沿在屏幕纵向平移，因此可以对 h 做平滑插值。
 */
export function isoBox(
  x: number,
  y: number,
  z: number,
  w = 1,
  d = 1,
  h = 1,
  scale = 1,
): IsoBoxGeometry {
  const topZ = z + h;
  const topA = isoProject(x, y, topZ, scale);
  const topB = isoProject(x + w, y, topZ, scale);
  const topC = isoProject(x + w, y + d, topZ, scale);
  const topD = isoProject(x, y + d, topZ, scale);

  const baseB = isoProject(x + w, y, z, scale);
  const baseC = isoProject(x + w, y + d, z, scale);
  const baseD = isoProject(x, y + d, z, scale);

  const top = [topA, topB, topC, topD];
  const right = [topB, topC, baseC, baseB];
  const left = [topD, topC, baseC, baseD];

  // 阴影始终落在世界地面 z = 0 上：随海拔向屏幕右下偏移并外扩。
  const { dx, dy, pad } = shadowGeometry(z, w, d);
  const shadow = [
    isoProject(x - pad + dx, y - pad + dy, 0, scale),
    isoProject(x + w + pad + dx, y - pad + dy, 0, scale),
    isoProject(x + w + pad + dx, y + d + pad + dy, 0, scale),
    isoProject(x - pad + dx, y + d + pad + dy, 0, scale),
  ];

  // 顶面高光棱线（后沿两条）与前沿亮线。
  const specular = [topD, topA, topB];
  const frontEdge = [topD, topC, topB];

  const vertices = [...top, ...left, ...right];
  const centerTop = isoProject(x + w / 2, y + d / 2, topZ, scale);
  const centerBase = isoProject(x + w / 2, y + d / 2, z, scale);

  return {
    top,
    left,
    right,
    shadow,
    topPoints: polygonPoints(top),
    leftPoints: polygonPoints(left),
    rightPoints: polygonPoints(right),
    shadowPoints: polygonPoints(shadow),
    specular,
    specularPoints: polygonPoints(specular),
    frontEdge,
    frontEdgePoints: polygonPoints(frontEdge),
    centerTop,
    centerBase,
    anchor: centerTop,
    vertices,
    bounds: getBounds([...vertices, ...shadow]),
  };
}

function curveControls(
  from: IsoPoint,
  to: IsoPoint,
  options: IsoCurveOptions,
): [IsoPoint, IsoPoint] {
  const { lift = 26, bend = 0 } = options;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const offsetX = nx * bend * len;
  const offsetY = ny * bend * len;
  return [
    {
      x: from.x + dx * 0.28 + offsetX,
      y: from.y + dy * 0.28 + offsetY - lift,
    },
    {
      x: from.x + dx * 0.72 + offsetX,
      y: from.y + dy * 0.72 + offsetY - lift,
    },
  ];
}

/** 生成一条向上拱起的三次贝塞尔弧线路径（SVG path d）。 */
export function isoArcPath(from: IsoPoint, to: IsoPoint, options: IsoCurveOptions = {}): string {
  const [c1, c2] = curveControls(from, to, options);
  return `M ${roundTo(from.x)} ${roundTo(from.y)} C ${roundTo(c1.x)} ${roundTo(c1.y)}, ${roundTo(c2.x)} ${roundTo(c2.y)}, ${roundTo(to.x)} ${roundTo(to.y)}`;
}

/** 取三次贝塞尔弧线上 t ∈ [0, 1] 处的点，用于给弧线放标签。 */
export function isoCurvePoint(
  from: IsoPoint,
  to: IsoPoint,
  t: number,
  options: IsoCurveOptions = {},
): IsoPoint {
  const [c1, c2] = curveControls(from, to, options);
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * from.x + b * c1.x + c * c2.x + d * to.x,
    y: a * from.y + b * c1.y + c * c2.y + d * to.y,
  };
}

/** 生成带端点内缩的指针弧线；箭头样式由调用方通过 SVG marker 指定。 */
export function isoArrow(
  from: IsoPoint,
  to: IsoPoint,
  options: IsoArrowOptions = {},
): IsoArrowGeometry {
  const { trimStart = 0, trimEnd = 6, lift = 20, bend = 0 } = options;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const start = { x: from.x + ux * trimStart, y: from.y + uy * trimStart };
  const end = { x: to.x - ux * trimEnd, y: to.y - uy * trimEnd };
  const [control1, control2] = curveControls(start, end, { lift, bend });
  return {
    path: isoArcPath(start, end, { lift, bend }),
    from: start,
    to: end,
    control1,
    control2,
  };
}
