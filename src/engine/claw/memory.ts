import { L } from '../../data/helpers';
import { at, empty, LabDirector, main, math, port } from './lab';

const values = [12, 27, 35, 41, 58];

export function address() {
  const d = new LabDirector({
    id: 'memory-lists-1', name: 'address', layout: 'address', a: [...values],
    metrics: [L('直接访问', 'Direct reads'), L('顺序访问', 'Scan reads')],
    label: L('连续内存', 'Memory'), status: L('每格 4 字节，首地址 0x100', 'Four bytes per slot, starting at 0x100'),
    caption: L('用一段模拟内存看地址，每个元素占相同的字节数。', 'In this memory model every element occupies the same number of bytes.'),
    cpp: main(`init|  int a[] = {${values.join(', ')}};
base|  int base = 0x100, size = 4;
index|  int i = 3;
offset|  int offset = i * size;
addr|  int addr = base + offset;
read|  int value = a[i];
scan|  for (int j = 0; j < 5; ++j) {
check|    if (a[j] == value) {
done|      cout << hex << addr << " " << dec << j;
      break;
    }
  }`),
    py: `init|a = [${values.join(', ')}]
base|base, size = 0x100, 4
index|i = 3
offset|offset = i * size
addr|addr = base + offset
read|value = a[i]
scan|for j in range(len(a)):
check|    if a[j] == value:
done|        print(f"{addr:x}", j)
        break`,
  });
  const { s } = d;
  s.vars = { base: '0x100', size: 4 };
  d.emit('range', 'base', math('base = 0x100   ·   size = 4'));
  s.vars.i = 3;
  d.emit('advance', 'index', L('定位 a[3]', 'Locate a[3]'));
  s.vars.offset = 3 * 4;
  s.caption = L('下标从 0 开始，下标 3 离起点恰好 3 格。', 'Indexing starts at zero, so index 3 is three slots from the base.');
  d.emit('mark', 'offset', math('3 × 4 = 12 = 0xC'), 'gold');
  s.vars.addr = '0x10C';
  d.move([at(3)], 'addr', math('0x100 + 0xC = 0x10C'));
  s.caption = L('按下标只读一次，原数组里的 41 仍然保留。', 'A single indexed read copies 41 and leaves the array intact.');
  d.transfer(at(3), port, 'read', math('value = a[3]'), {
    copy: true, onDrop: () => {
      s.counts[0]++;
      s.vars = { i: 3, addr: '0x10C', value: values[3] };
    },
  });
  s.label = L('顺序查找', 'Scan');
  s.caption = L('如果只知道值是 41，就从第一格开始逐个比较。', 'With only the value 41, start at the first slot and check one by one.');
  for (const [j, v] of values.entries()) {
    s.vars.j = j;
    d.move([at(j)], 'scan', math(`a[${j}] = ${v}`));
    d.grip('check');
    s.counts[1]++;
    const found = v === s.vars.value;
    d.emit('compare', 'check', math(`${v} ${found ? '=' : '≠'} 41`), found ? 'green' : 'pink');
    d.release('check');
    if (found) break;
  }
  s.marked = [3];
  return d.finish(math('base + i × size = 0x10C   ·   a[3] = 41'),
    L('算地址只读 1 格，顺序找同一个值读了 4 格。', 'The address leads straight to one slot. The scan reads four to find the same value.'));
}

export function shift() {
  const d = new LabDirector({
    id: 'memory-lists-2', name: 'array_edit', layout: 'shift', a: [...values, null],
    metrics: [L('右移次数', 'Right shifts'), L('左移次数', 'Left shifts')],
    label: L('插入', 'Insert'), status: L('在下标 2 插入 99', 'Insert 99 at index 2'),
    caption: L('从末尾开始右移，给 99 腾出一个位置。', 'Start at the last element and shift right to make room for 99.'),
    cpp: main(`init|  int a[6] = {${values.join(', ')}}; // 0 = empty
pos|  int n = 5, pos = 2;
right|  for (int i = n; i > pos; --i)
shiftR|    swap(a[i], a[i - 1]);
insert|  a[pos] = 99;
grow|  ++n;
erase|  pos = 1;
remove|  a[pos] = 0;
left|  for (int i = pos; i + 1 < n; ++i)
shiftL|    swap(a[i], a[i + 1]);
shrink|  --n;
  for (int i = 0; i < n; ++i)
done|    cout << a[i] << " ";`, ['utility']),
    py: `init|a = [${values.join(', ')}, None]
pos|n, pos = 5, 2
right|for i in range(n, pos, -1):
shiftR|    a[i], a[i - 1] = a[i - 1], a[i]
insert|a[pos] = 99
grow|n += 1
erase|pos = 1
remove|a[pos] = None
left|for i in range(pos, n - 1):
shiftL|    a[i], a[i + 1] = a[i + 1], a[i]
shrink|n -= 1
done|print(*a[:n])`,
  });
  const { s } = d;
  s.vars = { n: 5, pos: 2 };
  d.emit('range', 'pos', L('空位在下标 5', 'The gap starts at index 5'));
  function slide(i: number, from: number, right: boolean) {
    s.vars.i = i;
    d.emit('advance', right ? 'right' : 'left', math(`i = ${i}`), 'cyan');
    d.transfer(at(from), at(i), right ? 'shiftR' : 'shiftL', math(`a[${from}] = ${s.a[from]}   →   a[${i}]`),
      { onDrop: () => { s.counts[right ? 0 : 1]++; } });
  }
  for (let i = 5; i > 2; --i) slide(i, i - 1, true);
  delete s.vars.i;
  s.port[0] = 99;
  s.caption = L('只移动下标 2 及其右边的数，左边两个数保持原位。', 'Only the suffix moves. The first two numbers stay in place.');
  d.transfer(port, at(2), 'insert', math('a[2] = 99'));
  s.vars.n = 6;
  d.emit('mark', 'grow', L('插入完成，长度变为 6', 'Inserted. The length is now 6.'));
  s.label = L('删除', 'Delete');
  s.vars.pos = 1;
  s.caption = L('删除 27 后，从左往右依次补上空位。', 'Remove 27 and fill the gap from left to right.');
  d.emit('range', 'erase', L('删除下标 1 的 27', 'Remove 27 at index 1'), 'pink');
  d.transfer(at(1), port, 'remove', L('取走 27，留下空位', 'Remove 27, leaving a gap'));
  s.port[0] = null;
  for (let i = 1; i < 5; ++i) slide(i, i + 1, false);
  s.vars = { n: 5, pos: 1 };
  d.emit('mark', 'shrink', L('尾部空一格，长度减 1', 'Leave one spare slot and decrease the length'));
  return d.finish(math('12   99   35   41   58'),
    L('中间插入和删除都要搬移后面的元素，最坏是 O(n)。', 'Both edits move the suffix, costing O(n) in the worst case.'));
}

export function resize() {
  const old = values.slice(0, 4);
  const d = new LabDirector({
    id: 'memory-lists-3', name: 'resize', layout: 'resize', a: old,
    metrics: [L('复制旧值', 'Copies'), L('追加新值', 'Appends')],
    label: L('容量已满', 'Full'), status: L('4 个槽位已满，准备追加 58', 'All four slots are full. Append 58.'),
    caption: L('长度是已有元素数，容量是申请到的槽位数。', 'Size counts stored elements. Capacity counts allocated slots.'),
    cpp: main(`init|  vector<int> a = {${old.join(', ')}};
size|  int size = 4, cap = 4;
full|  if (size == cap) {
double|    int newCap = 2 * cap;
allocate|    vector<int> buf(newCap);
loop|    for (int i = 0; i < size; ++i)
copy|      buf[i] = a[i];
switch|    a = move(buf);
cap|    cap = newCap;
  }
write|  a[size] = 58;
grow|  ++size;
done|  cout << size << " " << cap;`, ['vector', 'utility']),
    py: `init|a = [${old.join(', ')}]
size|size = cap = 4
full|if size == cap:
double|    newCap = 2 * cap
allocate|    buf = [None] * newCap
loop|    for i in range(size):
copy|        buf[i] = a[i]
switch|    a = buf
cap|    cap = newCap
write|a[size] = 58
grow|size += 1
done|print(size, cap)`,
  });
  const { s } = d;
  s.vars = { size: old.length, cap: old.length };
  d.emit('advance', 'size', math('size = 4   ·   cap = 4'));
  d.emit('compare', 'full', math('size == cap'), 'pink');
  const newCap = 2 * old.length;
  s.vars.newCap = newCap;
  s.caption = L('一次申请两倍容量，后面几次追加就不用再搬。', 'Double the capacity to leave room for several more appends.');
  d.emit('range', 'double', math('newCap = 2 × 4 = 8'), 'gold');
  s.aux = empty(newCap);
  s.label = L('复制', 'Copy');
  d.emit('range', 'allocate', L('申请 8 个连续槽位', 'Allocate 8 contiguous slots'), 'cyan');
  s.caption = L('每个值复制到相同下标，全部复制完再切换数组。', 'Copy to matching indices and keep the old array until every copy is complete.');
  for (let i = 0; i < old.length; ++i) {
    s.vars.i = i;
    d.emit('advance', 'loop', math(`i = ${i}`), 'cyan');
    d.transfer(at(i), at(i, 'aux'), 'copy', math(`buf[${i}] = a[${i}] = ${old[i]}`),
      { copy: true, onDrop: () => { s.counts[0]++; } });
  }
  s.a = s.aux;
  s.aux = [];
  s.arms = [{ ...at(3), height: 'rest', closed: false }];
  delete s.vars.i;
  s.label = L('切换', 'Switch');
  d.emit('mark', 'switch', L('新数组接管，释放旧空间', 'Switch buffers and release the old storage'));
  s.vars = { size: 4, cap: newCap };
  d.emit('advance', 'cap', math('cap = 8'));
  s.label = L('追加', 'Append');
  s.caption = L('长度仍是 4，把 58 放进下标 4，再把长度加一。', 'Size is still 4. Store 58 at index 4, then increment size.');
  s.port[0] = 58;
  d.transfer(port, at(4), 'write', math('a[4] = 58'), { onDrop: () => { s.counts[1]++; } });
  s.vars.size = 5;
  s.caption = L('从空数组开始，复制总数 1 + 2 + 4 + … 小于 2n。', 'Starting empty, the total copies 1 + 2 + 4 + … stay below 2n for n appends.');
  d.emit('mark', 'grow', math('size = 5   ·   cap = 8'));
  return d.finish(math('size = 5   ·   cap = 8'),
    L('这次扩容花 O(n)，连续追加的均摊代价是 O(1)。', 'This resize costs O(n). A sequence of appends costs O(1) amortized per append.'));
}

export function linked() {
  const d = new LabDirector({
    id: 'memory-lists-4', name: 'linked_list', layout: 'list',
    a: [10, 20, null, 30], links: [1, 3, null, null],
    metrics: [L('沿链前进', 'Hops'), L('改写指针', 'Link writes')],
    label: L('查找前驱', 'Find prev'), status: math('head → 10 → 20 → 30 → NULL'),
    caption: L('节点地址可以不连续，顺序由 next 指针决定。', 'Nodes may live far apart. Each next pointer determines the order.'),
    cpp: main(`  Node c{30, nullptr}, b{20, &c};
init|  Node a{10, &b}, *head = &a;
start|  Node* prev = head;
find|  while (prev && prev->value != 20)
hop|    prev = prev->next;
guard|  if (!prev) return 0;
new|  Node* node = new Node{25, nullptr};
next|  node->next = prev->next;
insert|  prev->next = node;
walk|  for (Node* p = head; p; p = p->next)
print|    cout << p->value << " ";
unlink|  prev->next = node->next;
free|  delete node;
done|  cout << prev->next->value;`, [], 'struct Node { int value; Node* next; };\n'),
    py: `class Node:
    def __init__(self, value, nxt=None):
        self.value, self.next = value, nxt

init|head = Node(10, Node(20, Node(30)))
start|prev = head
find|while prev and prev.value != 20:
hop|    prev = prev.next
guard|if prev is None: raise SystemExit
new|node = Node(25)
next|node.next = prev.next
insert|prev.next = node
p = head
walk|while p:
print|    print(p.value, end=" ")
    p = p.next
unlink|prev.next = node.next
free|del node
done|print(prev.next.value)`,
  });
  const { s } = d;
  s.vars = { prev: 10 };
  d.move([at(0)], 'start', math('prev = head'));
  d.grip('find');
  d.emit('compare', 'find', math('10 ≠ 20'), 'pink');
  d.release('find');
  s.counts[0]++;
  s.vars.prev = 20;
  d.move([at(1)], 'hop', math('prev = prev.next'));
  d.grip('find');
  d.emit('compare', 'find', math('prev.value = 20'), 'green');
  d.release('guard');
  s.label = L('插入', 'Insert');
  s.caption = L('在独立地址创建节点 25，原来的链仍然连通。', 'Create node 25 at a separate address. The old chain is still intact.');
  s.port[0] = 25;
  d.transfer(port, at(2), 'new', math('node = 25   ·   next = NULL'), { onDrop: () => { s.vars.node = 25; } });
  function link(from: number, to: number, tag: string, caption: typeof s.caption) {
    s.caption = caption;
    d.move([at(from)], tag, math(`${s.a[from]}.next → ${s.a[to]}`));
    d.grip(tag);
    s.links[from] = to;
    s.counts[1]++;
    d.emit('mark', tag, math(`${s.a[from]}.next → ${s.a[to]}`), 'green');
    d.release(tag);
  }
  link(2, 3, 'next', L('先让 25 指向 30，保留原来的后半条链。', 'Point 25 to 30 first to keep the rest of the list reachable.'));
  link(1, 2, 'insert', L('再把 20 的后继改为 25，原节点都留在原地。', 'Redirect 20 to 25. No existing node moves.'));
  s.label = L('沿链检查', 'Traverse');
  s.caption = L('从 head 顺着 next 读，检查插入后的顺序。', 'Follow next from head to verify the new order.');
  for (let p: number | null = 0; p !== null; p = s.links[p]) {
    s.vars.p = s.a[p]!;
    d.move([at(p)], 'walk', math(`p → ${s.vars.p}`));
    d.emit('output', 'print', math(`10 → 20 → 25 → 30   ·   p = ${s.vars.p}`), 'green');
    if (s.links[p] !== null) s.counts[0]++;
  }
  delete s.vars.p;
  s.label = L('删除', 'Delete');
  link(1, 3, 'unlink', L('删除 25 之前，先让 20 直接指向 30。', 'Before removing 25, point 20 directly to 30.'));
  s.caption = L('现在可以释放 25，其他节点的地址不变。', 'Now release 25. All other addresses stay the same.');
  d.transfer(at(2), port, 'free', L('释放节点 25', 'Release node 25'), {
    onLift: () => { s.links[2] = null; delete s.vars.node; },
  });
  s.port[0] = null;
  return d.finish(math('head → 10 → 20 → 30 → NULL'),
    L('找前驱最坏要 O(n)，已知前驱时插入和删除只需 O(1)。', 'Finding the predecessor can take O(n). With it, each edit takes O(1).'));
}
