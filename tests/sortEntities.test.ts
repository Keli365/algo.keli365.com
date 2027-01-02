import { describe, expect, it } from 'vitest';
import { SortEntityTracker } from '../src/engine/sortEntities';
import type { SortingSceneState } from '../src/types/scene';

function scene(values: number[], extra: Partial<SortingSceneState> = {}): SortingSceneState {
  return {
    mode: 'sorting',
    values,
    pointers: [],
    compare: null,
    swap: null,
    settled: [],
    ...extra,
  } as SortingSceneState;
}

describe('SortEntityTracker', () => {
  it('assigns fresh ids on first sight and keeps them when nothing moves', () => {
    const tracker = new SortEntityTracker();
    const first = tracker.track(scene([4, 2, 5, 1]));
    expect(new Set(first.ids).size).toBe(4);
    expect(first.moves).toHaveLength(0);
    const second = tracker.track(scene([4, 2, 5, 1]));
    expect(second.ids).toEqual(first.ids);
    expect(second.moves).toHaveLength(0);
  });

  it('tracks a swap as two entities physically trading places', () => {
    const tracker = new SortEntityTracker();
    const before = tracker.track(scene([4, 2, 5, 1]));
    const after = tracker.track(scene([2, 4, 5, 1], { swap: [0, 1] }));
    expect(after.ids[0]).toBe(before.ids[1]);
    expect(after.ids[1]).toBe(before.ids[0]);
    expect(after.ids.slice(2)).toEqual(before.ids.slice(2));
    expect(after.moves).toHaveLength(2);
    // [向右飞行(抬起), 向左飞行(后滑)]
    expect(after.swapped).toEqual([before.ids[0], before.ids[1]]);
  });

  it('tracks distant swaps (quick sort pivot landing)', () => {
    const tracker = new SortEntityTracker();
    const before = tracker.track(scene([2, 1, 5, 4, 3]));
    const after = tracker.track(scene([2, 1, 3, 4, 5], { swap: [2, 4], settled: [2] }));
    expect(after.ids[2]).toBe(before.ids[4]);
    expect(after.ids[4]).toBe(before.ids[2]);
    expect(after.swapped).toEqual([before.ids[2], before.ids[4]]);
  });

  it('follows insertion-sort shifts and lets the floating key land in the hole with the same id', () => {
    const tracker = new SortEntityTracker();
    const s1 = tracker.track(scene([3, 1, 4, 2]));
    const s2 = tracker.track(scene([3, 3, 4, 2], { keyValue: 1, keyFrom: 1, holeIndex: 0, compare: [0, 1] }));
    // 3 从下标 0 右移到下标 1
    expect(s2.ids[1]).toBe(s1.ids[0]);
    expect(s2.moves).toContainEqual({ id: s1.ids[0], from: 0, to: 1 });
    // 刚拿起的 key 沿用原柱子（下标 1 的 1）的 id → 平滑升起
    expect(s2.keyId).toBe(s1.ids[1]);
    const s3 = tracker.track(scene([1, 3, 4, 2]));
    // key 写回空位：沿用同一个 id，并报告落地实体（用于触发落地压扁微反馈）
    expect(s3.ids[0]).toBe(s2.keyId);
    expect(s3.keyId).toBeNull();
    expect(s3.keyLanded).toBe(s2.keyId);
    expect(s2.keyLanded).toBeNull();
  });

  it('keeps the same key id while the hole moves left, then drops it in', () => {
    const tracker = new SortEntityTracker();
    tracker.track(scene([1, 3, 4, 2]));
    const s4 = tracker.track(scene([1, 3, 4, 4], { keyValue: 2, keyFrom: 3, holeIndex: 2, compare: [2, 3] }));
    const s5 = tracker.track(scene([1, 3, 3, 4], { keyValue: 2, keyFrom: 3, holeIndex: 1, compare: [1, 2] }));
    expect(s5.keyId).toBe(s4.keyId);
    const s6 = tracker.track(scene([1, 2, 3, 4]));
    expect(s6.ids[1]).toBe(s4.keyId);
    expect(s6.moves).toHaveLength(0);
  });

  it('matches merge-sort runs by nearest value (handles duplicates)', () => {
    const tracker = new SortEntityTracker();
    const before = tracker.track(scene([38, 27, 43, 9, 3, 82]));
    const after = tracker.track(scene([27, 38, 43, 9, 3, 82]));
    expect(after.ids[0]).toBe(before.ids[1]);
    expect(after.ids[1]).toBe(before.ids[0]);
    expect(after.ids.slice(2)).toEqual(before.ids.slice(2));
    expect(after.swapped).toBeNull();

    const dupBefore = tracker.track(scene([1, 3, 3, 4]));
    const dupAfter = tracker.track(scene([1, 3, 4, 3]));
    // 4 右移，第二颗 3 从下标 2 来到下标 3
    expect(dupAfter.ids[2]).toBe(dupBefore.ids[3]);
    expect(dupAfter.ids[3]).toBe(dupBefore.ids[2]);
    expect(dupAfter.ids[0]).toBe(dupBefore.ids[0]);
    expect(dupAfter.ids[1]).toBe(dupBefore.ids[1]);
  });

  it('resets memory on reset() and on length change', () => {
    const tracker = new SortEntityTracker();
    tracker.track(scene([1, 2]));
    const longer = tracker.track(scene([1, 2, 3]));
    expect(new Set(longer.ids).size).toBe(3);
    expect(longer.moves).toHaveLength(0);
    tracker.reset();
    // reset 后失去记忆：即便数组相对上一步发生了位移也不会报告移动
    const again = tracker.track(scene([2, 1]));
    expect(new Set(again.ids).size).toBe(2);
    expect(again.moves).toHaveLength(0);
  });

  it('reports the hole placeholder id separately from real bars', () => {
    const tracker = new SortEntityTracker();
    tracker.track(scene([3, 1, 4, 2]));
    const step = tracker.track(scene([3, 3, 4, 2], { keyValue: 1, keyFrom: 1, holeIndex: 0 }));
    expect(step.holeId).toBe(step.ids[0]);
    expect(step.moves.find((m) => m.id === step.holeId)).toBeUndefined();
  });

  it('is idempotent for the same state reference (StrictMode double-invoked useMemo)', () => {
    const tracker = new SortEntityTracker();
    const initial = scene([4, 2, 5, 1]);
    // StrictMode 会用同一个引用连续计算两次
    expect(tracker.track(initial)).toBe(tracker.track(initial));

    const before = tracker.track(initial);
    const swapped = scene([2, 4, 5, 1], { swap: [0, 1] });
    const first = tracker.track(swapped);
    const second = tracker.track(swapped);
    // 第二次调用不能把 moves / swapped 吞成空
    expect(second).toBe(first);
    expect(second.moves).toHaveLength(2);
    expect(second.swapped).toEqual([before.ids[0], before.ids[1]]);
    expect(second.ids).toEqual([before.ids[1], before.ids[0], before.ids[2], before.ids[3]]);

    // 换新对象引用时正常推进：第三次交换应相对“已交换”状态再报告一次移动
    const back = scene([4, 2, 5, 1], { swap: [0, 1] });
    const third = tracker.track(back);
    expect(third).not.toBe(second);
    expect(third.moves).toHaveLength(2);
    expect(third.swapped).toEqual([second.ids[0], second.ids[1]]);
    expect(third.ids).toEqual(before.ids);
  });

  it('forgets the cached result on reset()', () => {
    const tracker = new SortEntityTracker();
    const state = scene([4, 2, 5, 1]);
    const first = tracker.track(state);
    tracker.reset();
    const again = tracker.track(state);
    // 不是缓存对象：reset 后同一引用也会重新计算（计数器归零 → 重新编号）
    expect(again).not.toBe(first);
    expect(again.moves).toHaveLength(0);
    // 重新计算后再次调用仍然幂等
    expect(tracker.track(state)).toBe(again);
  });
});
