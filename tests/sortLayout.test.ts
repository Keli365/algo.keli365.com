import { describe, expect, it } from 'vitest';
import { chapter04 } from '../src/data/chapters/ch04-sorting';
import {
  BRACKET_LABEL_DY,
  BRACKET_OFFSET,
  BRACKET_TICK,
  BRIDGE_LIFT,
  BRIDGE_PAD_X,
  CARD_LIFT,
  CELL,
  COMPARE_SYMBOL,
  GROUP_GAP,
  INDEX_LABEL_DY,
  KEY_FLOAT_GAP,
  POINTER_CHIP_Y,
  ROW_A_Y,
  ROW_SINGLE_Y,
  ROW_TMP_Y,
  STEP,
  SWAP_DOWN,
  SWAP_UP,
  TRAY_POINTER_Y,
  VIEW_H,
  VIEW_W,
  badgeWidth,
  belowPointerEdgeY,
  boardExtent,
  bracketBox,
  bracketPath,
  bridgeGeometry,
  bridgePath,
  cardToneAt,
  cellCenterX,
  compareBridge,
  comparedValue,
  flightOffset,
  gapBefore,
  gapCountBefore,
  keyBridgeGeometry,
  keyCardTop,
  layoutSpan,
  mergePointerIndex,
  mergeTraySlotX,
  pickArcGeometry,
  pointerPlacement,
  rangeGuide,
  rangeGuideLayout,
  sampleCubicBezier,
  sortGraphicBoxes,
  sortTextBoxes,
  rowOrigin,
  rowTopFor,
  rowWidth,
  slotX,
  splitGapCenterX,
  trayCellCenterX,
  trayOrigin,
  trayRowWidth,
  traySizeOf,
} from '../src/engine/sortLayout';
import type { SortingSceneState } from '../src/types/scene';

function lessonSteps(id: string): SortingSceneState[] {
  const lesson = chapter04.lessons.find((item) => item.id === id);
  if (!lesson) throw new Error(`missing lesson ${id}`);
  return lesson.steps.map((step) => step.scene as SortingSceneState);
}

const bubbleSteps = lessonSteps('sorting-1');
const insertionSteps = lessonSteps('sorting-2');
const mergeSteps = lessonSteps('sorting-3');
const quickSteps = lessonSteps('sorting-4');
const allSortingSteps = chapter04.lessons.flatMap((lesson) =>
  lesson.steps.map((step) => ({ id: step.id, scene: step.scene as SortingSceneState })),
);

type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

function pointHitsBox(point: { x: number; y: number }, bounds: Bounds, padding = 0): boolean {
  return (
    point.x >= bounds.minX - padding &&
    point.x <= bounds.maxX + padding &&
    point.y >= bounds.minY - padding &&
    point.y <= bounds.maxY + padding
  );
}

describe('sortLayout · 2D 平面常量与居中', () => {
  it('uses the 920×520 pure-2D board with square cards', () => {
    expect(VIEW_W).toBe(920);
    expect(VIEW_H).toBe(520);
    expect(CELL).toBe(72);
    expect(STEP).toBe(86);
    expect(GROUP_GAP).toBe(32);
    expect(STEP - CELL).toBe(14);
  });

  it('pins fixed rows: a[] at 165 with tmp[] at 345, otherwise a[] at 235', () => {
    expect(ROW_A_Y).toBe(165);
    expect(ROW_TMP_Y).toBe(345);
    expect(ROW_SINGLE_Y).toBe(235);
    expect(rowTopFor(6)).toBe(ROW_A_Y);
    expect(rowTopFor(0)).toBe(ROW_SINGLE_Y);
  });

  it('centers a plain row horizontally and spaces cells by STEP', () => {
    const scene = quickSteps[0]; // 5 elements, no groups
    const n = scene.values.length;
    const span = layoutSpan(n, null);
    expect(span.width).toBe((n - 1) * STEP + CELL);
    expect(span.left).toBeCloseTo((VIEW_W - span.width) / 2, 10);
    expect(span.left + span.right).toBeCloseTo(VIEW_W, 10);
    for (let i = 1; i < n; i += 1) {
      expect(slotX(i, n, null) - slotX(i - 1, n, null)).toBeCloseTo(STEP, 10);
      expect(cellCenterX(i, n, null) - cellCenterX(i - 1, n, null)).toBeCloseTo(STEP, 10);
    }
    expect(rowOrigin(n, null)).toBeCloseTo(span.left, 10);
    expect(rowWidth(n, null)).toBeCloseTo(span.width, 10);
  });
});

describe('sortLayout · 分组拆分空隙（水平 GROUP_GAP）', () => {
  it('merge s1 (single group) has zero gap and plain spacing', () => {
    const s1 = mergeSteps[0];
    expect(s1.groups).toHaveLength(1);
    for (let i = 0; i < s1.values.length; i += 1) {
      expect(gapBefore(i, s1.groups)).toBe(0);
      expect(slotX(i, s1.values.length, s1.groups)).toBeCloseTo(
        rowOrigin(s1.values.length, s1.groups) + i * STEP,
        10,
      );
    }
    expect(layoutSpan(s1.values.length, s1.groups).gaps).toBe(0);
  });

  it('merge s2 (2 adjacent halves) opens exactly one 32px gap before index 3', () => {
    const s2 = mergeSteps[1];
    const n = s2.values.length;
    expect(s2.groups).toHaveLength(2);
    expect(gapBefore(0, s2.groups)).toBe(0);
    expect(gapBefore(2, s2.groups)).toBe(0);
    expect(gapBefore(3, s2.groups)).toBe(GROUP_GAP);
    expect(gapBefore(5, s2.groups)).toBe(GROUP_GAP);
    expect(slotX(3, n, s2.groups) - slotX(2, n, s2.groups)).toBeCloseTo(STEP + GROUP_GAP, 10);
    expect(slotX(2, n, s2.groups) - slotX(1, n, s2.groups)).toBeCloseTo(STEP, 10);
    expect(layoutSpan(n, s2.groups).gaps).toBe(1);
  });

  it('merge s3 (4 runs) opens three gaps at boundaries 2, 3 and 5', () => {
    const s3 = mergeSteps[2];
    const n = s3.values.length;
    expect(s3.groups).toHaveLength(4);
    expect(gapBefore(0, s3.groups)).toBe(0);
    expect(gapBefore(1, s3.groups)).toBe(0);
    expect(gapBefore(2, s3.groups)).toBe(GROUP_GAP);
    expect(gapBefore(3, s3.groups)).toBe(2 * GROUP_GAP);
    expect(gapBefore(4, s3.groups)).toBe(2 * GROUP_GAP);
    expect(gapBefore(5, s3.groups)).toBe(3 * GROUP_GAP);
    expect(slotX(5, n, s3.groups)).toBeCloseTo(rowOrigin(n, s3.groups) + 5 * STEP + 3 * GROUP_GAP, 10);
    expect(slotX(1, n, s3.groups) - slotX(0, n, s3.groups)).toBeCloseTo(STEP, 10);
    expect(slotX(2, n, s3.groups) - slotX(1, n, s3.groups)).toBeCloseTo(STEP + GROUP_GAP, 10);
    expect(slotX(3, n, s3.groups) - slotX(2, n, s3.groups)).toBeCloseTo(STEP + GROUP_GAP, 10);
    expect(slotX(4, n, s3.groups) - slotX(3, n, s3.groups)).toBeCloseTo(STEP, 10);
    expect(slotX(5, n, s3.groups) - slotX(4, n, s3.groups)).toBeCloseTo(STEP + GROUP_GAP, 10);
    expect(layoutSpan(n, s3.groups).gaps).toBe(3);
  });

  it('merge s4 / s12 (single group) close back to zero gap', () => {
    for (const scene of [mergeSteps[3], mergeSteps[11]]) {
      expect(scene.groups).toHaveLength(1);
      for (let i = 0; i < scene.values.length; i += 1) {
        expect(gapBefore(i, scene.groups)).toBe(0);
      }
      expect(layoutSpan(scene.values.length, scene.groups).gaps).toBe(0);
    }
  });

  it('quick sort s6 isolates the settled pivot with a gap on each side', () => {
    const s6 = quickSteps[5];
    const n = s6.values.length;
    expect(s6.groups?.map((g) => [g.start, g.end])).toEqual([
      [0, 1],
      [3, 4],
    ]);
    expect(gapCountBefore(1, s6.groups)).toBe(0);
    expect(gapCountBefore(2, s6.groups)).toBe(1);
    expect(gapCountBefore(3, s6.groups)).toBe(2);
    expect(gapCountBefore(4, s6.groups)).toBe(2);
    expect(slotX(2, n, s6.groups) - slotX(1, n, s6.groups)).toBeCloseTo(STEP + GROUP_GAP, 10);
    expect(slotX(3, n, s6.groups) - slotX(2, n, s6.groups)).toBeCloseTo(STEP + GROUP_GAP, 10);
  });

  it('ignores a single group or no groups when computing gaps', () => {
    const single = [{ start: 0, end: 5, tone: 'muted' as const }];
    expect(gapBefore(3, single)).toBe(0);
    expect(gapBefore(3, null)).toBe(0);
    expect(gapBefore(3, [])).toBe(0);
    expect(slotX(3, 6, single)).toBeCloseTo(rowOrigin(6, single) + 3 * STEP, 10);
  });

  it('keeps slots strictly increasing with minimum spacing >= STEP for every sorting step', () => {
    for (const { id, scene } of allSortingSteps) {
      const n = scene.values.length;
      for (let i = 1; i < n; i += 1) {
        const delta = slotX(i, n, scene.groups) - slotX(i - 1, n, scene.groups);
        expect(delta, `${id} slot ${i - 1}->${i}`).toBeGreaterThanOrEqual(STEP - 1e-9);
      }
      const span = layoutSpan(n, scene.groups);
      expect(span.width).toBeCloseTo(slotX(n - 1, n, scene.groups) - slotX(0, n, scene.groups) + CELL, 10);
    }
  });
});

describe('sortLayout · 固定行高不随焦点跳动（单行 / 双行）', () => {
  it('shows tmp[] only for the final merge steps s6..s11', () => {
    const tops = mergeSteps.map((scene) => rowTopFor(traySizeOf(scene)));
    expect(tops).toEqual([
      ROW_SINGLE_Y,
      ROW_SINGLE_Y,
      ROW_SINGLE_Y,
      ROW_SINGLE_Y,
      ROW_SINGLE_Y,
      ROW_A_Y,
      ROW_A_Y,
      ROW_A_Y,
      ROW_A_Y,
      ROW_A_Y,
      ROW_A_Y,
      ROW_SINGLE_Y,
    ]);
    expect(traySizeOf(mergeSteps[5])).toBe(6);
    expect(traySizeOf(mergeSteps[11])).toBe(0);
  });

  it('keeps every non-merge step on the single row at ROW_SINGLE_Y', () => {
    const withTray = new Set([
      'sorting-3-s6',
      'sorting-3-s7',
      'sorting-3-s8',
      'sorting-3-s9',
      'sorting-3-s10',
      'sorting-3-s11',
    ]);
    for (const { id, scene } of allSortingSteps) {
      expect(rowTopFor(traySizeOf(scene)), id).toBe(withTray.has(id) ? ROW_A_Y : ROW_SINGLE_Y);
    }
  });

  it('never lets compare / pivot / consumed / settled change the row position', () => {
    for (const { id, scene } of allSortingSteps) {
      const stripped: SortingSceneState = {
        ...scene,
        compare: null,
        swap: null,
        pivot: null,
        consumed: [],
        settled: [],
        ordered: [],
        pointers: [],
      };
      expect(rowTopFor(traySizeOf(scene)), id).toBe(rowTopFor(traySizeOf(stripped)));
      expect(rowTopFor(traySizeOf(scene)), id).toBe(rowTopFor(traySizeOf(scene)));
    }
  });

  it('centers tmp[] slots in the viewport with plain STEP spacing', () => {
    const traySize = 6;
    expect(trayRowWidth(traySize)).toBe((traySize - 1) * STEP + CELL);
    expect(trayOrigin(traySize)).toBeCloseTo((VIEW_W - trayRowWidth(traySize)) / 2, 10);
    expect(mergeTraySlotX(0, traySize)).toBeCloseTo(trayOrigin(traySize), 10);
    for (let i = 1; i < traySize; i += 1) {
      expect(mergeTraySlotX(i, traySize) - mergeTraySlotX(i - 1, traySize)).toBeCloseTo(STEP, 10);
    }
    expect(trayCellCenterX(0, traySize)).toBeCloseTo(mergeTraySlotX(0, traySize) + CELL / 2, 10);
  });

  it('points k at the freshly written tmp slot (or the first empty slot before any write)', () => {
    expect(mergePointerIndex(0, 6)).toBe(0);
    expect(mergePointerIndex(1, 6)).toBe(0);
    expect(mergePointerIndex(2, 6)).toBe(1);
    expect(mergePointerIndex(5, 6)).toBe(4);
    expect(mergePointerIndex(6, 6)).toBe(5);
    expect(mergePointerIndex(3, 0)).toBe(0);
  });

  it('floats the insertion key card exactly 96px above the hole top', () => {
    const rowTop = ROW_SINGLE_Y;
    const keyTop = keyCardTop(rowTop);
    expect(rowTop - (keyTop + CELL)).toBe(KEY_FLOAT_GAP);
    expect(KEY_FLOAT_GAP).toBe(96);
    expect(keyTop).toBeGreaterThanOrEqual(0);
  });
});

describe('sortLayout · L / mid / R 区间标尺', () => {
  it('merge s1: single labelled group with L/R at both ends', () => {
    const guide = rangeGuide(mergeSteps[0]);
    expect(guide).not.toBeNull();
    expect(guide).toMatchObject({ l: 0, r: 5, mid: null, showEnds: true, split: false });
    expect(guide?.segments).toEqual([{ start: 0, end: 5, label: 'A[0..5]', tone: 'muted' }]);
  });

  it('merge s2: adjacent halves split with mid = 2 and L/R at 0 and 5', () => {
    const s2 = mergeSteps[1];
    const guide = rangeGuide(s2);
    expect(guide).toMatchObject({
      l: 0,
      r: 5,
      mid: 2,
      showEnds: true,
      split: true,
      leftTone: 'info',
      rightTone: 'warn',
    });
    expect(guide?.segments).toEqual([]);
    const gx = splitGapCenterX(2, 6, s2.groups);
    expect(gx).toBeCloseTo((slotX(2, 6, s2.groups) + CELL + slotX(3, 6, s2.groups)) / 2, 10);
    // mid 落在切分缝隙正中
    expect(gx).toBeGreaterThan(slotX(2, 6, s2.groups) + CELL);
    expect(gx).toBeLessThan(slotX(3, 6, s2.groups));
  });

  it('merge s3: four runs each get their own thin bracket with the run label', () => {
    const s3 = mergeSteps[2];
    const guide = rangeGuide(s3);
    expect(guide).toMatchObject({ l: 0, r: 5, mid: null, showEnds: false, split: false });
    expect(guide?.segments.map((seg) => [seg.start, seg.end, seg.label])).toEqual([
      [0, 1, '[38,27]'],
      [2, 2, '[43]'],
      [3, 4, '[9,3]'],
      [5, 5, '[82]'],
    ]);
  });

  it('merge s4: merged range [0..2] carries the merge caption and L/R', () => {
    const guide = rangeGuide(mergeSteps[3]);
    expect(guide).toMatchObject({ l: 0, r: 2, mid: null, showEnds: true, split: false });
    expect(guide?.segments).toEqual([{ start: 0, end: 2, label: 'merge', tone: 'accent' }]);
  });

  it('merge s6..s11: no range, yet the two adjacent groups still split at mid = 2', () => {
    for (const scene of mergeSteps.slice(5, 11)) {
      const guide = rangeGuide(scene);
      expect(guide).toMatchObject({ l: 0, r: 5, mid: 2, showEnds: true, split: true });
    }
  });

  it('merge s12: final merged group with L/R', () => {
    const guide = rangeGuide(mergeSteps[11]);
    expect(guide).toMatchObject({ l: 0, r: 5, mid: null, showEnds: true, split: false });
    expect(guide?.segments).toEqual([{ start: 0, end: 5, label: 'merged', tone: 'ok' }]);
  });

  it('quick s6: non-adjacent < 3 / > 3 groups draw two separate segment brackets (no mid)', () => {
    const guide = rangeGuide(quickSteps[5]);
    expect(guide).toMatchObject({ mid: null, split: false, showEnds: false });
    expect(guide?.segments.map((seg) => [seg.start, seg.end, seg.label])).toEqual([
      [0, 1, '< 3'],
      [3, 4, '> 3'],
    ]);
  });

  it('bubble / quick range-only steps draw one [l..r] bracket with L and R', () => {
    expect(rangeGuide(bubbleSteps[0])).toMatchObject({ l: 0, r: 3, showEnds: true, segments: [] });
    expect(rangeGuide(bubbleSteps[3])).toMatchObject({ l: 0, r: 2, showEnds: true, segments: [] });
    expect(rangeGuide(quickSteps[7])).toMatchObject({ l: 3, r: 4, showEnds: true, segments: [] });
    expect(rangeGuide({ range: null, groups: [] })).toBeNull();
  });

  it('every sorting step yields a guide whose brackets sit below the index labels', () => {
    for (const { id, scene } of allSortingSteps) {
      const guide = rangeGuide(scene);
      if (!guide) continue;
      const n = scene.values.length;
      const rowTop = rowTopFor(traySizeOf(scene));
      const y = rowTop + CELL + BRACKET_OFFSET;
      expect(y - BRACKET_TICK, id).toBeGreaterThan(rowTop + CELL + INDEX_LABEL_DY);
      expect(y + BRACKET_LABEL_DY, id).toBeLessThan(VIEW_H);
      const box = bracketBox(guide.l, guide.r, n, scene.groups, rowTop);
      expect(box.x1, id).toBeCloseTo(slotX(guide.l, n, scene.groups), 10);
      expect(box.x2, id).toBeCloseTo(slotX(guide.r, n, scene.groups) + CELL, 10);
      expect(box.x2, id).toBeGreaterThan(box.x1);
      const d = bracketPath(box.x1, box.x2, y);
      expect(d.startsWith('M '), id).toBe(true);
      expect(d, id).not.toMatch(/NaN|Infinity/);
    }
  });
});

describe('sortLayout · 比较徽标（真实比较关系）', () => {
  const texts = (steps: SortingSceneState[]): Array<string | null> =>
    steps.map((scene) => compareBridge(scene)?.text ?? null);

  it('matches each bridge label to the values on the visible cards after swaps', () => {
    expect(texts(bubbleSteps)).toEqual([
      null,
      '2 < 4',
      '4 < 5',
      '1 < 5',
      '2 < 4',
      '1 < 4',
      '1 < 2',
    ]);
    expect(texts(quickSteps)).toEqual([
      null,
      '4 > 3',
      '2 < 3',
      '5 > 3',
      '1 < 3',
      null,
      '1 < 2',
      '4 < 5',
    ]);
  });

  it('reads the insertion key out of the floating card instead of the placeholder value', () => {
    expect(texts(insertionSteps)).toEqual([null, '3 > 1', null, '3 < 4', '4 > 2', '3 > 2', null]);
  });

  it('anchors ordinary bridges to post-swap visible card positions', () => {
    const s3 = quickSteps[2];
    const s5 = quickSteps[4];
    expect(compareBridge(s3)).toMatchObject({
      leftIndex: 0,
      rightIndex: 4,
      leftValue: 2,
      rightValue: 3,
      text: '2 < 3',
    });
    expect(compareBridge(s5)).toMatchObject({
      leftIndex: 1,
      rightIndex: 4,
      leftValue: 1,
      rightValue: 3,
      text: '1 < 3',
    });
    for (const { id, scene } of allSortingSteps) {
      const bridge = compareBridge(scene);
      if (!bridge || bridge.kind !== 'array') continue;
      expect(scene.values[bridge.leftIndex], `${id} left anchor`).toBe(bridge.leftValue);
      expect(scene.values[bridge.rightIndex], `${id} right anchor`).toBe(bridge.rightValue);
    }
  });

  it('shows merge two-pointer comparisons against the current heads', () => {
    expect(texts(mergeSteps)).toEqual([
      null,
      null,
      null,
      null,
      null,
      '27 > 3',
      '27 > 9',
      '27 < 82',
      '38 < 82',
      null,
      null,
      null,
    ]);
  });

  it('derives relation and symbol from the real values (<, =, >)', () => {
    const bridge = compareBridge(bubbleSteps[1]);
    expect(bridge).toMatchObject({
      leftIndex: 0,
      rightIndex: 1,
      leftValue: 2,
      rightValue: 4,
      relation: 'lt',
      symbol: '<',
      text: '2 < 4',
    });
    expect(compareBridge({ values: [3, 3, 1], compare: [0, 1], swap: null, holeIndex: null, keyValue: null })).toMatchObject({
      relation: 'eq',
      symbol: '=',
      text: '3 = 3',
    });
    expect(compareBridge({ values: [1, 5], compare: [0, 1], swap: null, holeIndex: null, keyValue: null })).toMatchObject({
      relation: 'lt',
      text: '1 < 5',
    });
    expect(COMPARE_SYMBOL).toEqual({ lt: '<', eq: '=', gt: '>' });
  });

  it('returns null for missing / identical / out-of-range comparisons and keyless holes', () => {
    const base = { values: [1, 2, 3], swap: null, holeIndex: null, keyValue: null };
    expect(compareBridge({ ...base, compare: null })).toBeNull();
    expect(compareBridge({ ...base, compare: [1, 1] })).toBeNull();
    expect(compareBridge({ ...base, compare: [0, 9] })).toBeNull();
    expect(compareBridge({ ...base, compare: [0, 1], holeIndex: 0, keyValue: null })).toBeNull();
    expect(comparedValue({ ...base, holeIndex: 1, keyValue: 7 }, 1)).toBe(7);
    expect(comparedValue({ ...base, holeIndex: 1, keyValue: 7 }, 2)).toBe(3);
  });

  it('produces a bridge for every sorting step that declares compare', () => {
    for (const { id, scene } of allSortingSteps) {
      if (!scene.compare) continue;
      const bridge = compareBridge(scene);
      expect(bridge, id).not.toBeNull();
      expect(bridge?.text, id).toMatch(/^-?\d+ [<>=] -?\d+$/);
      expect(bridge?.leftIndex, id).toBeLessThan(bridge?.rightIndex as number);
    }
  });

  it('anchors the bridge above the two compared cells, clear of pointer chips', () => {
    const s2 = bubbleSteps[1];
    const geo = bridgeGeometry(0, 1, 4, null, ROW_SINGLE_Y);
    expect(geo.x1).toBeCloseTo(slotX(0, 4, null) - BRIDGE_PAD_X, 10);
    expect(geo.x2).toBeCloseTo(slotX(1, 4, null) + CELL + BRIDGE_PAD_X, 10);
    expect(geo.yTop).toBe(ROW_SINGLE_Y - BRIDGE_LIFT);
    expect(geo.badgeX).toBeCloseTo((geo.x1 + geo.x2) / 2, 10);
    expect(geo.badgeY).toBe(geo.yTop);
    // 横梁高于指针胶囊（胶囊中心在 rowTop - POINTER_CHIP_Y），不遮挡
    expect(geo.yTop).toBeLessThan(ROW_SINGLE_Y - POINTER_CHIP_Y);
    const d = bridgePath(geo, ROW_SINGLE_Y);
    expect(d.startsWith('M ')).toBe(true);
    expect(d).not.toMatch(/NaN|Infinity/);
    expect(badgeWidth(compareBridge(s2)?.text ?? '')).toBeGreaterThanOrEqual(44);
    // 拱桥竖脚落在两格外侧，不穿过格顶中心的指针
    expect(geo.x1).toBeLessThan(slotX(0, 4, null));
    expect(geo.x2).toBeGreaterThan(slotX(1, 4, null) + CELL);
  });
});

describe('sortLayout · 卡片状态优先级与 2D 飞行偏移', () => {
  it('assigns tones by priority: hole > consumed > swap > compare > pivot > settled > ordered > idle', () => {
    expect(cardToneAt(0, insertionSteps[1])).toBe('hole');
    expect(cardToneAt(3, mergeSteps[6])).toBe('consumed');
    expect(cardToneAt(2, bubbleSteps[3])).toBe('swap');
    expect(cardToneAt(3, bubbleSteps[3])).toBe('swap');
    expect(cardToneAt(3, bubbleSteps[4])).toBe('settled');
    expect(cardToneAt(2, quickSteps[5])).toBe('swap');
    expect(cardToneAt(4, quickSteps[7])).toBe('compare');
    expect(cardToneAt(1, mergeSteps[6])).toBe('ordered');
    expect(cardToneAt(1, bubbleSteps[0])).toBe('idle');
    expect(cardToneAt(2, quickSteps[0])).toBe('idle');
  });

  it('arcs right-moving cards up (-38px) and left-moving cards down (+28px)', () => {
    expect(SWAP_UP).toBe(38);
    expect(SWAP_DOWN).toBe(28);
    expect(flightOffset('swap-right', 1)).toBe(-SWAP_UP);
    expect(flightOffset('swap-left', 1)).toBe(SWAP_DOWN);
    expect(flightOffset('swap-right', 0.5)).toBe(-SWAP_UP / 2);
    expect(flightOffset('swap-left', 0)).toBe(0);
    expect(flightOffset(null, 1)).toBe(0);
    expect(CARD_LIFT).toBe(6);
  });

  it('routes the pick arc from a source-card side into the tmp top edge', () => {
    for (const scene of mergeSteps.slice(6, 11)) {
      const tray = scene.mergeTray ?? [];
      const pickFrom = scene.pickFrom as number;
      const x1 = cellCenterX(pickFrom, scene.values.length, scene.groups);
      const x2 = trayCellCenterX(tray.length - 1, 6);
      const arc = pickArcGeometry(x1, ROW_A_Y + CELL, x2, ROW_TMP_Y);
      expect(Math.abs(arc.start.x - x1)).toBe(CELL / 2 - 10);
      expect(arc.start.y).toBe(ROW_A_Y + CELL);
      expect(Math.abs(arc.escape.x - x1)).toBe(CELL / 2 + 4);
      expect(arc.escape.y).toBeGreaterThan(ROW_A_Y + CELL + INDEX_LABEL_DY + 4);
      expect(arc.end).toEqual({ x: x2, y: ROW_TMP_Y });
      expect(arc.samples).toHaveLength(29);
      expect(arc.path).not.toMatch(/NaN|Infinity/);
    }
    expect(TRAY_POINTER_Y).toBeGreaterThan(INDEX_LABEL_DY);
  });
});

describe('sortLayout · 全部 34 个排序步骤落在 920×520 安全边界内', () => {
  it('covers exactly 34 sorting steps', () => {
    expect(allSortingSteps).toHaveLength(34);
    expect(bubbleSteps).toHaveLength(7);
    expect(insertionSteps).toHaveLength(7);
    expect(mergeSteps).toHaveLength(12);
    expect(quickSteps).toHaveLength(8);
  });

  it('reserves clear vertical lanes for tray pointers and range guides', () => {
    const trayEdge = belowPointerEdgeY(ROW_TMP_Y + CELL);
    const trayIndexBottom = ROW_TMP_Y + CELL + INDEX_LABEL_DY + 5;
    expect(trayEdge + 1 - trayIndexBottom).toBeGreaterThanOrEqual(4);
    expect(trayEdge + TRAY_POINTER_Y + 11).toBeLessThanOrEqual(VIEW_H);
    for (const scene of mergeSteps.slice(5, 11)) {
      expect(rangeGuideLayout(scene, ROW_A_Y)).toMatchObject({ aboveArray: true });
      expect(rangeGuideLayout(scene, ROW_A_Y).labelY).toBeLessThan(ROW_A_Y);
    }
    for (const scene of [insertionSteps[1], insertionSteps[4], insertionSteps[5]]) {
      const layout = rangeGuideLayout(scene, ROW_SINGLE_Y);
      const pointerBottom = belowPointerEdgeY(ROW_SINGLE_Y + CELL) + TRAY_POINTER_Y + 11;
      expect(layout.bracketY - BRACKET_TICK).toBeGreaterThan(pointerBottom);
      expect(layout.labelY + 8).toBeLessThan(VIEW_H);
    }
  });

  it('keeps independent graphic bounding boxes disjoint in both languages', () => {
    for (const { id, scene } of allSortingSteps) {
      for (const lang of ['zh', 'en'] as const) {
        const boxes = sortGraphicBoxes(scene, lang);
        for (let left = 0; left < boxes.length; left += 1) {
          for (let right = left + 1; right < boxes.length; right += 1) {
            expect(
              boxesOverlap(boxes[left], boxes[right]),
              `${id}/${lang}: ${boxes[left].id} overlaps ${boxes[right].id}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('keeps every pick-arc sample clear of text and pointer capsules', () => {
    for (const { id, scene } of allSortingSteps) {
      if (scene.pickFrom == null || !scene.mergeTray?.length) continue;
      const traySize = traySizeOf(scene);
      const arc = pickArcGeometry(
        cellCenterX(scene.pickFrom, scene.values.length, scene.groups),
        ROW_A_Y + CELL,
        trayCellCenterX(scene.mergeTray.length - 1, traySize),
        ROW_TMP_Y,
      );
      const pointerBoxes = sortGraphicBoxes(scene).filter((item) => item.kind === 'pointer-chip');
      for (const lang of ['zh', 'en'] as const) {
        const obstacles = [...sortTextBoxes(scene, lang), ...pointerBoxes];
        for (const [sampleIndex, point] of arc.samples.entries()) {
          for (const obstacle of obstacles) {
            expect(
              pointHitsBox(point, obstacle, 2),
              `${id}/${lang} arc sample ${sampleIndex} hits ${obstacle.id}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('routes insertion key comparisons to the floating card side and moves its pointer below', () => {
    for (const stepIndex of [1, 4, 5]) {
      const scene = insertionSteps[stepIndex];
      const id = `sorting-2-s${stepIndex + 1}`;
      const bridge = compareBridge(scene);
      expect(bridge?.kind, id).toBe('key');
      const keyIndex = scene.holeIndex as number;
      const pointer = scene.pointers?.find((item) => item.index === keyIndex);
      expect(pointer).toBeDefined();
      expect(pointerPlacement(scene, pointer as NonNullable<typeof pointer>)).toEqual({
        side: 'below',
        edgeY: belowPointerEdgeY(ROW_SINGLE_Y + CELL),
      });
      const geometry = keyBridgeGeometry(bridge as NonNullable<typeof bridge>, scene.values.length, scene.groups, ROW_SINGLE_Y);
      expect(geometry).not.toBeNull();
      if (!geometry) continue;
      const samples = sampleCubicBezier(
        { x: geometry.startX, y: geometry.startY },
        { x: geometry.control1X, y: geometry.control1Y },
        { x: geometry.control2X, y: geometry.control2Y },
        { x: geometry.endX, y: geometry.endY },
      );
      const tetherX = cellCenterX(keyIndex, scene.values.length, scene.groups);
      expect(samples.every((point) => Math.abs(point.x - tetherX) > 1), id).toBe(true);
    }
  });

  it('keeps every card, label, pointer, bridge and bracket inside the viewBox', () => {
    for (const { id, scene } of allSortingSteps) {
      const extent = boardExtent(scene);
      expect(extent.minX, `${id} minX`).toBeGreaterThanOrEqual(0);
      expect(extent.minY, `${id} minY`).toBeGreaterThanOrEqual(0);
      expect(extent.maxX, `${id} maxX`).toBeLessThanOrEqual(VIEW_W);
      expect(extent.maxY, `${id} maxY`).toBeLessThanOrEqual(VIEW_H);
    }
  });

  it('keeps every a[] and tmp[] cell square, horizontal and fully visible', () => {
    for (const { id, scene } of allSortingSteps) {
      const n = scene.values.length;
      const traySize = traySizeOf(scene);
      const rowTop = rowTopFor(traySize);
      expect(rowTop + CELL, id).toBeLessThan(VIEW_H);
      for (let i = 0; i < n; i += 1) {
        const x = slotX(i, n, scene.groups);
        expect(x, `${id} a[${i}] left`).toBeGreaterThanOrEqual(0);
        expect(x + CELL, `${id} a[${i}] right`).toBeLessThanOrEqual(VIEW_W);
      }
      for (let slot = 0; slot < traySize; slot += 1) {
        const x = mergeTraySlotX(slot, traySize);
        expect(x, `${id} tmp[${slot}] left`).toBeGreaterThanOrEqual(0);
        expect(x + CELL, `${id} tmp[${slot}] right`).toBeLessThanOrEqual(VIEW_W);
        expect(ROW_TMP_Y, id).toBeGreaterThan(rowTop + CELL + BRACKET_OFFSET);
        expect(ROW_TMP_Y + CELL + INDEX_LABEL_DY, id).toBeLessThan(VIEW_H);
      }
    }
  });
});
