import type { LText } from '../../types/content';
import { anchoredProgram } from './programs';
import type { Frame, Phase, Tone } from './timeline';

export type LabId = `${'big-o' | 'memory-lists' | 'stacks-queues'}-${1 | 2 | 3 | 4}`;
export type Layout = 'growth' | 'scan' | 'binary' | 'pairs' | 'address' | 'shift' |
  'resize' | 'list' | 'stack' | 'brackets' | 'calls' | 'queue' | 'ring';
export type Cell = number | string | null;
export interface Slot { row: 'a' | 'aux' | 'port'; x: number }
export const at = (x: number, row: Slot['row'] = 'a'): Slot => ({ x, row });
export const port = at(0, 'port');
export interface LabArm extends Slot {
  height: 'rest' | 'tile' | 'carry';
  closed: boolean;
  value?: Exclude<Cell, null>;
}

interface LabState extends Pick<Frame, 'tone' | 'label' | 'caption' | 'status'> {
  layout: Layout;
  a: Cell[];
  aux: Cell[];
  port: Cell[];
  arms: LabArm[];
  vars: Record<string, number | string | boolean>;
  counts: [number, number];
  marked: number[];
  // Node identities are stable physical slots, independent of traversal order.
  links: (number | null)[];
}
export interface LabFrame extends LabState, Pick<Frame, 'line' | 'phase'> {}

interface LessonSpec {
  id: LabId;
  name: string;
  cpp: string;
  py: string;
  layout: Layout;
  metrics: [LText, LText];
  label: LText;
  status: LText;
  caption: LText;
  a: Cell[];
  aux?: Cell[];
  links?: (number | null)[];
  vars?: LabState['vars'];
  counts?: LabState['counts'];
  start?: Slot;
}

export const empty = (n: number): Cell[] => Array<Cell>(n).fill(null);
export const math = (text: string): LText => ({ zh: text, en: text });
export function main(body: string, headers: string[] = [], declarations = '') {
  const includes = ['iostream', ...headers].map(h => '#include <' + h + '>').join('\n');
  return `${includes}
using namespace std;
${declarations}int main() {
${body}
  return 0;
}`;
}

export class LabDirector {
  readonly frames: LabFrame[] = [];
  readonly source;
  readonly s: LabState;
  constructor(private readonly spec: LessonSpec) {
    const { name, cpp, py, layout, label, status, caption, a, aux = [], links = [], vars = {}, start = at(0) } = spec;
    this.source = anchoredProgram(name, cpp, py);
    this.s = {
      layout, label, status, caption, a, aux, links, vars, port: [null], marked: [],
      arms: [{ ...start, height: 'rest', closed: false }], tone: 'cyan', counts: spec.counts ?? [0, 0],
    };
    this.emit('ready', 'init');
  }

  emit(phase: Phase, tag: string, status = this.s.status, tone: Tone = this.s.tone) {
    this.s.status = status;
    this.s.tone = tone;
    this.frames.push({ ...structuredClone(this.s), phase, line: this.source.line(tag) });
  }

  move(slots: Slot[], tag: string, status: LText) {
    this.s.arms = slots.map(slot => ({ ...slot, height: 'rest', closed: false }));
    this.emit('move', tag, status, 'gold');
  }

  grip(tag: string) {
    for (const arm of this.s.arms) arm.height = 'tile';
    this.emit('lower', tag);
    for (const arm of this.s.arms) arm.closed = true;
    this.emit('grip', tag);
  }

  release(tag: string) {
    for (const arm of this.s.arms) {
      arm.closed = false;
      delete arm.value;
    }
    this.emit('open', tag);
    for (const arm of this.s.arms) arm.height = 'rest';
    this.emit('retract', tag);
  }

  // The arm owns the payload until open. A copy leaves its source intact.
  // Commit metadata at the same boundary as the write, also when scrubbing.
  transfer(from: Slot, to: Slot, tag: string, status: LText, options: {
    copy?: boolean;
    onLift?: () => void;
    onDrop?: () => void;
  } = {}) {
    const s = this.s;
    const value = s[from.row][from.x];
    if (value == null || s[to.row][to.x] !== null) throw new Error(`Invalid transfer in ${this.spec.id}/${tag}`);
    this.move([from], tag, status);
    this.grip(tag);
    const arm = s.arms[0];
    if (!options.copy) s[from.row][from.x] = null;
    arm.value = value;
    arm.height = 'carry';
    options.onLift?.();
    this.emit('lift', tag);
    Object.assign(arm, to);
    this.emit('carry', tag);
    arm.height = 'tile';
    this.emit('land', tag);
    s[to.row][to.x] = value;
    s.tone = 'green';
    options.onDrop?.();
    this.release(tag);
  }

  finish(status: LText, caption: LText) {
    this.s.caption = caption;
    this.emit('done', 'done', status, this.s.tone);
    const { id, metrics } = this.spec;
    return { ...this.source, id, metrics, frames: this.frames };
  }
}

export type LabScript = ReturnType<LabDirector['finish']>;
