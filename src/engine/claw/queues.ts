import { L } from '../../data/helpers';
import { at, empty, LabDirector, main, math, port } from './lab';

export function queue(ring: boolean) {
  const cap = 6;
  const ops = ring ? 'FGH-H---IJK' : 'ABC--DEFG';
  const start = ring ? [null, null, 'C', 'D', 'E', null] : empty(cap);
  let head = ring ? 2 : 0, tail = ring ? 5 : 0;
  const next = (i: number) => ring ? (i + 1) % cap : i + 1;
  const step = (p: string) => ring ? `(${p} + 1) % cap` : `${p} + 1`;
  const full = ring ? '(tail + 1) % cap == head' : 'tail == cap';
  const d = new LabDirector({
    id: ring ? 'stacks-queues-4' : 'stacks-queues-3',
    name: ring ? 'ring_queue' : 'queue', layout: ring ? 'ring' : 'queue',
    a: start, start: at(tail), vars: { head, tail, cap },
    metrics: [L('成功入队', 'Enqueued'), L('成功出队', 'Dequeued')],
    label: ring ? L('循环队列', 'Ring buffer') : L('普通队列', 'FIFO'),
    status: ring ? L('重放 F 入队，看 tail 如何绕回 0', 'Replay F entering and watch tail wrap to 0')
      : L('空队列，head 和 tail 都在 0', 'Empty queue. Both indices start at 0.'),
    caption: ring ? L('从上一课写入 F 前开始，这次把最后一格接回第 0 格。', 'Start just before F arrives. This time the last slot leads back to slot 0.')
      : L('head 指向下一位出队者，tail 指向下一次写入的位置。', 'Read the next item at head and write the next arrival at tail.'),
    cpp: main(`  const int cap = 6;
init|  string q = "${ring ? '..CDE.' : '......'}";
bounds|  int head = ${head}, tail = ${tail};
  // '-' means dequeue
op|  for (char x : string("${ops}")) {
kind|    if (x == '-') {
empty|      if (head == tail) continue;
read|      char item = q[head];
clear|      q[head] = '.';
head|      head = ${step('head')};
out|      cout << item << " ";
    } else {
full|      if (${full}) continue;
write|      q[tail] = x;
tail|      tail = ${step('tail')};
    }
  }
done|  cout << q;`, ['string']),
    py: `cap = 6
init|q = list("${ring ? '..CDE.' : '......'}")
bounds|head, tail = ${head}, ${tail}
# '-' means dequeue
op|for x in "${ops}":
kind|    if x == '-':
empty|        if head == tail: continue
read|        item = q[head]
clear|        q[head] = '.'
head|        head = ${step('head')}
out|        print(item, end=" ")
    else:
full|        if ${full}: continue
write|        q[tail] = x
tail|        tail = ${step('tail')}
done|print("".join(q))`,
  });
  const { s } = d;
  d.emit('range', 'bounds', math(`head = ${head}   ·   tail = ${tail}`));
  function advance(p: 'head' | 'tail', old: number) {
    const value = next(old);
    s.vars[p] = value;
    if (ring && value === 0) {
      s.caption = L(`越过最后一格时，${p} 对 6 取模回到 0。`, `Past the last slot, modulo 6 brings ${p} back to 0.`);
    }
    d.emit('mark', p, math(`${p} = ${ring ? '(' + old + ' + 1) % 6' : old + ' + 1'} = ${value}`), 'cyan');
    return value;
  }
  for (const x of ops) {
    const removing = x === '-';
    s.vars = { head, tail, cap, x };
    s.port[0] = removing ? null : x;
    s.label = removing ? L('出队', 'Dequeue') : L('入队', 'Enqueue');
    s.caption = removing
      ? L('从 head 取出最早入队的元素，后面的元素不用移动。', 'Take the oldest item at head. The remaining items stay where they are.')
      : ring
        ? L('先检查 tail 的下一格，追上 head 就必须停下。', 'Check the slot after tail. Stop if it would reach head.')
        : L('先检查数组边界，有空间才写入 tail 指向的格子。', 'Check the array boundary before writing at tail.');
    d.emit('advance', 'op', removing ? L('− 表示出队', '− means dequeue') : math(`x = ${x}`), 'cyan');
    d.emit('advance', 'kind', math(removing ? 'dequeue()' : `enqueue(${x})`));
    if (removing) {
      const item = s.a[head];
      if (head === tail || item == null) throw new Error('Empty sample queue');
      d.emit('compare', 'empty', math(`head = ${head} ≠ ${tail} = tail`), 'green');
      s.vars.item = item;
      d.move([at(head)], 'read', math(`item = q[${head}] = ${item}`));
      d.transfer(at(head), port, 'clear', L(`取出 ${item}，清空下标 ${head}`, `Remove ${item} and clear slot ${head}`));
      s.counts[1]++;
      head = advance('head', head);
      d.emit('output', 'out', L(`${item} 已出队`, `${item} left the queue`), 'green');
    } else {
      const blocked = ring ? next(tail) === head : tail === cap;
      const check = ring
        ? `(${tail} + 1) % 6 = ${next(tail)} ${blocked ? '=' : '≠'} head`
        : `tail = ${tail} ${blocked ? '=' : '<'} cap`;
      d.move([port], 'full', math(check));
      d.emit('compare', 'full', math(check), blocked ? 'pink' : 'green');
      if (blocked) {
        s.label = ring ? L('队满', 'Full') : L('假溢出', 'False overflow');
        s.caption = ring
          ? L('留一格区分满和空，H 要等队头出队后再试。', 'Reserve one slot to distinguish full from empty. H must wait for a dequeue.')
          : L('下标 0、1 虽然空着，tail 却已经到达数组边界。', 'Slots 0 and 1 are free, but tail has reached the end of the array.');
        d.emit('mark', 'full', L(`${x} 无法入队，槽位不变`, `${x} cannot enter. No slots change.`), 'pink');
        continue;
      }
      d.transfer(port, at(tail), 'write', math(`q[${tail}] = ${x}`));
      s.counts[0]++;
      tail = advance('tail', tail);
    }
  }
  s.vars = { head, tail, cap };
  s.tone = ring ? 'green' : 'pink';
  return ring
    ? d.finish(L('G H I J K 已满，保留 1 个空槽', 'G H I J K fill the queue. One slot stays free.'),
      L('空时 head = tail，满时 (tail + 1) % cap = head。', 'Empty means head = tail. Full means (tail + 1) % cap = head.'))
    : d.finish(L('假溢出，4 个元素却放不下 G', 'False overflow. Just four items, yet G cannot enter.'),
      L('tail 只向右走，无法复用队头腾出的两个空位。', 'A forward-only tail cannot reuse the two slots freed at the front.'));
}
