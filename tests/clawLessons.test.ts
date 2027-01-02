import { describe, expect, it } from 'vitest';
import { allLessons } from '../src/data/chapters';
import { buildScript } from '../src/engine/claw';
import type { Cell, LabFrame, LabId } from '../src/engine/claw/lab';
import { advance, durations, nextStep, prevStep, replay, seek } from '../src/engine/claw/timeline';

const cases: Record<LabId, [number, Cell[], number[], Partial<LabFrame['vars']>]> = {
  'big-o-1': [87, [1, 6, 32, 1024], [32, 1024], { n: 32 }],
  'big-o-2': [58, [42, 17, 63, 8, 25, 91, 34, 50], [1, 8], { pos: 7 }],
  'big-o-3': [37, [3, 7, 11, 18, 24, 31, 42, 56, 63, 79], [4, 1], { L: 6, mid: 6, R: 6 }],
  'big-o-4': [211, [1, 6, 3, 9, 4, 7, 2, 8], [28, 4], { checks: 28, pairs: 4 }],
  'memory-lists-1': [38, [12, 27, 35, 41, 58], [1, 4], { addr: '0x10C', value: 41 }],
  'memory-lists-2': [85, [12, 99, 35, 41, 58, null], [3, 4], { n: 5 }],
  'memory-lists-3': [53, [12, 27, 35, 41, 58, null, null, null], [4, 1], { size: 5, cap: 8 }],
  'memory-lists-4': [56, [10, 20, null, 30], [4, 3], { prev: 20 }],
  'stacks-queues-1': [26, [10, 20, null], [1, 1], { top: 1, peek: 30, item: 30 }],
  'stacks-queues-2': [125, ['main', null, null, null], [5, 5], { top: 0, result: 6 }],
  'stacks-queues-3': [114, [null, null, 'C', 'D', 'E', 'F'], [6, 2], { head: 2, tail: 6 }],
  'stacks-queues-4': [142, ['G', 'H', 'I', 'J', 'K', null], [6, 4], { head: 0, tail: 5 }],
};

it('routes all 16 lessons to unique scripts and preserves the 693 sorting frames', () => {
  const scripts = allLessons.map(({ id }) => buildScript(id));
  expect(Object.keys(cases)).toEqual(scripts.filter(s => 'metrics' in s).map(s => s.id));
  expect(new Set(scripts.map(s => s.name)).size).toBe(16);
  expect(scripts.filter(s => !('metrics' in s)).map(s => s.frames.length)).toEqual([150, 162, 284, 97]);
  expect(() => buildScript('unknown')).toThrow(/Missing claw/);
});

describe.each(Object.keys(cases) as LabId[])('%s', id => {
  const { code, frames, metrics } = buildScript(id);
  const [count, a, counts, vars] = cases[id];

  it('plays a complete trace and returns the expected result', () => {
    expect(frames).toHaveLength(count);
    expect(frames[0].phase).toBe('ready');
    expect(frames.at(-1)).toMatchObject({ phase: 'done', a, counts, vars });
    expect(frames.at(-1)!.arms.every(arm => !arm.closed && arm.height === 'rest')).toBe(true);
    expect(advance(frames, replay(), 1e8, false)).toEqual(seek(frames, count - 1));
    for (const [i, f] of frames.entries()) {
      expect(advance(frames, { index: i, progress: 0 }, durations[f.phase] / 2, false)).toEqual({ index: i, progress: 0.5 });
      expect(nextStep(frames, seek(frames, i))).toEqual(seek(frames, i + 1));
      expect(prevStep(frames, seek(frames, i))).toEqual(seek(frames, i - 1));
    }
    expect(buildScript(id).frames).toEqual(frames);
  });

  it('maps every frame to real statements and localized labels', () => {
    for (const lang of ['cpp', 'py'] as const) {
      expect(code[lang].join('\n')).not.toMatch(/^\w+\||\p{Script=Han}/mu);
      for (const f of frames) {
        const n = f.line[lang];
        expect(Number.isInteger(n) && n >= 1 && n <= code[lang].length).toBe(true);
        expect(code[lang][n - 1].trim()).not.toMatch(/^(?:[{}]*|#.*|\/\/.*)$/);
      }
    }
    for (const { label, status, caption, vars, a, aux, port } of frames) {
      for (const text of [label, status, caption, ...metrics]) {
        expect(text.zh.trim()).toBeTruthy();
        expect(text.en.trim()).toBeTruthy();
        expect(text.en).not.toMatch(/\p{Script=Han}/u);
      }
      expect(JSON.stringify({ vars, a, aux, port })).not.toMatch(/\p{Script=Han}/u);
    }
  });

  it('keeps arms in bounds and commits each payload exactly at release', () => {
    for (const [i, f] of frames.entries()) {
      expect(f.counts.every(x => Number.isInteger(x) && x >= 0)).toBe(true);
      expect([...f.a, ...f.aux, ...f.port, ...Object.values(f.vars)].every(x =>
        x === null || typeof x === 'string' || typeof x === 'boolean' || Number.isFinite(x))).toBe(true);
      for (const arm of f.arms) {
        expect(Number.isInteger(arm.x) && arm.x >= 0 && arm.x < f[arm.row].length).toBe(true);
        if (arm.value != null) {
          expect(arm.closed).toBe(true);
          expect(['lift', 'carry', 'land']).toContain(f.phase);
        }
        if (f.phase === 'land') {
          const open = frames[i + 1];
          expect(f[arm.row][arm.x]).toBeNull();
          expect(open.phase).toBe('open');
          expect(open[arm.row][arm.x]).toBe(arm.value);
          expect(open.arms[0].value).toBeUndefined();
          expect(frames[i + 2].phase).toBe('retract');
        }
      }
    }
  });
});

it('shows two growth samples and retains the direct read while scanning', () => {
  const growth = buildScript('big-o-1').frames;
  expect(growth.filter(f => f.phase === 'output').map(f => f.a)).toEqual([[1, 5, 16, 256], [1, 6, 32, 1024]]);
  expect(growth.at(-1)!.aux).toEqual([1, 5, 16, 256]);
  const scan = buildScript('big-o-2').frames.filter(f => f.phase === 'compare');
  expect(scan.map(f => f.vars.i)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(scan.every(f => f.counts[0] === 1 && f.a[0] === f.aux[0])).toBe(true);
});

it('probes only the midpoint of each live interval and never loses the target', () => {
  const probes = buildScript('big-o-3').frames.filter(f => f.phase === 'grip');
  expect(probes.map(f => [f.vars.L, f.vars.mid, f.vars.R])).toEqual([[0, 4, 9], [5, 7, 9], [5, 5, 6], [6, 6, 6]]);
  expect(probes.map(f => f.a[f.arms[0].x])).toEqual([24, 56, 31, 42]);
});

it('checks every unordered pair exactly once', () => {
  const pairs = buildScript('big-o-4').frames.filter(f => f.phase === 'compare');
  expect(pairs).toHaveLength(28);
  expect(new Set(pairs.map(f => f.vars.i + ',' + f.vars.j)).size).toBe(28);
  expect(pairs.every(f => f.vars.i < f.vars.j)).toBe(true);
  expect(pairs.filter(f => f.tone === 'green').map(f => f.arms.map(a => f.a[a.x]))).toEqual([[1, 9], [6, 4], [3, 7], [2, 8]]);
});

it('reads a copy, moves a single gap, then changes buffers only after all four copies', () => {
  const read = buildScript('memory-lists-1').frames;
  expect(read.every(f => f.a[3] === 41)).toBe(true);
  expect(read.at(-1)!.port).toEqual([41]);
  const edits = buildScript('memory-lists-2').frames.filter(f => f.phase === 'land');
  expect(edits.map(f => f.arms[0].value)).toEqual([58, 41, 35, 99, 27, 99, 35, 41, 58]);
  expect(edits[4].a).toEqual([12, null, 99, 35, 41, 58]);
  const resize = buildScript('memory-lists-3').frames;
  for (const f of resize.filter(f => f.aux.length)) {
    expect(f.a).toEqual([12, 27, 35, 41]);
    expect(f.aux.filter(x => x !== null)).toEqual(f.a.slice(0, f.counts[0]));
  }
  expect(resize.find(f => f.a.length === 8)!.a).toEqual([12, 27, 35, 41, null, null, null, null]);
});

it('preserves the tail through insertion and detaches the node before freeing it', () => {
  const frames = buildScript('memory-lists-4').frames;
  for (const f of frames) {
    const seen = new Set<number>();
    for (let p: number | null = 0; p !== null; p = f.links[p]) {
      expect(seen.has(p)).toBe(false);
      expect(f.a[p]).toBeTypeOf('number');
      seen.add(p);
    }
    expect([...seen].map(i => f.a[i])).toEqual(f.links[1] === 2 ? [10, 20, 25, 30] : [10, 20, 30]);
  }
  expect(frames.filter(f => f.phase === 'mark').map(f => f.links)).toEqual([
    [1, 3, 3, null], [1, 2, 3, null], [1, 3, 3, null],
  ]);
  expect(frames.at(-1)!.links).toEqual([1, 3, null, null]);
});

it('never leaves a hole below top, peeks without popping and unwinds in LIFO order', () => {
  const stack = buildScript('stacks-queues-1').frames;
  const frames = buildScript('stacks-queues-2').frames;
  for (const f of [...stack, ...frames]) {
    expect(f.a.every((v, i) => (v !== null) === (i <= Number(f.vars.top)))).toBe(true);
    if (f.layout === 'calls' && Number(f.vars.top) > 0) {
      expect(f.a[Number(f.vars.top)]).toBe(`fact(${f.vars.n})`);
    }
  }
  expect(stack.find(f => f.phase === 'mark')!.a).toEqual([10, 20, 30]);
  expect(frames.filter(f => f.phase === 'land' && f.arms[0].row === 'port').map(f => f.arms[0].value))
    .toEqual(['[', '(', 'fact(1)', 'fact(2)', 'fact(3)']);
  expect(frames.some(f => f.vars.valid === true && f.vars.top === -1)).toBe(true);
});

it.each(['stacks-queues-3', 'stacks-queues-4'] as const)('%s preserves FIFO and refuses an illegal write', id => {
  const frames = buildScript(id).frames;
  const ring = id === 'stacks-queues-4';
  const rejected = frames.filter(f => f.phase === 'mark' && f.tone === 'pink');
  expect(rejected.map(f => f.port[0])).toEqual([ring ? 'H' : 'G']);
  expect(frames.filter(f => f.phase === 'output').map(f => f.port[0])).toEqual(ring ? ['C', 'D', 'E', 'F'] : ['A', 'B']);
  for (const f of frames) {
    const head = Number(f.vars.head), tail = Number(f.vars.tail);
    expect(head >= 0 && head < 6 && tail >= 0 && tail <= (ring ? 5 : 6)).toBe(true);
    expect(f.a.filter(Boolean).length).toBeLessThanOrEqual(ring ? 5 : 6);
    // An assignment/clear and its following pointer update are separate instructions.
    if (['ready', 'mark', 'compare', 'output', 'done'].includes(f.phase)) {
      expect(f.a.every((v, i) => (v !== null) === (tail >= head ? i >= head && i < tail : i >= head || i < tail))).toBe(true);
    }
  }
  if (ring) {
    for (const key of ['head', 'tail']) {
      expect(frames.some((f, i) => f.vars[key] === 0 && frames[i - 1]?.vars[key] === 5)).toBe(true);
    }
  }
});
