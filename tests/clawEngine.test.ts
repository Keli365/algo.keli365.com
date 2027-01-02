import { describe, expect, it } from 'vitest';
import { buildScript } from '../src/engine/claw';
import { inputs, type SortId } from '../src/engine/claw/programs';
import { advance, durations, nextStep, prevStep, replay, seek } from '../src/engine/claw/timeline';
import { getUI } from '../src/data/ui';

const cases: [SortId, number, number][] = [
  ['sorting-1', 15, 9], ['sorting-2', 12, 14], ['sorting-3', 11, 32], ['sorting-4', 9, 4],
];

describe.each(cases)('%s', (id, comparisons, changes) => {
  const { frames, code } = buildScript(id);
  const input = inputs[id];
  const sorted = [...input].sort((a, b) => a - b);
  const last = frames.length - 1;

  it('preserves every number in every phase and finishes in increasing order', () => {
    expect(frames[0].a).toEqual(input);
    for (const frame of frames) {
      const inventory = [...frame.a, ...frame.tmp, frame.dock?.value, ...frame.arms.map(a => a.value)]
        .filter((v): v is number => v != null).sort((a, b) => a - b);
      expect(inventory, frame.status.en).toEqual(sorted);
      expect(frame.sorted.every(x => frame.a[x] === sorted[x])).toBe(true);
    }
    expect(frames[last].a).toEqual(sorted);
    expect(frames[last].sorted.slice().sort()).toEqual(input.map((_, i) => i));
    expect(frames[last]).toMatchObject({ comparisons, changes, phase: 'done' });
    expect(frames.filter(f => f.phase === 'output').map(f => f.vars.k)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('points to real statements in both programs, with bilingual text', () => {
    for (const frame of frames) {
      for (const lang of ['cpp', 'py'] as const) {
        const row = code[lang][frame.line[lang] - 1];
        expect(row).toBeDefined();
        expect(row.trim()).not.toMatch(/^[{}]*$/);
        expect(row).not.toContain('|');
      }
      for (const text of [frame.caption, frame.status, frame.label]) {
        expect(text.zh.trim()).toBeTruthy();
        expect(text.en.trim()).toBeTruthy();
        expect(text.en).not.toMatch(/\p{Script=Han}/u);
      }
      expect(JSON.stringify(frame.vars)).not.toMatch(/\p{Script=Han}/u);
    }
    expect(JSON.stringify(getUI('en').claw)).not.toMatch(/\p{Script=Han}/u);
  });

  it('reconstructs all snapshots in both directions and clips navigation at the ends', () => {
    const copy = structuredClone(frames);
    let cursor = replay();
    expect(prevStep(frames, cursor).index).toBe(0);
    expect(seek(frames, NaN).index).toBe(0);
    expect(seek(frames, Infinity).index).toBe(last);
    for (let n = 1; n <= last; n++) {
      cursor = nextStep(frames, cursor);
      expect(cursor).toEqual({ index: n, progress: 1 });
      expect(frames[cursor.index]).toEqual(copy[n]);
    }
    expect(nextStep(frames, cursor)).toEqual(cursor);
    for (let n = last - 1; n >= 0; n--) {
      cursor = prevStep(frames, cursor);
      expect(frames[cursor.index]).toEqual(copy[n]);
      expect(cursor).toEqual(seek(frames, n));
    }
    expect(buildScript(id).frames).toEqual(copy);
    expect(frames[replay().index]).toEqual(copy[0]);
  });

  it('keeps slot indices and timing finite, including reduced motion and large time jumps', () => {
    for (const [n, frame] of frames.entries()) {
      const slots = [...frame.focus, ...frame.sorted, ...frame.arms.map(a => a.x)];
      expect(slots.every(x => Number.isFinite(x) && x >= 0 && x < input.length)).toBe(true);
      expect(Object.values(frame.vars).every(x => typeof x === 'boolean' || Number.isFinite(x))).toBe(true);
      for (const reduced of [false, true]) {
        const ms = durations[frame.phase] * (reduced ? 0.55 : 1);
        const start = { index: n, progress: 0 };
        expect(advance(frames, start, ms / 2, reduced)).toEqual({ index: n, progress: 0.5 });
        expect(advance(frames, start, ms, reduced)).toEqual(n === last
          ? { index: last, progress: 1 } : { index: n + 1, progress: 0 });
      }
    }
    expect(advance(frames, replay(), 1e8, false)).toEqual({ index: last, progress: 1 });
  });
});

it('shows both assignments during a bubble swap and stops after a clean pass', () => {
  const { frames, code } = buildScript('sorting-1');
  const assignments = frames.filter(f => f.phase === 'cross').slice(0, 2);
  expect(assignments.map(f => code.cpp[f.line.cpp - 1].trim())).toEqual(['a[j] = a[j + 1];', 'a[j + 1] = tmp;']);
  expect(frames.some(f => f.phase === 'mark' && f.vars.swapped === false)).toBe(true);
});

it('merges real heads into each interval and then copies exactly those slots back', () => {
  const { frames, code } = buildScript('sorting-3');
  const drops = frames.filter(f => f.phase === 'land');
  expect(drops.map(f => f.vars.k)).toEqual([0, 1, 0, 1, 2, 3, 4, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
  const [first] = drops.slice(-6);
  expect(first.vars).toMatchObject({ L: 0, mid: 2, R: 5, i: 0, j: 3, k: 0 });
  expect(first.status.en).toContain('27 > 3');
  expect(code.cpp[first.line.cpp - 1]).toContain('tmp[k++] = a[j++]');
  expect(first.arms[0]).toMatchObject({ x: 0, y: 'tmp', value: 3 });
  expect(frames.filter(f => f.phase === 'lift' && f.arms[0].y === 'a').map(f => f.vars.k))
    .toEqual(drops.map(f => f.vars.k));
});
