import { L } from '../../data/helpers';
import { arm, Director } from './timeline';
import type { SortId } from './programs';
import type { LabId, LabScript } from './lab';
import { growth, lookup, binary, pairs } from './complexity';
import { address, shift, resize, linked } from './memory';
import { stack, brackets } from './stacks';
import { queue } from './queues';

function bubble() {
  const pair = L('相邻两个数比一比，左边大就交换。', 'Compare neighbors and swap if the left number is larger.');
  const d = new Director('sorting-1', pair);
  const { s, n } = d;
  for (let i = 0; i < n - 1; i++) {
    s.label = L(`第 ${i + 1} 轮`, `Pass ${i + 1}`);
    s.vars = { i };
    s.focus = [];
    s.caption = i ? L('右边已经排好的数，下一轮就不用再比了。', 'Skip the sorted numbers on the right this time.') : pair;
    d.emit('range', 'pass', L(`检查 a[0..${n - 1 - i}]`, `Scan a[0..${n - 1 - i}]`), 'cyan');
    s.vars.swapped = false;
    d.emit('advance', 'flag', L('本轮还没有交换', 'No swaps yet this pass'));
    for (let j = 0; j < n - 1 - i; j++) {
      s.vars.j = j;
      delete s.vars.tmp;
      const left = s.a[j]!, right = s.a[j + 1]!;
      const swap = left > right;
      s.caption = pair;
      d.move([j, j + 1], 'scan', L(`比较 ${left} 和 ${right}`, `Compare ${left} and ${right}`));
      d.grip([j, j + 1], 'compare');
      s.comparisons++;
      d.emit('compare', 'compare', swap
        ? L(`${left} > ${right}，需要交换`, `${left} > ${right} · swap`)
        : L(`${left} ≤ ${right}，保持不动`, `${left} ≤ ${right} · keep this order`), swap ? 'pink' : 'green');
      if (swap) {
        s.caption = L('先把左边的数存进 tmp，右边的数就能安全地写到左边。', 'Save the left number in tmp before overwriting it with its neighbor.');
        d.swap(j, j + 1);
      } else d.release('compare');
    }
    delete s.vars.j;
    delete s.vars.tmp;
    s.focus = [];
    if (!s.vars.swapped) {
      s.sorted = s.a.map((_, k) => k);
      s.caption = L('一整轮都没有交换，说明整个数组已经有序。', 'A full pass without a swap means the entire array is sorted.');
      d.emit('mark', 'stop', L('swapped = false，提前结束', 'swapped = false · stop early'), 'green');
      break;
    }
    s.sorted.push(n - 1 - i);
    if (i === n - 2) s.sorted.push(0);
    s.caption = L('本轮最大的数已经到了最右边。', 'The largest remaining number has reached the right end.');
    d.emit('mark', 'stop', L(`${s.a[n - 1 - i]} 已归位`, `${s.a[n - 1 - i]} is in its final position`), 'green');
  }
  return d.finish();
}

function insertion() {
  const take = L('先取出 key，空出来的位置就能用来挪数。', 'Lift out key to leave a space for shifting numbers.');
  const d = new Director('sorting-2', take);
  const { s, n } = d;
  for (let i = 1; i < n; i++) {
    const key = s.a[i]!;
    s.label = L(`第 ${i} 轮`, `Pass ${i}`);
    s.vars = { i };
    s.ordered = i;
    s.caption = take;
    d.move([i], 'pass', L(`取出 a[${i}] = ${key}`, `Pick up a[${i}] = ${key}`));
    d.grip([i], 'key');
    s.vars.key = key;
    d.pick(i, 'key', 'high');
    s.dock = { x: i, value: key };
    let j = i - 1;
    s.vars.j = j;
    d.release('start');
    s.caption = L('左边的数比 key 大，就把它向右挪一格。', 'Shift each number larger than key one place to the right.');
    while (j >= 0) {
      const value = s.a[j]!;
      d.move([j], 'compare', L(`比较 ${value} 和 key`, `Compare ${value} with key`));
      s.comparisons++;
      d.emit('compare', 'compare', value > key
        ? L(`${value} > ${key}，向右移一格`, `${value} > ${key} · shift right`)
        : L(`${value} ≤ ${key}，停止移动`, `${value} ≤ ${key} · stop shifting`), value > key ? 'pink' : 'green');
      if (value <= key) break;
      d.grip([j], 'shift');
      d.pick(j, 'shift');
      d.land(j + 1, 'shift');
      s.focus = [j + 1];
      s.vars.j = --j;
      s.status = L(`空位移到 a[${j + 1}]`, `The gap is now at a[${j + 1}]`);
      d.release('back');
    }
    if (j < 0) d.emit('compare', 'compare', L('j < 0，已到数组左端', 'j < 0 · reached the left edge'), 'green');
    s.caption = L('把 key 放进空位，左边就又多排好了一个数。', 'Place key in the gap to extend the sorted prefix by one.');
    d.move([i], 'put', L(`把 ${key} 放回 a[${j + 1}]`, `Insert ${key} at a[${j + 1}]`));
    s.focus = [j + 1];
    d.grip([i], 'put', 'high');
    s.dock = undefined;
    s.arms = [arm(i, 'high', true, key)];
    d.land(j + 1, 'put');
    s.ordered = i + 1;
    if (i === n - 1) s.sorted = s.a.map((_, k) => k);
    s.tone = 'green';
    d.release('put');
  }
  return d.finish();
}

function mergeSort() {
  const split = L('从 mid 后面切开，把每一半继续分到只剩一个数。', 'Split after mid until each range holds just one number.');
  const heads = L('两个指针各看一边，谁小就先把谁放进 tmp[]。', 'Compare the two heads and move the smaller one into tmp[].');
  const d = new Director('sorting-3', split);
  const { s, n } = d;
  function sort(L0: number, R: number) {
    const mid = Math.floor((L0 + R) / 2);
    const range = `[${L0}..${R}]`;
    s.label = L(`拆分 ${range}`, `Split ${range}`);
    s.caption = split;
    s.vars = { L: L0, R };
    s.focus = [];
    s.arms = [arm(L0), ...(L0 === R ? [] : [arm(R)])];
    d.emit('range', 'base', L0 === R ? L('单个数天然有序', 'One number is already sorted') :
      L(`检查区间 ${range}`, `Check range ${range}`), 'cyan');
    if (L0 === R) return;
    const bounds = { L: L0, mid, R };
    s.vars = { ...bounds };
    const parts = `[${L0}..${mid}]  +  [${mid + 1}..${R}]`;
    d.emit('split', 'split', L(`mid = ${mid}  →  ${parts}`, `mid = ${mid}  →  ${parts}`), 'gold');
    d.emit('advance', 'recurL', L(`先排左半段 [${L0}..${mid}]`, `Sort the left half [${L0}..${mid}]`));
    sort(L0, mid);
    s.vars = { ...bounds };
    s.label = L(`拆分 ${range}`, `Split ${range}`);
    s.caption = split;
    s.focus = [];
    d.emit('range', 'recurR', L(`再排右半段 [${mid + 1}..${R}]`, `Sort the right half [${mid + 1}..${R}]`), 'cyan');
    sort(mid + 1, R);
    s.label = L(`归并 ${range}`, `Merge ${range}`);
    s.vars = { ...bounds };
    s.caption = heads;
    s.focus = [];
    d.emit('range', 'join', L('两段都有序了，开始归并', 'Both halves are sorted. Start merging.'), 'cyan');
    let i = L0, j = mid + 1;
    s.vars = { ...bounds, i, j, k: L0 };
    s.arms = [arm(i), arm(j)];
    d.emit('move', 'start', L('i、j 看队头，k 指向写入位置', 'i and j mark the heads, k marks the destination'));
    for (let k = L0; k <= R; k++) {
      const pair = i <= mid && j <= R;
      const left = j > R || (i <= mid && s.a[i]! <= s.a[j]!);
      const x = left ? i : j;
      const side = left ? 'L' : 'R';
      const tag = pair ? (left ? 'left' : 'right') : 'rest' + side;
      const py = pair ? tag : 'tail' + side;
      const value = s.a[x]!;
      s.caption = pair ? heads : L('一边取完了，另一边剩下的数按顺序放进去。', 'One half is empty. Copy the other half in order.');
      d.move(pair ? [i, j] : [x], pair ? 'scan' : tag, pair
        ? L(`比较 a[${i}] 和 a[${j}]`, `Compare a[${i}] and a[${j}]`)
        : L(`剩余的 ${value} → tmp[${k}]`, `Remaining ${value} → tmp[${k}]`));
      if (pair) {
        s.comparisons++;
        const expr = `${s.a[i]} ${left ? '≤' : '>'} ${s.a[j]}`;
        d.emit('compare', 'compare', L(`${expr}，把 ${value} 放入 tmp[${k}]`, `${expr} · move ${value} to tmp[${k}]`), 'pink');
      }
      s.focus = [x];
      d.grip([x], tag, 'a', py);
      d.pick(x, tag, 'low', 'a', py);
      d.land(k, tag, 'tmp', py);
      if (left) s.vars.i = ++i;
      else s.vars.j = ++j;
      s.focus = [];
      s.tone = 'green';
      s.status = L(`tmp[${k}] 已写入 ${value}`, `Stored ${value} in tmp[${k}]`);
      if (!pair) s.vars.k = k + 1;
      d.release(tag, pair ? 'inc' + side : 'next' + side);
      s.vars.k = k + 1;
      if (pair) d.emit('advance', tag, L('k 前进一格', 'Advance k by one'), 'cyan', 'inc');
    }
    s.caption = L('把 tmp[] 里排好的这一段，按原下标写回 a[]。', 'Copy the sorted range from tmp[] back to the same positions in a[].');
    for (let k = L0; k <= R; k++) {
      s.vars = { ...bounds, k };
      d.move([k], 'copy', L(`把 tmp[${k}] 写回 a[${k}]`, `Copy tmp[${k}] back to a[${k}]`));
      d.grip([k], 'write', 'tmp');
      d.pick(k, 'write', 'a', 'tmp');
      s.a[k] = s.arms[0].value!;
      s.changes++;
      if (R - L0 === n - 1) s.sorted.push(k);
      s.tone = 'green';
      d.release('write');
    }
  }
  sort(0, n - 1);
  return d.finish();
}

function quick() {
  const pivotRule = L('选最右边的数作 pivot，把比它小的数收拢到左边。', 'Use the last number as pivot and gather smaller numbers on the left.');
  const d = new Director('sorting-4', pivotRule);
  const { s, n } = d;
  function sort(lo: number, R: number) {
    if (lo > R) return;
    const bounds = { L: lo, R };
    s.label = L(`分区 [${lo}..${R}]`, `Partition [${lo}..${R}]`);
    s.caption = pivotRule;
    s.vars = { ...bounds };
    s.pivotAt = undefined;
    s.focus = [];
    if (lo === R) {
      s.sorted.push(lo);
      s.caption = L('区间里只剩一个数，它已经在最终位置上了。', 'A single number is already in its final position.');
      d.emit('mark', 'base', L(`${s.a[lo]} 已归位`, `${s.a[lo]} is in place`), 'green');
      return;
    }
    const pivot = s.a[R]!;
    s.pivotAt = R;
    s.vars.pivot = pivot;
    d.move([R], 'pivot', L(`选 a[${R}] = ${pivot} 作基准`, `Choose a[${R}] = ${pivot} as pivot`));
    let i = lo - 1;
    s.vars.i = i;
    d.emit('advance', 'start', L('小于基准的区域还是空的', 'The smaller region starts empty'));
    for (let j = lo; j < R; j++) {
      s.vars.j = j;
      const v = s.a[j]!;
      s.caption = L('j 逐个检查，i 记住小于基准的区域到哪里结束。', 'j scans the range. i marks the end of the smaller region.');
      d.move([j, R], 'scan', L(`比较 ${v} 和 pivot`, `Compare ${v} with pivot`));
      s.comparisons++;
      d.emit('compare', 'compare', v < pivot
        ? L(`${v} < ${pivot}，扩大小于区`, `${v} < ${pivot} · grow the smaller region`)
        : L(`${v} ≥ ${pivot}，继续扫描`, `${v} ≥ ${pivot} · keep scanning`), v < pivot ? 'pink' : 'cyan');
      if (v < pivot) {
        s.vars.i = ++i;
        d.emit('advance', 'grow', L(`i 前进到 ${i}`, `Advance i to ${i}`));
        if (i !== j) d.swap(i, j, 'swap');
        else d.emit('mark', 'swap', L('i 和 j 同位，无需交换', 'i and j coincide. No swap needed.'), 'green');
      }
    }
    delete s.vars.j;
    const p = i + 1;
    s.vars.p = p;
    s.caption = L('把基准放到小于区的右边，它的位置就确定了。', 'Place the pivot just after the smaller region. It stays there.');
    d.emit('range', 'place', L(`基准应放在 i + 1 = ${p}`, `Pivot belongs at i + 1 = ${p}`), 'gold');
    if (p !== R) d.swap(p, R, 'put');
    s.sorted.push(p);
    s.focus = [p];
    d.emit('mark', 'put', L(`基准 ${pivot} 已归位`, `Pivot ${pivot} is in place`), 'green');
    for (const [a, b, tag] of [[lo, p - 1, 'recurL'], [p + 1, R, 'recurR']] as const) {
      s.label = L(`分区 [${lo}..${R}]`, `Partition [${lo}..${R}]`);
      s.vars = { ...bounds, p };
      s.focus = [];
      s.pivotAt = p;
      s.caption = L('基准已经排好，两边的数各自继续排序。', 'Leave the pivot in place and sort each side separately.');
      d.emit('range', tag, a <= b ? L(`递归处理 [${a}..${b}]`, `Recurse on [${a}..${b}]`) :
        L('区间为空，直接返回', 'Empty range · return'), 'cyan');
      sort(a, b);
    }
  }
  sort(0, n - 1);
  return d.finish();
}

const scripts = { 'sorting-1': bubble, 'sorting-2': insertion, 'sorting-3': mergeSort, 'sorting-4': quick };
const labs = {
  'big-o-1': growth, 'big-o-2': lookup, 'big-o-3': binary, 'big-o-4': pairs,
  'memory-lists-1': address, 'memory-lists-2': shift, 'memory-lists-3': resize, 'memory-lists-4': linked,
  'stacks-queues-1': stack, 'stacks-queues-2': brackets,
  'stacks-queues-3': () => queue(false), 'stacks-queues-4': () => queue(true),
} satisfies Record<LabId, () => LabScript>;

type SortScript = ReturnType<typeof bubble>;
export function buildScript(id: SortId): SortScript;
export function buildScript(id: LabId): LabScript;
export function buildScript(id: string): LabScript | SortScript;
export function buildScript(id: string) {
  if (Object.hasOwn(scripts, id)) return scripts[id as SortId]();
  if (Object.hasOwn(labs, id)) return labs[id as LabId]();
  throw new Error(`Missing claw lesson: ${id}`);
}
