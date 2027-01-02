/**
 * 排序舞台 · 纯 2D 教学白板布局引擎（纯函数，无 DOM、无 React，便于单元测试）。
 *
 * 坐标系：SVG `viewBox="0 0 920 520"`，x 向右、y 向下，单位 px。
 * 设计约定（2026-12-31 重构：彻底告别 2.5D 等距投影）：
 *   1. 所有元素都是水平正放的圆角方格（CELL × CELL，rx = CELL_RADIUS），数字居中正立；
 *   2. 有 tmp[] 合并槽时 a[] 固定在 ROW_A_Y、tmp[] 固定在 ROW_TMP_Y；没有合并槽时
 *      a[] 固定在 ROW_SINGLE_Y —— 纵向位置只由「有没有 tmp[]」决定，绝不随 focus /
 *      compare / consumed 等状态跳动整个舞台；
 *   3. 多分组（groups.length >= 2）时，在「分组归属发生变化」的边界插入 GROUP_GAP 拆分空隙；
 *   4. 比较徽标（真实比较关系）、区间括号、L / mid / R 标尺全部由本文件纯函数计算，
 *      组件只负责绘制。
 */

import type { SortGroup, SortingSceneState, SortPointer } from '../types/scene';

/* ------------------------------------------------------------------ */
/*  画布与卡片尺寸                                                      */
/* ------------------------------------------------------------------ */

export const VIEW_W = 920;
export const VIEW_H = 520;

/** 数组卡片边长（正方形）。 */
export const CELL = 72;
/** 相邻槽位中心距（格间留白 STEP - CELL = 14px）。 */
export const STEP = 86;
/** 分组边界处额外拉开的拆分空隙。 */
export const GROUP_GAP = 32;
/** 卡片圆角。 */
export const CELL_RADIUS = 12;

/* ------------------------------------------------------------------ */
/*  纵向固定行（绝不随步骤焦点跳动）                                     */
/* ------------------------------------------------------------------ */

/** 有 tmp[] 合并槽时 a[] 行的顶边 y。 */
export const ROW_A_Y = 165;
/** tmp[] 合并槽行的顶边 y。 */
export const ROW_TMP_Y = 345;
/** 没有 tmp[] 时 a[] 行的顶边 y。 */
export const ROW_SINGLE_Y = 235;

/** 下标文字基线相对格子底边的偏移。 */
export const INDEX_LABEL_DY = 18;

/** compare 态卡片上浮高度。 */
export const CARD_LIFT = 6;
/** 交换时向右移动的卡片向上拱起的高度。 */
export const SWAP_UP = 38;
/** 交换时向左移动的卡片向下微绕的深度。 */
export const SWAP_DOWN = 28;

/** 比较拱桥横梁相对 a[] 行顶边的上抬高度。 */
export const BRIDGE_LIFT = 80;
/** 比较拱桥竖脚落在两格最外侧边缘之外的余量。 */
export const BRIDGE_PAD_X = 8;
/** 比较拱桥圆角半径。 */
export const BRIDGE_CORNER = 12;

/** 上方指针胶囊中心相对 a[] 行顶边的距离。 */
export const POINTER_CHIP_Y = 30;
/** 同一格多个指针的纵向堆叠间距。 */
export const POINTER_STACK_STEP = 26;
/** tmp[] 下方 k 指针胶囊中心相对 tmp 行底边的距离。 */
export const TRAY_POINTER_Y = 44;

/** 插入排序悬浮 key 卡片底边与空位顶边之间的垂直间距。 */
export const KEY_FLOAT_GAP = 96;

/** 区间括号横线相对格子底边的偏移。 */
export const BRACKET_OFFSET = INDEX_LABEL_DY + 16;
/** 区间括号两端向上的短竖线长度。 */
export const BRACKET_TICK = 6;
/** 括号下方文字基线相对括号横线的偏移。 */
export const BRACKET_LABEL_DY = 17;

/** 行首标签（a[] / tmp[]）与第一格左沿的水平间距。 */
export const ROW_LABEL_GAP = 16;
/** 行首标签估算宽度（16px 等宽字体 ≈ 9.6px/字符）。 */
export const ROW_LABEL_CHAR_W = 9.6;

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/* ------------------------------------------------------------------ */
/*  横向：分组拆分空隙、行宽、居中、槽位坐标                            */
/* ------------------------------------------------------------------ */

/** 只有 ≥2 个分组时才形成“拆分空隙”；单组或无分组保持整体连排。 */
export function hasSplitGap(groups?: readonly SortGroup[] | null): boolean {
  return !!groups && groups.length >= 2;
}

function sortedGroups(groups: readonly SortGroup[]): SortGroup[] {
  return [...groups].sort((a, b) => a.start - b.start);
}

/** 下标所属分组序号；不属于任何分组的下标各自独立（返回负值唯一标识）。 */
function ownerAt(index: number, sorted: readonly SortGroup[]): number {
  for (let g = 0; g < sorted.length; g += 1) {
    if (index >= sorted[g].start && index <= sorted[g].end) return g;
  }
  return -(index + 1);
}

/**
 * 下标 index 之前（即 index-1 与 index 之间及更早）累计的分组边界数。
 * 只要相邻两个下标的「归属」不同（跨分组，或分组外下标紧邻分组）就形成一个边界，
 * 于是归并的 [0..2] | [3..5] 在 3 前形成空隙，快排的 [0..1] · 2(基准) · [3..4]
 * 会在基准两侧各形成一个空隙，基准被干净地单独隔开。
 */
export function gapCountBefore(index: number, groups?: readonly SortGroup[] | null): number {
  if (!hasSplitGap(groups) || index <= 0) return 0;
  const sorted = sortedGroups(groups as readonly SortGroup[]);
  let count = 0;
  let prev = ownerAt(0, sorted);
  for (let i = 1; i <= index; i += 1) {
    const cur = ownerAt(i, sorted);
    if (cur !== prev) count += 1;
    prev = cur;
  }
  return count;
}

/** 下标 index 之前的累计水平空隙（px）。 */
export function gapBefore(index: number, groups?: readonly SortGroup[] | null): number {
  return gapCountBefore(index, groups) * GROUP_GAP;
}

/** 主数组 a[] 行总宽（含分组拆分空隙）。 */
export function rowWidth(n: number, groups?: readonly SortGroup[] | null): number {
  if (n <= 0) return 0;
  return (n - 1) * STEP + CELL + gapBefore(n - 1, groups);
}

/** 主数组 a[] 行左沿（整行在 920 画布中水平居中）。 */
export function rowOrigin(n: number, groups?: readonly SortGroup[] | null): number {
  return (VIEW_W - rowWidth(n, groups)) / 2;
}

/** 下标 index 处方格左沿的绝对 x 坐标（所有水平布局的唯一真源）。 */
export function slotX(index: number, n: number, groups?: readonly SortGroup[] | null): number {
  return rowOrigin(n, groups) + index * STEP + gapBefore(index, groups);
}

/** 下标 index 处方格中心 x。 */
export function cellCenterX(index: number, n: number, groups?: readonly SortGroup[] | null): number {
  return slotX(index, n, groups) + CELL / 2;
}

export interface SortLayoutSpan {
  /** 第一格左沿 x。 */
  left: number;
  /** 最后一格右沿 x。 */
  right: number;
  /** 整行总宽（含分组间隙）。 */
  width: number;
  /** 累计的分组边界空隙数。 */
  gaps: number;
}

export function layoutSpan(n: number, groups?: readonly SortGroup[] | null): SortLayoutSpan {
  if (n <= 0) return { left: 0, right: 0, width: 0, gaps: 0 };
  const left = rowOrigin(n, groups);
  const width = rowWidth(n, groups);
  return { left, right: left + width, width, gaps: gapCountBefore(n - 1, groups) };
}

/* ------------------------------------------------------------------ */
/*  行位置与 tmp[] 合并槽                                               */
/* ------------------------------------------------------------------ */

/** 合并槽总槽位数（mergeTraySize 与已填入长度的较大者）。 */
export function traySizeOf(
  state: Pick<SortingSceneState, 'mergeTray' | 'mergeTraySize'>,
): number {
  return Math.max(state.mergeTraySize ?? 0, state.mergeTray?.length ?? 0);
}

/** a[] 行顶边 y：有 tmp[] 时 ROW_A_Y，否则 ROW_SINGLE_Y（只看有没有合并槽）。 */
export function rowTopFor(traySize: number): number {
  return traySize > 0 ? ROW_A_Y : ROW_SINGLE_Y;
}

/** tmp[] 行总宽（槽位连续等距，无分组空隙）。 */
export function trayRowWidth(traySize: number): number {
  return traySize > 0 ? (traySize - 1) * STEP + CELL : 0;
}

/** tmp[] 行左沿（整行在 920 画布中水平居中，正对 a[] 下方）。 */
export function trayOrigin(traySize: number): number {
  return (VIEW_W - trayRowWidth(traySize)) / 2;
}

/** tmp[] 第 index 格左沿的绝对 x 坐标。 */
export function mergeTraySlotX(index: number, traySize: number): number {
  return trayOrigin(traySize) + index * STEP;
}

/** tmp[] 第 index 格中心 x。 */
export function trayCellCenterX(index: number, traySize: number): number {
  return mergeTraySlotX(index, traySize) + CELL / 2;
}

/**
 * k 指针指向的 tmp 槽位：刚写入的那一格（trayLength - 1）；
 * 还没写入任何元素时指向第一格（下一个写入格）；写满时停在最后一格。
 */
export function mergePointerIndex(trayLength: number, traySize: number): number {
  if (!(traySize > 0)) return 0;
  return clamp(trayLength - 1, 0, traySize - 1);
}

/** 插入排序悬浮 key 卡片的顶边 y：卡片底边悬在空位顶边正上方 KEY_FLOAT_GAP。 */
export function keyCardTop(rowTop: number): number {
  return rowTop - KEY_FLOAT_GAP - CELL;
}

/** 下方指针的锚点：停在下标文字底缘下方，保证箭头尖与文字之间留出安全间距。 */
export function belowPointerEdgeY(rowBottom: number): number {
  return rowBottom + INDEX_LABEL_DY + 12;
}

export interface PointerPlacement {
  side: 'above' | 'below';
  edgeY: number;
}

/** 指针的落位：当插入排序的 key 悬浮在空位正上方时，该格指针改画到下方。 */
export function pointerPlacement(
  state: SortingSceneState,
  pointer: SortPointer,
): PointerPlacement {
  const traySize = traySizeOf(state);
  const rowTop = rowTopFor(traySize);
  const rowBottom = rowTop + CELL;
  const hole = state.holeIndex ?? null;
  const keyFloating = state.keyValue !== null && state.keyValue !== undefined && hole !== null;
  const below = keyFloating && pointer.index === hole;
  return {
    side: below ? 'below' : 'above',
    edgeY: below ? belowPointerEdgeY(rowBottom) : rowTop,
  };
}

/* ------------------------------------------------------------------ */
/*  卡片状态优先级                                                      */
/* ------------------------------------------------------------------ */

export type CardTone =
  | 'idle'
  | 'compare'
  | 'swap'
  | 'pivot'
  | 'settled'
  | 'ordered'
  | 'consumed'
  | 'hole';

/**
 * 某一下标处卡片应呈现的状态（优先级从高到低）：
 * hole > consumed > swap > compare > pivot > settled > ordered > idle。
 * 空位 / 已取走（幽灵）优先；进行中的动作（交换 / 比较 / 基准）优先于已归位与局部有序。
 */
export function cardToneAt(index: number, state: SortingSceneState): CardTone {
  if ((state.holeIndex ?? null) === index) return 'hole';
  if ((state.consumed ?? []).includes(index)) return 'consumed';
  const swap = state.swap ?? null;
  if (swap && (swap[0] === index || swap[1] === index)) return 'swap';
  const compare = state.compare ?? null;
  if (compare && (compare[0] === index || compare[1] === index)) return 'compare';
  if ((state.pivot ?? null) === index) return 'pivot';
  if ((state.settled ?? []).includes(index)) return 'settled';
  if ((state.ordered ?? []).includes(index)) return 'ordered';
  return 'idle';
}

/* ------------------------------------------------------------------ */
/*  区间括号与 L / mid / R 标尺                                         */
/* ------------------------------------------------------------------ */

export interface RangeSegment {
  start: number;
  end: number;
  label?: string;
  tone?: SortGroup['tone'];
}

export interface RangeGuide {
  /** 区间左端下标（L 标注位置）。 */
  l: number;
  /** 区间右端下标（R 标注位置）。 */
  r: number;
  /** 左右两段相邻切分时的 mid（= 左半末位下标），否则 null。 */
  mid: number | null;
  /** 是否在左右两端标注 L / R。 */
  showEnds: boolean;
  /** 是否为「左半 [l..mid] / 右半 [mid+1..r]」相邻切分。 */
  split: boolean;
  /** 逐段括号（split 为 false 时使用；为空且 showEnds 为 true 时绘制单个 [l..r] 括号）。 */
  segments: RangeSegment[];
  /** 左半 / 右半括号的色调（仅 split 时有效）。 */
  leftTone?: SortGroup['tone'];
  rightTone?: SortGroup['tone'];
}

/**
 * 由 state.range / state.groups 推导区间标尺：
 *   - 两个相邻分组（left.end + 1 === right.start）：左右半切分，mid = left.end，
 *     L / R 标在整体两端；
 *   - 4 段拆分或不相邻分组（如快排的 < 3 / > 3 两段）：逐段绘制括号与组标签；
 *   - 单个分组带 range（如 merge）：一个区间括号 + 组标签 + L / R；
 *   - 只有 range 没有分组：一个普通 [l..r] 括号 + L / R。
 */
export function rangeGuide(
  state: Pick<SortingSceneState, 'range' | 'groups'>,
): RangeGuide | null {
  const groups = state.groups ?? [];
  const range = state.range ?? null;
  if (groups.length >= 2) {
    const sorted = sortedGroups(groups);
    const first = sorted[0];
    const second = sorted[1];
    if (sorted.length === 2 && first.end + 1 === second.start) {
      return {
        l: range ? range[0] : first.start,
        r: range ? range[1] : second.end,
        mid: first.end,
        showEnds: true,
        split: true,
        segments: [],
        leftTone: first.tone ?? 'info',
        rightTone: second.tone ?? 'warn',
      };
    }
    return {
      l: range ? range[0] : sorted[0].start,
      r: range ? range[1] : sorted[sorted.length - 1].end,
      mid: null,
      showEnds: !!range,
      split: false,
      segments: sorted.map((group) => ({
        start: group.start,
        end: group.end,
        label: group.label,
        tone: group.tone,
      })),
    };
  }
  if (!range && groups.length === 0) return null;
  const segments = groups
    .filter((group) => !!group.label)
    .map((group) => ({
      start: group.start,
      end: group.end,
      label: group.label,
      tone: group.tone,
    }));
  if (!range) {
    const first = segments[0];
    if (!first) return null;
    return { l: first.start, r: first.end, mid: null, showEnds: false, split: false, segments };
  }
  return { l: range[0], r: range[1], mid: null, showEnds: true, split: false, segments };
}

export interface RangeGuideLayout {
  bracketY: number;
  labelY: number;
  aboveArray: boolean;
}

/** 根据舞台模式给区间标尺留出无碰撞的独立走廊。 */
export function rangeGuideLayout(state: SortingSceneState, rowTop: number): RangeGuideLayout {
  const floatingKey = state.keyValue !== null && state.keyValue !== undefined && state.holeIndex != null;
  if (traySizeOf(state) > 0) {
    return { bracketY: 24, labelY: 42, aboveArray: true };
  }
  if (floatingKey) {
    const bracketY = rowTop + CELL + BRACKET_OFFSET + 90;
    return { bracketY, labelY: bracketY + BRACKET_LABEL_DY, aboveArray: false };
  }
  const bracketY = rowTop + CELL + BRACKET_OFFSET;
  return { bracketY, labelY: bracketY + BRACKET_LABEL_DY, aboveArray: false };
}

export interface BracketBox {
  x1: number;
  x2: number;
  /** 括号横线 y。 */
  y: number;
}

/** 区间 [start..end] 的 2D 托括号外框（包住首格左沿到末格右沿）。 */
export function bracketBox(
  start: number,
  end: number,
  n: number,
  groups: readonly SortGroup[] | null | undefined,
  rowTop: number,
): BracketBox {
  return {
    x1: slotX(start, n, groups),
    x2: slotX(end, n, groups) + CELL,
    y: rowTop + CELL + BRACKET_OFFSET,
  };
}

/** 左右两段切分缝隙的中心 x（mid 虚线与 mid = k 标注的位置）。 */
export function splitGapCenterX(
  mid: number,
  n: number,
  groups?: readonly SortGroup[] | null,
): number {
  return (slotX(mid, n, groups) + CELL + slotX(mid + 1, n, groups)) / 2;
}

/** 2D 托括号路径：`└──────┘` 形（横线 + 两端向上的短竖线，圆角过渡）。 */
export function bracketPath(
  x1: number,
  x2: number,
  y: number,
  tick = BRACKET_TICK,
  radius = 5,
): string {
  const r = Math.max(0, Math.min(radius, (x2 - x1) / 2, tick));
  const top = y - tick;
  return [
    `M ${round(x1)} ${round(top)}`,
    `L ${round(x1)} ${round(y - r)}`,
    `Q ${round(x1)} ${round(y)} ${round(x1 + r)} ${round(y)}`,
    `L ${round(x2 - r)} ${round(y)}`,
    `Q ${round(x2)} ${round(y)} ${round(x2)} ${round(y - r)}`,
    `L ${round(x2)} ${round(top)}`,
  ].join(' ');
}

/* ------------------------------------------------------------------ */
/*  比较徽标（Compare Bridge）：真实比较关系                            */
/* ------------------------------------------------------------------ */

export type CompareRelation = 'lt' | 'eq' | 'gt';

export const COMPARE_SYMBOL: Record<CompareRelation, string> = {
  lt: '<',
  eq: '=',
  gt: '>',
};

export interface CompareBridge {
  /** 视觉上靠左的比较位置；key 比较时几何端点由 keyIndex / neighborIndex 提供。 */
  leftIndex: number;
  /** 视觉上靠右的比较位置；key 比较时几何端点由 keyIndex / neighborIndex 提供。 */
  rightIndex: number;
  leftValue: number;
  rightValue: number;
  relation: CompareRelation;
  symbol: string;
  /** 普通比较锚定当前卡片；插入排序的 key 比较走独立弧线。 */
  kind: 'array' | 'key';
  keyIndex?: number;
  neighborIndex?: number;
  /** 例：'4 > 2'、'2 < 3'。 */
  text: string;
}

/**
 * 某位置在「本次比较发生的那一刻」的值：
 *   - 空位（holeIndex）处是插入排序手里的 key（keyValue），而不是数组里的占位旧值；
 *   - 交换步（swap）里 compare 指向交换后的位置，这里把 swap 的两个位置换回去，
 *     还原出比较发生时的两个真实值（例如冒泡 4 > 2 交换后 compare=[0,1] 仍显示 4 > 2）。
 * 无法确定（越界 / 空位没有 key）时返回 null。
 */
export function comparedValue(
  state: Pick<SortingSceneState, 'values' | 'swap' | 'holeIndex' | 'keyValue'>,
  index: number,
): number | null {
  const values = state.values;
  if (!Number.isInteger(index) || index < 0 || index >= values.length) return null;
  if ((state.holeIndex ?? null) === index) {
    const key = state.keyValue;
    return key === null || key === undefined || !Number.isFinite(key) ? null : key;
  }
  const swap = state.swap ?? null;
  if (swap && swap[0] !== swap[1]) {
    if (index === swap[0]) return values[swap[1]];
    if (index === swap[1]) return values[swap[0]];
  }
  return values[index];
}

/** 根据 compare 与当前状态生成比较徽标，并让普通桥腿始终锚定当前可见卡片。 */
export function compareBridge(
  state: Pick<SortingSceneState, 'values' | 'compare' | 'swap' | 'holeIndex' | 'keyValue' | 'consumed'>,
): CompareBridge | null {
  const compare = state.compare ?? null;
  if (!compare) return null;
  const [a, b] = compare;
  if (a === b) return null;
  const hole = state.holeIndex ?? null;
  const key = state.keyValue;
  if ((state.consumed ?? []).includes(a) || (state.consumed ?? []).includes(b)) return null;
  const comparesHole = hole !== null && (a === hole || b === hole);
  const hasFloatingKey = key !== null && key !== undefined && Number.isFinite(key);
  if (comparesHole && !hasFloatingKey) return null;

  if (comparesHole && hasFloatingKey && hole !== null && key !== null && key !== undefined) {
    // 插入排序按代码操作数顺序展示左邻与 key；引线使用专用几何，绕开 key 的垂直 tether。
    const neighborIndex = a === hole ? b : a;
    const neighborValue = comparedValue(state, neighborIndex);
    if (neighborValue === null) return null;
    const relation: CompareRelation =
      neighborValue > key ? 'gt' : neighborValue < key ? 'lt' : 'eq';
    const symbol = COMPARE_SYMBOL[relation];
    return {
      leftIndex: Math.min(a, b),
      rightIndex: Math.max(a, b),
      leftValue: neighborValue,
      rightValue: key,
      relation,
      symbol,
      kind: 'key',
      keyIndex: hole,
      neighborIndex,
      text: `${neighborValue} ${symbol} ${key}`,
    };
  }

  const swap = state.swap ?? null;
  const currentSlot = (index: number): number => {
    if (!swap || swap[0] === swap[1]) return index;
    if (index === swap[0]) return swap[1];
    if (index === swap[1]) return swap[0];
    return index;
  };
  const leftIndex = Math.min(currentSlot(a), currentSlot(b));
  const rightIndex = Math.max(currentSlot(a), currentSlot(b));
  const leftValue = state.values[leftIndex];
  const rightValue = state.values[rightIndex];
  if (!Number.isFinite(leftValue) || !Number.isFinite(rightValue)) return null;
  const relation: CompareRelation =
    leftValue > rightValue ? 'gt' : leftValue < rightValue ? 'lt' : 'eq';
  const symbol = COMPARE_SYMBOL[relation];
  return {
    leftIndex,
    rightIndex,
    leftValue,
    rightValue,
    relation,
    symbol,
    kind: 'array',
    text: `${leftValue} ${symbol} ${rightValue}`,
  };
}

export interface BridgeGeometry {
  /** 左竖脚 x（左格外侧）。 */
  x1: number;
  /** 右竖脚 x（右格外侧）。 */
  x2: number;
  /** 拱桥横梁 y。 */
  yTop: number;
  /** 徽标中心 x。 */
  badgeX: number;
  /** 徽标中心 y。 */
  badgeY: number;
}

/** 比较拱桥几何：竖脚落在两格最外侧边缘之外 BRIDGE_PAD_X，避开格顶中心的指针胶囊。 */
export function bridgeGeometry(
  leftIndex: number,
  rightIndex: number,
  n: number,
  groups: readonly SortGroup[] | null | undefined,
  rowTop: number,
): BridgeGeometry {
  const x1 = slotX(leftIndex, n, groups) - BRIDGE_PAD_X;
  const x2 = slotX(rightIndex, n, groups) + CELL + BRIDGE_PAD_X;
  const yTop = rowTop - BRIDGE_LIFT;
  return { x1, x2, yTop, badgeX: (x1 + x2) / 2, badgeY: yTop };
}

export interface KeyBridgeGeometry {
  startX: number;
  startY: number;
  control1X: number;
  control1Y: number;
  control2X: number;
  control2Y: number;
  endX: number;
  endY: number;
  badgeX: number;
  badgeY: number;
}

/** 插入排序 key 比较弧：从相邻卡片朝向 key 的顶边连至悬浮 key 的外侧边中点。 */
export function keyBridgeGeometry(
  bridge: Pick<CompareBridge, 'keyIndex' | 'neighborIndex'>,
  n: number,
  groups: readonly SortGroup[] | null | undefined,
  rowTop: number,
): KeyBridgeGeometry | null {
  const keyIndex = bridge.keyIndex;
  const neighborIndex = bridge.neighborIndex;
  if (keyIndex === undefined || neighborIndex === undefined || keyIndex === neighborIndex) return null;
  const keyX = slotX(keyIndex, n, groups);
  const neighborX = slotX(neighborIndex, n, groups);
  const keyIsLeft = keyX < neighborX;
  const startX = neighborX + (keyIsLeft ? 8 : CELL - 8);
  const startY = rowTop - CARD_LIFT + 1;
  const endX = keyX + (keyIsLeft ? CELL : 0);
  const endY = keyCardTop(rowTop) + CELL / 2;
  return {
    startX,
    startY,
    control1X: startX + (endX - startX) * 0.18,
    control1Y: rowTop - 90,
    control2X: endX - (endX - startX) * 0.18,
    control2Y: endY + 30,
    endX,
    endY,
    badgeX: (startX + endX) / 2,
    badgeY: endY + 69,
  };
}

export function keyBridgePath(geometry: KeyBridgeGeometry): string {
  return [
    `M ${round(geometry.startX)} ${round(geometry.startY)}`,
    `C ${round(geometry.control1X)} ${round(geometry.control1Y)}, ${round(geometry.control2X)} ${round(geometry.control2Y)}, ${round(geometry.endX)} ${round(geometry.endY)}`,
  ].join(' ');
}

/** 2D 方拱桥路径：两条竖脚 + 圆角横梁（`┌────┐` 倒扣在两格上方）。 */
export function bridgePath(geo: BridgeGeometry, rowTop: number): string {
  const { x1, x2, yTop } = geo;
  const bottom = rowTop - 2;
  const r = Math.max(
    0,
    Math.min(BRIDGE_CORNER, (x2 - x1) / 2 - 1, Math.max(0, (bottom - yTop) / 2)),
  );
  return [
    `M ${round(x1)} ${round(bottom)}`,
    `L ${round(x1)} ${round(yTop + r)}`,
    `Q ${round(x1)} ${round(yTop)} ${round(x1 + r)} ${round(yTop)}`,
    `L ${round(x2 - r)} ${round(yTop)}`,
    `Q ${round(x2)} ${round(yTop)} ${round(x2)} ${round(yTop + r)}`,
    `L ${round(x2)} ${round(bottom)}`,
  ].join(' ');
}

/** 比较徽标宽度（按文本长度估算，至少 44px）。 */
export function badgeWidth(text: string): number {
  return Math.max(44, Math.round(text.length * 8.6 + 22));
}

/* ------------------------------------------------------------------ */
/*  归并挑珠入槽弧线 / 交换飞行偏移                                      */
/* ------------------------------------------------------------------ */

/** 2D 点坐标；供弧线、文字框碰撞核验复用。 */
export interface SortPoint {
  x: number;
  y: number;
}

export interface PickArcGeometry {
  start: SortPoint;
  escape: SortPoint;
  control1: SortPoint;
  control2: SortPoint;
  end: SortPoint;
  path: string;
  samples: SortPoint[];
}

/** 三次贝塞尔曲线等距采样（包含起点与终点）。 */
export function sampleCubicBezier(
  start: SortPoint,
  control1: SortPoint,
  control2: SortPoint,
  end: SortPoint,
  segments = 24,
): SortPoint[] {
  const count = Math.max(1, Math.floor(segments));
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = index / count;
    const inverse = 1 - t;
    return {
      x:
        inverse ** 3 * start.x +
        3 * inverse ** 2 * t * control1.x +
        3 * inverse * t ** 2 * control2.x +
        t ** 3 * end.x,
      y:
        inverse ** 3 * start.y +
        3 * inverse ** 2 * t * control1.y +
        3 * inverse * t ** 2 * control2.y +
        t ** 3 * end.y,
    };
  });
}

/**
 * 挑珠路径先从源卡片侧下缘斜向外逃，再进入下标文字下方的飞行走廊，
 * 最后平滑落入 tmp[k] 顶边；方向由目标槽位决定，避免穿过源槽下标。
 */
export function pickArcGeometry(
  sourceCenterX: number,
  sourceBottomY: number,
  targetCenterX: number,
  targetTopY: number,
  direction: -1 | 1 = targetCenterX >= sourceCenterX ? 1 : -1,
  samples = 24,
): PickArcGeometry {
  const start = {
    x: sourceCenterX + direction * (CELL / 2 - 10),
    y: sourceBottomY,
  };
  const escape = {
    x: sourceCenterX + direction * (CELL / 2 + 4),
    y: sourceBottomY + INDEX_LABEL_DY + 8,
  };
  const control1 = { x: escape.x, y: sourceBottomY + 56 };
  const control2 = { x: targetCenterX, y: targetTopY - 28 };
  const end = { x: targetCenterX, y: targetTopY };
  const curveSamples = sampleCubicBezier(escape, control1, control2, end, samples);
  const lineSamples = Array.from({ length: 5 }, (_, index) => {
    const t = index / 4;
    return { x: start.x + (escape.x - start.x) * t, y: start.y + (escape.y - start.y) * t };
  });
  const path = [
    `M ${round(start.x)} ${round(start.y)} L ${round(escape.x)} ${round(escape.y)}`,
    `C ${round(control1.x)} ${round(control1.y)}, ${round(control2.x)} ${round(control2.y)}, ${round(end.x)} ${round(end.y)}`,
  ].join(' ');
  return { start, escape, control1, control2, end, path, samples: [...lineSamples, ...curveSamples.slice(1)] };
}

export function pickArcPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  direction: -1 | 1 = x2 >= x1 ? 1 : -1,
): string {
  return pickArcGeometry(x1, y1, x2, y2, direction).path;
}

export type FlightRole = 'swap-right' | 'swap-left' | null;

/**
 * 交换飞行偏移（px，dy）：向右移动的卡片向上拱起（负值），
 * 向左移动的卡片向下微绕（正值）；由 bump ∈ [0, 1] 调制，起点与终点均为 0。
 */
export function flightOffset(role: FlightRole, bump: number): number {
  if (!role || !(bump > 0)) return 0;
  return role === 'swap-right' ? -SWAP_UP * bump : SWAP_DOWN * bump;
}

/* ------------------------------------------------------------------ */
/*  整板安全边界估算（测试与布局校验用）                                 */
/* ------------------------------------------------------------------ */

export interface BoardExtent {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** 行首标签（a[] / tmp[]）的估算宽度。 */
export function rowLabelWidth(label: string): number {
  return label.length * ROW_LABEL_CHAR_W;
}

export type SortGraphicKind =
  | 'card'
  | 'index'
  | 'row-label'
  | 'pointer-chip'
  | 'bridge-badge'
  | 'guide-bracket'
  | 'guide-text'
  | 'key-pill';

export interface SortGraphicBox extends BoardExtent {
  id: string;
  kind: SortGraphicKind;
}

export interface SortTextBox extends BoardExtent {
  id: string;
  text: string;
}

function textBox(
  id: string,
  text: string,
  x: number,
  baselineY: number,
  fontSize: number,
  anchor: 'start' | 'middle' | 'end' = 'middle',
): SortTextBox {
  const width = Math.max(fontSize * 0.6, text.length * fontSize * 0.62);
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  return {
    id,
    text,
    minX: left - 2,
    minY: baselineY - fontSize * 0.9 - 2,
    maxX: left + width + 2,
    maxY: baselineY + fontSize * 0.3 + 2,
  };
}

function box(id: string, kind: SortGraphicKind, minX: number, minY: number, maxX: number, maxY: number): SortGraphicBox {
  return { id, kind, minX, minY, maxX, maxY };
}

/** 生成排序白板上的独立图元碰撞框（卡片、文字、胶囊与标尺）。 */
export function sortGraphicBoxes(state: SortingSceneState, lang: 'zh' | 'en' = 'en'): SortGraphicBox[] {
  const n = state.values.length;
  const groups = state.groups ?? null;
  const tray = state.mergeTray ?? [];
  const traySize = traySizeOf(state);
  const rowTop = rowTopFor(traySize);
  const rowBottom = rowTop + CELL;
  const hole = state.holeIndex ?? null;
  const keyFloating = state.keyValue !== null && state.keyValue !== undefined && hole !== null;
  const boxes: SortGraphicBox[] = [];

  for (let index = 0; index < n; index += 1) {
    const y = rowTop + (cardToneAt(index, state) === 'compare' ? -CARD_LIFT : 0);
    boxes.push(box(`a-card-${index}`, 'card', slotX(index, n, groups), y, slotX(index, n, groups) + CELL, y + CELL));
    const indexLabel = textBox(
      `a-index-${index}`,
      String(index),
      cellCenterX(index, n, groups),
      rowBottom + INDEX_LABEL_DY,
      12,
    );
    boxes.push(box(indexLabel.id, 'index', indexLabel.minX, indexLabel.minY, indexLabel.maxX, indexLabel.maxY));
  }
  if (n > 0) {
    const label = textBox(
      'a-row-label',
      'a[]',
      slotX(0, n, groups) - ROW_LABEL_GAP,
      rowTop + CELL / 2 + 5,
      17,
      'end',
    );
    boxes.push(box(label.id, 'row-label', label.minX, label.minY, label.maxX, label.maxY));
  }

  const pointerStacks = new Map<number, number>();
  for (const pointer of state.pointers ?? []) {
    const stack = pointerStacks.get(pointer.index) ?? 0;
    pointerStacks.set(pointer.index, stack + 1);
    const placement = pointerPlacement(state, pointer);
    const direction = placement.side === 'below' ? 1 : -1;
    const reach =
      (placement.side === 'below' ? TRAY_POINTER_Y : POINTER_CHIP_Y) +
      stack * POINTER_STACK_STEP;
    const centerY = placement.edgeY + direction * reach;
    const width = Math.max(26, pointer.label.length * 8 + 16);
    boxes.push(box(
      `pointer-${pointer.label}-${pointer.index}`,
      'pointer-chip',
      cellCenterX(pointer.index, n, groups) - width / 2,
      centerY - 11,
      cellCenterX(pointer.index, n, groups) + width / 2,
      centerY + 11,
    ));
  }

  if (keyFloating && hole !== null) {
    const x = slotX(hole, n, groups);
    const y = keyCardTop(rowTop);
    boxes.push(box('key-card', 'card', x, y, x + CELL, y + CELL));
    boxes.push(box('key-pill', 'key-pill', x + CELL / 2 - 20, y - 33, x + CELL / 2 + 20, y - 11));
  }

  const bridge = compareBridge(state);
  if (bridge) {
    const badge = bridge.kind === 'key'
      ? keyBridgeGeometry(bridge, n, groups, rowTop)
      : bridgeGeometry(bridge.leftIndex, bridge.rightIndex, n, groups, rowTop);
    if (badge) {
      const width = badgeWidth(bridge.text);
      boxes.push(box(
        'compare-badge',
        'bridge-badge',
        badge.badgeX - width / 2,
        badge.badgeY - 11,
        badge.badgeX + width / 2,
        badge.badgeY + 11,
      ));
    }
  }

  const guide = rangeGuide(state);
  if (guide) {
    const layout = rangeGuideLayout(state, rowTop);
    const addBracket = (id: string, start: number, end: number): void => {
      const x1 = slotX(start, n, groups);
      const x2 = slotX(end, n, groups) + CELL;
      boxes.push(box(id, 'guide-bracket', x1, layout.bracketY - BRACKET_TICK - 1, x2, layout.bracketY + 1));
    };
    if (guide.split && guide.mid !== null) {
      addBracket('guide-left-bracket', guide.l, guide.mid);
      addBracket('guide-right-bracket', guide.mid + 1, guide.r);
      const gx = splitGapCenterX(guide.mid, n, groups);
      boxes.push(box('guide-split', 'guide-bracket', gx - 1, layout.aboveArray ? layout.bracketY - 10 : rowTop + 4, gx + 1, layout.aboveArray ? layout.bracketY : layout.bracketY + 2));
      const left = bracketBox(guide.l, guide.mid, n, groups, rowTop);
      const right = bracketBox(guide.mid + 1, guide.r, n, groups, rowTop);
      for (const [id, label, x] of [
        ['guide-left-caption', lang === 'zh' ? `左半 [${guide.l}..${guide.mid}]` : `Left [${guide.l}..${guide.mid}]`, (left.x1 + left.x2) / 2],
        ['guide-right-caption', lang === 'zh' ? `右半 [${guide.mid + 1}..${guide.r}]` : `Right [${guide.mid + 1}..${guide.r}]`, (right.x1 + right.x2) / 2],
        ['guide-mid', `mid = ${guide.mid}`, gx],
      ] as const) {
        const labelBox = textBox(id, label, x, layout.labelY, id === 'guide-mid' ? 11.5 : 12);
        boxes.push(box(id, 'guide-text', labelBox.minX, labelBox.minY, labelBox.maxX, labelBox.maxY));
      }
    } else if (guide.segments.length > 0) {
      for (const segment of guide.segments) {
        addBracket(`guide-bracket-${segment.start}-${segment.end}`, segment.start, segment.end);
        if (!segment.label) continue;
        const x1 = slotX(segment.start, n, groups);
        const x2 = slotX(segment.end, n, groups) + CELL;
        const labelBox = textBox(`guide-caption-${segment.start}-${segment.end}`, segment.label, (x1 + x2) / 2, layout.labelY, 12);
        boxes.push(box(labelBox.id, 'guide-text', labelBox.minX, labelBox.minY, labelBox.maxX, labelBox.maxY));
      }
    } else {
      addBracket('guide-bracket', guide.l, guide.r);
    }
    if (guide.showEnds) {
      const left = textBox('guide-L', 'L', slotX(guide.l, n, groups), layout.labelY, 13);
      const right = textBox('guide-R', 'R', slotX(guide.r, n, groups) + CELL, layout.labelY, 13);
      boxes.push(box(left.id, 'guide-text', left.minX, left.minY, left.maxX, left.maxY));
      boxes.push(box(right.id, 'guide-text', right.minX, right.minY, right.maxX, right.maxY));
    }
  }

  for (let slot = 0; slot < traySize; slot += 1) {
    const x = mergeTraySlotX(slot, traySize);
    boxes.push(box(`tmp-card-${slot}`, 'card', x, ROW_TMP_Y, x + CELL, ROW_TMP_Y + CELL));
    const label = textBox(`tmp-index-${slot}`, String(slot), trayCellCenterX(slot, traySize), ROW_TMP_Y + CELL + INDEX_LABEL_DY, 12);
    boxes.push(box(label.id, 'index', label.minX, label.minY, label.maxX, label.maxY));
  }
  if (traySize > 0) {
    const label = textBox(
      'tmp-row-label',
      'tmp[]',
      trayOrigin(traySize) - ROW_LABEL_GAP,
      ROW_TMP_Y + CELL / 2 + 5,
      17,
      'end',
    );
    boxes.push(box(label.id, 'row-label', label.minX, label.minY, label.maxX, label.maxY));
    const kIndex = mergePointerIndex(tray.length, traySize);
    const edgeY = belowPointerEdgeY(ROW_TMP_Y + CELL);
    const centerY = edgeY + TRAY_POINTER_Y;
    boxes.push(box(
      'pointer-k',
      'pointer-chip',
      trayCellCenterX(kIndex, traySize) - 14,
      centerY - 11,
      trayCellCenterX(kIndex, traySize) + 14,
      centerY + 11,
    ));
  }
  return boxes;
}

/** 按 SVG 字号估算当前步骤的文字包围盒，供弧线路径做避字检查。 */
export function sortTextBoxes(state: SortingSceneState, lang: 'zh' | 'en' = 'en'): SortTextBox[] {
  const n = state.values.length;
  const groups = state.groups ?? null;
  const tray = state.mergeTray ?? [];
  const traySize = traySizeOf(state);
  const rowTop = rowTopFor(traySize);
  const rowBottom = rowTop + CELL;
  const boxes: SortTextBox[] = [];
  for (let index = 0; index < n; index += 1) {
    const value = textBox(`a-value-${index}`, String(state.values[index]), cellCenterX(index, n, groups), rowTop + CELL / 2 + 5, 26);
    boxes.push(value);
    boxes.push(textBox(`a-index-${index}`, String(index), cellCenterX(index, n, groups), rowBottom + INDEX_LABEL_DY, 12));
  }
  if (n > 0) {
    boxes.push(textBox('a-row-label', 'a[]', slotX(0, n, groups) - ROW_LABEL_GAP, rowTop + CELL / 2 + 5, 17, 'end'));
  }
  const hole = state.holeIndex ?? null;
  const keyFloating = state.keyValue !== null && state.keyValue !== undefined && hole !== null;
  const pointerStacks = new Map<number, number>();
  for (const pointer of state.pointers ?? []) {
    const stack = pointerStacks.get(pointer.index) ?? 0;
    pointerStacks.set(pointer.index, stack + 1);
    const placement = pointerPlacement(state, pointer);
    const direction = placement.side === 'below' ? 1 : -1;
    const reach =
      (placement.side === 'below' ? TRAY_POINTER_Y : POINTER_CHIP_Y) +
      stack * POINTER_STACK_STEP;
    const cy = placement.edgeY + direction * reach;
    boxes.push(textBox(`pointer-text-${pointer.label}`, pointer.label, cellCenterX(pointer.index, n, groups), cy, 12));
  }
  if (keyFloating && hole !== null) {
    const x = slotX(hole, n, groups);
    const y = keyCardTop(rowTop);
    boxes.push(textBox('key-value', String(state.keyValue), x + CELL / 2, y + CELL / 2 + 5, 26));
    boxes.push(textBox('key-pill-text', 'key', x + CELL / 2, y - 22, 11));
  }
  const bridge = compareBridge(state);
  if (bridge) boxes.push(textBox('compare-badge-text', bridge.text, bridge.kind === 'key'
    ? keyBridgeGeometry(bridge, n, groups, rowTop)?.badgeX ?? 0
    : bridgeGeometry(bridge.leftIndex, bridge.rightIndex, n, groups, rowTop).badgeX,
  bridge.kind === 'key' ? keyBridgeGeometry(bridge, n, groups, rowTop)?.badgeY ?? 0 : bridgeGeometry(bridge.leftIndex, bridge.rightIndex, n, groups, rowTop).badgeY,
  13));

  const guide = rangeGuide(state);
  if (guide) {
    const layout = rangeGuideLayout(state, rowTop);
    if (guide.split && guide.mid !== null) {
      const left = bracketBox(guide.l, guide.mid, n, groups, rowTop);
      const right = bracketBox(guide.mid + 1, guide.r, n, groups, rowTop);
      boxes.push(textBox('guide-left-caption', lang === 'zh' ? `左半 [${guide.l}..${guide.mid}]` : `Left [${guide.l}..${guide.mid}]`, (left.x1 + left.x2) / 2, layout.labelY, 12));
      boxes.push(textBox('guide-right-caption', lang === 'zh' ? `右半 [${guide.mid + 1}..${guide.r}]` : `Right [${guide.mid + 1}..${guide.r}]`, (right.x1 + right.x2) / 2, layout.labelY, 12));
      boxes.push(textBox('guide-mid', `mid = ${guide.mid}`, splitGapCenterX(guide.mid, n, groups), layout.labelY, 11.5));
    } else if (guide.segments.length > 0) {
      for (const segment of guide.segments) {
        if (!segment.label) continue;
        const x1 = slotX(segment.start, n, groups);
        const x2 = slotX(segment.end, n, groups) + CELL;
        boxes.push(textBox(`guide-caption-${segment.start}-${segment.end}`, segment.label, (x1 + x2) / 2, layout.labelY, 12));
      }
    }
    if (guide.showEnds) {
      boxes.push(textBox('guide-L', 'L', slotX(guide.l, n, groups), layout.labelY, 13));
      boxes.push(textBox('guide-R', 'R', slotX(guide.r, n, groups) + CELL, layout.labelY, 13));
    }
  }
  for (let slot = 0; slot < traySize; slot += 1) {
    if (!tray[slot]) continue;
    boxes.push(textBox(`tmp-value-${slot}`, String(tray[slot].value), trayCellCenterX(slot, traySize), ROW_TMP_Y + CELL / 2 + 5, 26));
    boxes.push(textBox(`tmp-index-${slot}`, String(slot), trayCellCenterX(slot, traySize), ROW_TMP_Y + CELL + INDEX_LABEL_DY, 12));
  }
  if (traySize > 0) {
    boxes.push(textBox('tmp-row-label', 'tmp[]', trayOrigin(traySize) - ROW_LABEL_GAP, ROW_TMP_Y + CELL / 2 + 5, 17, 'end'));
    const kIndex = mergePointerIndex(tray.length, traySize);
    const edgeY = belowPointerEdgeY(ROW_TMP_Y + CELL);
    boxes.push(textBox('pointer-text-k', 'k', trayCellCenterX(kIndex, traySize), edgeY + TRAY_POINTER_Y, 12));
  }
  return boxes;
}

/**
 * 估算一步状态在 920×520 画布内实际占用的包围盒:
 * a[] / tmp[] 卡片、行首标签、下标、上方指针胶囊、比较拱桥与徽标、区间括号与
 * L / mid / R 标注、悬浮 key 卡片与 key 标签、tmp 下方 k 指针。
 */
export function boardExtent(state: SortingSceneState): BoardExtent {
  const n = state.values.length;
  const groups = state.groups ?? null;
  const tray = state.mergeTray ?? [];
  const traySize = traySizeOf(state);
  const rowTop = rowTopFor(traySize);
  const rowBottom = rowTop + CELL;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const include = (x0: number, y0: number, x1: number, y1: number): void => {
    minX = Math.min(minX, x0);
    minY = Math.min(minY, y0);
    maxX = Math.max(maxX, x1);
    maxY = Math.max(maxY, y1);
  };
  const includePoint = (point: SortPoint, padding = 0): void => {
    include(point.x - padding, point.y - padding, point.x + padding, point.y + padding);
  };

  for (const item of sortGraphicBoxes(state)) {
    include(item.minX, item.minY, item.maxX, item.maxY);
  }

  const stacks = new Map<number, number>();
  for (const pointer of state.pointers ?? []) {
    const stack = stacks.get(pointer.index) ?? 0;
    stacks.set(pointer.index, stack + 1);
    const placement = pointerPlacement(state, pointer);
    const direction = placement.side === 'below' ? 1 : -1;
    const reach =
      (placement.side === 'below' ? TRAY_POINTER_Y : POINTER_CHIP_Y) +
      stack * POINTER_STACK_STEP;
    const chipCenterY = placement.edgeY + direction * reach;
    include(cellCenterX(pointer.index, n, groups) - 5, Math.min(placement.edgeY, chipCenterY), cellCenterX(pointer.index, n, groups) + 5, Math.max(placement.edgeY, chipCenterY));
  }

  const bridge = compareBridge(state);
  if (bridge) {
    if (bridge.kind === 'key') {
      const geo = keyBridgeGeometry(bridge, n, groups, rowTop);
      if (geo) {
        for (const point of [
          { x: geo.startX, y: geo.startY },
          { x: geo.control1X, y: geo.control1Y },
          { x: geo.control2X, y: geo.control2Y },
          { x: geo.endX, y: geo.endY },
        ]) includePoint(point, 1);
      }
    } else {
      const geo = bridgeGeometry(bridge.leftIndex, bridge.rightIndex, n, groups, rowTop);
      include(geo.x1 - 1, geo.yTop - BRIDGE_CORNER, geo.x2 + 1, rowTop);
    }
  }

  if (state.pickFrom !== undefined && state.pickFrom !== null && tray.length > 0) {
    const from = state.pickFrom;
    const target = trayCellCenterX(tray.length - 1, traySize);
    const arc = pickArcGeometry(cellCenterX(from, n, groups), rowBottom, target, ROW_TMP_Y);
    for (const point of arc.samples) includePoint(point, 2);
    includePoint(arc.start, 3.5);
    include(target - 6, ROW_TMP_Y - 10, target + 6, ROW_TMP_Y);
  }

  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  return { minX, minY, maxX, maxY };
}
