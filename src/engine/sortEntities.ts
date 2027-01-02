/**
 * 排序舞台的稳定实体追踪（纯逻辑，无 DOM）。
 *
 * 绝不用 `key={index}` 糊弄交换：每根柱子拥有跨步骤稳定的 entityId，
 * 在无歧义时追踪同一个值跨越下标移动，因此 React 会把同一实体从旧位置
 * 弹簧滑到新位置，而不是原地改高度。
 *
 * 匹配策略（贪心且无歧义时才追踪）：
 *   1. 同下标同值 → 直接沿用；
 *   2. 否则在旧状态里按距离由近到远寻找未被占用且值相同的实体；
 *   3. 都找不到 → 视为新实体（例如插入排序空位处的占位值）。
 * 插入排序的“手中 key”也拥有稳定 id：写入空位后沿用同一个 id，
 * 于是悬浮的 key 方块会平滑落入空位。
 */

import type { SortingSceneState } from '../types/scene';

export interface EntityMove {
  id: string;
  from: number;
  to: number;
}

export interface TrackedStep {
  /** 与 state.values 等长：当前每个下标对应的实体 id。 */
  ids: string[];
  /** 相对上一状态发生位置变化的实体。 */
  moves: EntityMove[];
  /** 发生 swap 的两个实体：[向右飞行(抬起), 向左飞行(后滑)]；无法判定时为 null。 */
  swapped: [string, string] | null;
  /** 当前悬浮 key 方块的稳定 id（无 key 时为 null）。 */
  keyId: string | null;
  /** 空位下标处的“占位值”实体 id（它不代表真实柱子，渲染为幽灵）。 */
  holeId: string | null;
  /** 本步刚刚落入空位的 key 实体 id（用于触发落地压扁微反馈；无落位时为 null）。 */
  keyLanded: string | null;
}

interface PendingKey {
  id: string;
  value: number;
  hole: number;
}

export class SortEntityTracker {
  private counter = 0;

  private prevIds: string[] | null = null;

  private prevValues: number[] | null = null;

  private pendingKey: PendingKey | null = null;

  /** 最近一次 track 的 state 引用及其结果：同一引用重复调用直接返回缓存（render 期幂等）。 */
  private lastState: SortingSceneState | null = null;

  private lastResult: TrackedStep | null = null;

  /** 切换课程 / 重置时清空记忆，所有实体重新编号。 */
  reset(): void {
    this.counter = 0;
    this.prevIds = null;
    this.prevValues = null;
    this.pendingKey = null;
    this.lastState = null;
    this.lastResult = null;
  }

  private alloc(prefix = 'e'): string {
    this.counter += 1;
    return `${prefix}${this.counter}`;
  }

  /**
   * 追踪一步状态。对**同一个 state 引用**连续调用完全幂等：React StrictMode 会在开发模式下
   * 把同一个 `useMemo` 计算两次，若每次都推进内部状态，第二次就会把 moves / swapped 吞成空。
   */
  track(state: SortingSceneState): TrackedStep {
    if (state === this.lastState && this.lastResult !== null) return this.lastResult;
    const values = state.values;
    const n = values.length;
    const prevIds = this.prevIds;
    const prevValues = this.prevValues;
    const hole = state.holeIndex ?? null;
    let ids: string[];
    let keyLanded: string | null = null;

    if (!prevIds || !prevValues || prevIds.length !== n || prevValues.length !== n) {
      ids = values.map(() => this.alloc());
    } else {
      const used: boolean[] = new Array(n).fill(false);
      ids = new Array(n).fill('');
      // 先处理非空位（真实柱子），最后处理空位处的占位值。
      const order: number[] = [];
      for (let i = 0; i < n; i += 1) if (i !== hole) order.push(i);
      if (hole !== null && hole >= 0 && hole < n) order.push(hole);

      for (const i of order) {
        const value = values[i];
        if (!used[i] && prevValues[i] === value) {
          ids[i] = prevIds[i];
          used[i] = true;
          continue;
        }
        let found = -1;
        for (let dist = 1; dist < n && found < 0; dist += 1) {
          const left = i - dist;
          const right = i + dist;
          if (left >= 0 && !used[left] && prevValues[left] === value) found = left;
          else if (right < n && !used[right] && prevValues[right] === value) found = right;
        }
        if (found >= 0) {
          ids[i] = prevIds[found];
          used[found] = true;
        } else {
          ids[i] = this.alloc();
        }
      }

      // key 写回空位：沿用悬浮方块的 id，让它从空中平滑落入。
      const key = this.pendingKey;
      if (
        key &&
        (hole === null || hole !== key.hole) &&
        key.hole >= 0 &&
        key.hole < n &&
        values[key.hole] === key.value
      ) {
        ids[key.hole] = key.id;
        keyLanded = key.id;
      }
    }

    // 计算移动与交换对。
    const moves: EntityMove[] = [];
    let swapped: [string, string] | null = null;
    if (prevIds && prevIds.length === n) {
      const indexOf = (id: string): number => prevIds.indexOf(id);
      for (let to = 0; to < n; to += 1) {
        const id = ids[to];
        const from = indexOf(id);
        if (from >= 0 && from !== to && to !== hole) moves.push({ id, from, to });
      }
      const pair = state.swap ?? null;
      if (pair && pair[0] !== pair[1]) {
        const [a, b] = pair[0] < pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
        const rightMover = ids[b];
        const leftMover = ids[a];
        const rightOk = moves.some((m) => m.id === rightMover && m.from === a && m.to === b);
        const leftOk = moves.some((m) => m.id === leftMover && m.from === b && m.to === a);
        if (rightOk && leftOk) swapped = [rightMover, leftMover];
      }
    }

    // 当前步骤的 key 方块 id：
    //   a) 同一个 key 继续悬浮（空位左移）→ 沿用；
    //   b) 刚被“拿起”的柱子（keyFrom 处同值且未被别处占用）→ 沿用该柱子的 id，
    //      让它从队列里平滑升起变成悬浮方块；
    //   c) 否则新建。
    let keyId: string | null = null;
    const keyValue = state.keyValue ?? null;
    if (keyValue !== null && keyValue !== undefined && hole !== null) {
      if (this.pendingKey && this.pendingKey.value === keyValue) {
        keyId = this.pendingKey.id;
      } else {
        const from = state.keyFrom ?? -1;
        const picked =
          prevIds && prevValues && from >= 0 && from < n && prevValues[from] === keyValue
            ? prevIds[from]
            : null;
        keyId = picked && !ids.includes(picked) ? picked : this.alloc('k');
      }
      this.pendingKey = { id: keyId, value: keyValue, hole };
    } else {
      this.pendingKey = null;
    }

    const holeId = hole !== null && hole >= 0 && hole < n ? ids[hole] : null;
    this.prevIds = ids;
    this.prevValues = [...values];
    this.lastState = state;
    this.lastResult = { ids, moves, swapped, keyId, holeId, keyLanded };
    return this.lastResult;
  }
}
