import { L } from '../../data/helpers';
import type { LText } from '../../types/content';
import { inputs, program, type SortId } from './programs';

export const durations = {
  ready: 850, move: 370, lower: 290, grip: 170, compare: 850, lift: 340,
  cross: 290, carry: 420, land: 350, open: 160, retract: 280,
  split: 850, range: 650, mark: 720, advance: 300, output: 460, done: 500,
};
export type Phase = keyof typeof durations;
export type Tone = 'cyan' | 'gold' | 'pink' | 'green';
type Variables = Partial<Record<'L' | 'mid' | 'R' | 'i' | 'j' | 'k' | 'p' | 'pivot' | 'key' | 'tmp', number>> & { swapped?: boolean };
export type Height = 'rest' | 'high' | 'low' | 'a' | 'tmp';
export interface Arm {
  x: number;
  y: Height;
  closed: boolean;
  value?: number;
}

export function arm(x: number, y: Height = 'rest', closed = false, value?: number): Arm {
  return { x, y, closed, value };
}

export interface Scene {
  a: (number | null)[];
  tmp: (number | null)[];
  dock?: { x: number; value: number };
  arms: Arm[];
  focus: number[];
  sorted: number[];
  ordered: number;
  pivotAt?: number;
  vars: Variables;
  comparisons: number;
  changes: number;
  tone: Tone;
  label: LText;
  status: LText;
  caption: LText;
}
export interface Frame extends Scene {
  phase: Phase;
  line: { cpp: number; py: number };
}

export class Director {
  readonly frames: Frame[] = [];
  readonly source;
  readonly s: Scene;
  readonly n: number;
  constructor(readonly id: SortId, caption: LText, input = inputs[id]) {
    this.source = program(id, input);
    this.n = input.length;
    this.s = {
      a: [...input], tmp: Array(input.length).fill(null), arms: [arm(2), arm(3)],
      focus: [], sorted: [], ordered: 0, vars: {}, comparisons: 0, changes: 0,
      tone: 'cyan', label: L('初始数组', 'Input'), status: L('读入数组 a[]', 'Read the array a[]'), caption,
    };
    if (id === 'sorting-2') this.s.arms = [arm(0)];
    this.emit('ready', 'init');
    this.emit('advance', 'size', L(`数组共有 ${this.n} 个数`, `The array holds ${this.n} numbers`));
  }

  emit(phase: Phase, tag: string, status = this.s.status, tone = this.s.tone, pyTag = tag) {
    this.s.status = status;
    this.s.tone = tone;
    this.frames.push({ ...structuredClone(this.s), phase, line: this.source.line(tag, pyTag) });
  }

  move(indices: number[], tag: string, status: LText) {
    this.s.focus = indices;
    this.s.arms = indices.map(x => arm(x));
    this.emit('move', tag, status, 'gold');
  }

  grip(indices: number[], tag: string, y: Height = 'a', pyTag = tag) {
    this.s.arms = indices.map(x => arm(x, y));
    this.emit('lower', tag, undefined, undefined, pyTag);
    this.s.arms.forEach(claw => { claw.closed = true; });
    this.emit('grip', tag, undefined, undefined, pyTag);
  }

  release(tag: string, pyTag = tag) {
    this.s.arms = this.s.arms.map(({ x, y }) => arm(x, y));
    this.emit('open', tag, undefined, undefined, pyTag);
    this.s.arms = this.s.arms.map(({ x }) => arm(x));
    this.emit('retract', tag, undefined, undefined, pyTag);
  }

  // Payload belongs to exactly one place at a time. A landing frame still
  // carries it, then the open frame commits it to the destination slot.
  pick(x: number, tag: string, y: Height = 'low', from: 'a' | 'tmp' = 'a', pyTag = tag) {
    const value = this.s[from][x]!;
    this.s[from][x] = null;
    this.s.arms = [arm(x, y, true, value)];
    this.emit('lift', tag, undefined, undefined, pyTag);
  }

  land(x: number, tag: string, row: 'a' | 'tmp' = 'a', pyTag = tag) {
    const claw = this.s.arms[0];
    if (claw.x !== x) {
      claw.x = x;
      this.emit('carry', tag, undefined, undefined, pyTag);
    }
    claw.y = row;
    this.emit('land', tag, undefined, undefined, pyTag);
    this.s[row][x] = claw.value!;
    this.s.changes++;
  }

  swap(x: number, y: number, tag?: 'swap' | 'put') {
    const s = this.s;
    const first = s.a[x]!, second = s.a[y]!;
    if (tag) {
      this.move([x, y], tag, L(`交换 ${first} 和 ${second}`, `Swap ${first} and ${second}`));
      this.grip([x, y], tag);
    } else {
      s.vars.tmp = first;
      s.status = L(`用 tmp 暂存 ${first}`, `Save ${first} in tmp`);
    }
    s.a[x] = s.a[y] = null;
    s.arms = [arm(x, 'high', true, first), arm(y, 'low', true, second)];
    this.emit('lift', tag ?? 'save', undefined, 'pink');
    s.arms[0].x = s.arms[1].x = (x + y) / 2;
    this.emit('cross', tag ?? 'left', L(`${second} 移向 a[${x}]`, `Move ${second} to a[${x}]`));
    s.arms[0].x = y;
    s.arms[1].x = x;
    this.emit('cross', tag ?? 'right', L(`${first} 移向 a[${y}]`, `Move ${first} to a[${y}]`));
    s.arms.forEach(claw => { claw.y = 'a'; });
    this.emit('land', tag ?? 'right');
    s.a[x] = second;
    s.a[y] = first;
    if (tag === 'put') s.pivotAt = x;
    if (!tag) s.vars.swapped = true;
    s.changes++;
    s.status = L('交换完成', 'Swap complete');
    this.release(tag ?? 'changed');
  }

  finish() {
    const s = this.s;
    s.focus = [];
    s.arms = [];
    s.pivotAt = undefined;
    s.label = L('输出', 'Output');
    s.caption = L('从左到右读一遍，数字已经从小到大排好了。', 'Read from left to right. The numbers are now in ascending order.');
    for (let k = 0; k < this.n; k++) {
      s.focus = [k];
      s.vars = { k };
      const out = s.a.slice(0, k + 1).join('  ');
      this.emit('output', 'print', L(`输出  ${out}`, `Output  ${out}`), 'green');
    }
    s.vars = {};
    s.focus = [];
    s.label = L('排序完成', 'Sorted');
    this.emit('done', 'done');
    return { ...this.source, frames: this.frames, id: this.id };
  }
}

export interface Cursor { index: number; progress: number }
export const replay = (): Cursor => ({ index: 0, progress: 0 });
type Timeline = readonly Pick<Frame, 'phase'>[];
export function seek(frames: Timeline, index: number): Cursor {
  return { index: Math.min(frames.length - 1, Math.max(0, Math.trunc(index) || 0)), progress: 1 };
}
export const prevStep = (frames: Timeline, cursor: Cursor) => seek(frames, cursor.index - 1);
export const nextStep = (frames: Timeline, cursor: Cursor) => seek(frames, cursor.index + 1);

export function advance(frames: Timeline, cursor: Cursor, ms: number, reduced: boolean): Cursor {
  let { index, progress } = cursor;
  while (ms > 0) {
    const duration = durations[frames[index].phase] * (reduced ? 0.55 : 1);
    const remaining = (1 - progress) * duration;
    if (ms < remaining) return { index, progress: progress + ms / duration };
    if (index === frames.length - 1) return { index, progress: 1 };
    ms -= remaining;
    index++;
    progress = 0;
  }
  return { index, progress };
}
