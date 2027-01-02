import type { IsoTone, LText } from './content';

/* ------------------------------------------------------------------ */
/*  Ch01 · 复杂度舞台                                                  */
/* ------------------------------------------------------------------ */

export type ComplexityKey = 'constant' | 'log' | 'linear' | 'quadratic';

export interface WorkloadSceneState {
  mode: 'workload';
  n: number;
  active: ComplexityKey[];
  caption?: LText;
}

export interface LookupSceneState {
  mode: 'lookup';
  variant: 'direct' | 'linear';
  items: number[];
  target: number;
  activeIndex: number | null;
  scanned: number[];
  found: boolean;
  caption?: LText;
}

export interface BinarySceneState {
  mode: 'binary';
  items: number[];
  target: number;
  low: number;
  high: number;
  mid: number | null;
  found: boolean;
  discarded: number[];
  caption?: LText;
}

export type ComplexitySceneState =
  | WorkloadSceneState
  | LookupSceneState
  | BinarySceneState;

/* ------------------------------------------------------------------ */
/*  Ch02 · 内存舞台                                                    */
/* ------------------------------------------------------------------ */

export type CellTone =
  | 'idle'
  | 'active'
  | 'scanned'
  | 'new'
  | 'moved'
  | 'removed'
  | 'done'
  | 'ghost';

export interface ArrayCell {
  value: number | string | null;
  state?: CellTone;
}

export interface FormulaInfo {
  base: string;
  index: number;
  size: number;
  offset: string;
  address: string;
}

export interface ArraySceneState {
  mode: 'array';
  name?: string;
  baseAddress?: string;
  cellSize?: number;
  cells: ArrayCell[];
  activeIndex?: number | null;
  formula?: FormulaInfo | null;
  shiftDir?: 'left' | 'right' | null;
  caption?: LText;
}

export interface ResizeSceneState {
  mode: 'resize';
  oldValues: (number | null)[];
  newValues: (number | null)[];
  copied: number;
  phase: 'full' | 'allocate' | 'copy' | 'release' | 'write' | 'done';
  newValue?: number | null;
  caption?: LText;
}

export interface LinkedNode {
  id: string;
  value: number;
  address: string;
  /** 等距世界坐标（单位格）。 */
  x: number;
  y: number;
  state?: 'idle' | 'active' | 'new' | 'done' | 'muted';
}

export interface LinkedArrow {
  from: string;
  to: string | null;
  kind?: 'next' | 'new' | 'bypass';
  lift?: number;
  bend?: number;
}

export interface LinkedPointer {
  label: string;
  nodeId: string;
  tone?: IsoTone;
}

export interface LinkedSceneState {
  mode: 'linked';
  nodes: LinkedNode[];
  arrows: LinkedArrow[];
  pointers: LinkedPointer[];
  caption?: LText;
}

export type MemorySceneState = ArraySceneState | ResizeSceneState | LinkedSceneState;

/* ------------------------------------------------------------------ */
/*  Ch03 · 栈与队列舞台                                                */
/* ------------------------------------------------------------------ */

export type StackVariant = 'plain' | 'brackets' | 'calls';

export interface StackCell {
  label: string;
  sub?: string;
  state?: 'idle' | 'active' | 'new' | 'match' | 'mismatch';
}

export interface StackGhost {
  label: string;
  kind: 'push' | 'pop';
}

export interface StackToken {
  text: string;
  state?: 'pending' | 'active' | 'ok' | 'error';
}

export interface StackSceneState {
  mode: 'stack';
  variant?: StackVariant;
  items: StackCell[];
  ghost?: StackGhost | null;
  highlightIndex?: number | null;
  /** 是否绘制 top 指针（默认 true）。 */
  pointer?: boolean;
  tokens?: StackToken[];
  cursor?: number | null;
  status?: 'idle' | 'ok' | 'error';
  caption?: LText;
}

export interface QueueSceneState {
  mode: 'queue';
  circular: boolean;
  capacity: number;
  slots: (string | null)[];
  head: number;
  tail: number;
  /** 当前步骤被写入或刚刚腾空的槽位，用于精确高亮。 */
  activeSlot?: number | null;
  highlight?: 'head' | 'tail' | 'both' | 'enqueue' | 'dequeue' | 'overflow' | 'full' | 'idle';
  incoming?: string | null;
  caption?: LText;
}

export type StackQueueSceneState = StackSceneState | QueueSceneState;

/* ------------------------------------------------------------------ */
/*  Ch04 · 排序舞台                                                    */
/* ------------------------------------------------------------------ */

export interface SortPointer {
  label: string;
  index: number;
  tone?: IsoTone;
}

export interface SortGroup {
  start: number;
  end: number;
  label?: string;
  tone?: 'accent' | 'info' | 'ok' | 'warn' | 'muted';
}

export interface SortingSceneState {
  mode: 'sorting';
  values: number[];
  pointers?: SortPointer[];
  compare?: [number, number] | null;
  swap?: [number, number] | null;
  /** 已经确定最终位置的元素下标（绿色底座）。 */
  settled?: number[];
  /** 当前处理的区间 [l, r]。 */
  range?: [number, number] | null;
  /** 归并 / 快排的分组底板。 */
  groups?: SortGroup[];
  /** 局部有序下标集合（有序前缀 / 已合并的有序子段），不等于最终归位。 */
  ordered?: number[];
  /** 基准值下标（琥珀色）。 */
  pivot?: number | null;
  /** 插入排序中暂存在“手里”的 key 与空位。 */
  keyValue?: number | null;
  keyFrom?: number | null;
  holeIndex?: number | null;
  /**
   * 归并排序临时合并槽 tmp：已填入槽位绘制为卡片，未填入槽位按 mergeTraySize 绘制为空槽。
   */
  mergeTray?: Array<{ value: number; tone?: IsoTone; active?: boolean }>;
  /** 合并槽总槽位数（未填入的空槽也参与渲染）。 */
  mergeTraySize?: number;
  /** 上方主轨道中已被挑走放入 tmp 的下标（渲染为极浅的已取走幽灵空位）。 */
  consumed?: number[];
  /** 当前步骤刚从上方哪个下标挑进合并槽（画一条弧线指向下方新落入的槽位）。 */
  pickFrom?: number | null;
  /** 覆盖舞台右上角“已归位”统计；未设置时按 settled 统计。 */
  statusBadge?: LText;
  caption?: LText;
}

/* ------------------------------------------------------------------ */
/*  汇总联合类型                                                        */
/* ------------------------------------------------------------------ */

export type SceneState =
  | ComplexitySceneState
  | MemorySceneState
  | StackQueueSceneState
  | SortingSceneState;
