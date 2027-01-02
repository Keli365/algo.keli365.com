import { L } from '../../data/helpers';
import { at, empty, LabDirector, main, math } from './lab';

export function growth() {
  const d = new LabDirector({
    id: 'big-o-1', name: 'growth', layout: 'growth', a: empty(4), counts: [16, 0],
    metrics: [L('输入规模', 'Input size'), L('本项操作数', 'Operations')],
    label: L('增长对比', 'Growth'), status: L('把输入从 16 翻倍到 32', 'Double the input from 16 to 32'),
    caption: L('换台机器会改变用时，循环次数却不会变。', 'A faster computer runs the same number of iterations.'),
    cpp: main(`init|  for (int n : {16, 32}) {
one|    int one = 1;
reset|    int halves = 0;
loop|    for (int x = n; x > 0;) {
half|      ++halves;
halve|      x /= 2;
    }
linear|    int linear = n;
square|    int square = n * n;
done|    cout << one << " " << halves << " "
         << linear << " " << square << endl;
  }`),
    py: `init|for n in (16, 32):
one|    one = 1
reset|    halves, x = 0, n
loop|    while x > 0:
half|        halves += 1
halve|        x //= 2
linear|    linear = n
square|    square = n * n
done|    print(one, halves, linear, square)`,
  });
  const { s } = d;
  for (const n of [16, 32]) {
    if (n === 32) {
      s.aux = s.a;
      s.a = empty(4);
      s.caption = L('保留第一轮的计数，看看哪些数字随 n 翻倍。', 'Keep the first counts to see which ones double with n.');
    }
    s.vars = { n };
    s.counts = [n, 0];
    s.label = n === 16 ? L('第一轮', 'First run') : L('输入翻倍', 'Doubled input');
    d.emit('range', 'init', math('n = ' + n), 'cyan');
    const count = (i: number, tag: string, value: number, status: string) => {
      d.move([at(i)], tag, math(status));
      d.grip(tag);
      s.counts[1] = value;
      s.a[i] = value;
      d.emit('mark', tag, math(status), 'green');
      d.release(tag);
    };
    s.caption = L('只读一次，无论 n 多大都记 1 次。', 'One read costs one operation for any input size.');
    count(0, 'one', 1, 'O(1)  →  1');
    s.caption = L('每轮把 x 整除以 2，直到商为 0。', 'Divide x by two each round until the integer quotient is zero.');
    s.a[1] = s.counts[1] = 0;
    s.vars.x = n;
    d.move([at(1)], 'reset', L('折半计数清零', 'Reset the halving count'));
    d.grip('reset');
    for (let x = n; x > 0; x = Math.floor(x / 2)) {
      s.vars.x = x;
      d.emit('advance', 'loop', math(`x = ${x} > 0`), 'gold');
      s.a[1] = ++s.counts[1];
      d.emit('mark', 'half', math(`halves = ${s.counts[1]}`), 'green');
      s.vars.x = Math.floor(x / 2);
      d.emit('advance', 'halve', math(`x = ⌊${x} / 2⌋ = ${s.vars.x}`), 'cyan');
    }
    s.vars.x = 0;
    d.emit('compare', 'loop', math(`x = 0   ·   ⌊log₂ ${n}⌋ + 1 = ${s.counts[1]}`), 'cyan');
    d.release('loop');
    delete s.vars.x;
    s.caption = L('每个元素看一遍，一共看 n 次。', 'One visit per element gives n visits in total.');
    count(2, 'linear', n, `O(n)  →  ${n}`);
    s.caption = L('两层循环各跑 n 次，内层的操作总共执行 n² 次。', 'Two full loops, one inside the other, give n² operations.');
    count(3, 'square', n * n, `${n} × ${n} = ${n * n}`);
    d.emit('output', 'done', math(s.a.join('  <  ')));
  }
  return d.finish(math('16 → 32     ·     256 → 1024'),
    L('n 翻倍，折半多一次，线性翻倍，平方变成四倍。', 'Double n and halving takes one more step, linear work doubles and quadratic work quadruples.'));
}

export function lookup() {
  const a = [42, 17, 63, 8, 25, 91, 34, 50];
  const d = new LabDirector({
    id: 'big-o-2', name: 'lookup', layout: 'scan', a, aux: [...a], start: at(0, 'aux'),
    metrics: [L('直接访问', 'Direct reads'), L('逐个比较', 'Scan checks')],
    label: L('已知下标', 'Known index'), status: L('同一数组，两种访问方式', 'One array, two ways to access it'),
    caption: L('知道下标，就能直接读到对应的值。', 'A known index takes us straight to its value.'),
    cpp: main(`init|  int a[] = {${a.join(', ')}};
direct|  int first = a[0];
target|  int target = 50, pos = -1;
scan|  for (int i = 0; i < 8; ++i) {
check|    if (a[i] == target) {
hit|      pos = i;
stop|      break;
    }
  }
done|  cout << first << " " << pos;`),
    py: `init|a = [${a.join(', ')}]
direct|first = a[0]
target|target, pos = 50, -1
scan|for i in range(len(a)):
check|    if a[i] == target:
hit|        pos = i
stop|        break
done|print(first, pos)`,
  });
  const { s } = d;
  d.move([at(0, 'aux')], 'direct', math('a[0]'));
  d.grip('direct');
  s.counts[0]++;
  s.vars.first = a[0];
  d.emit('mark', 'direct', math('a[0] = 42'), 'green');
  d.release('direct');
  s.label = L('已知值', 'Known value');
  s.vars = { target: 50, pos: -1 };
  s.caption = L('现在只知道值是 50，从下标 0 开始逐个比较。', 'With only the value 50 to go on, start checking at index 0.');
  d.emit('range', 'target', L('查找 50 的下标', 'Find the index of 50'), 'cyan');
  for (const [i, v] of a.entries()) {
    s.vars.i = i;
    d.move([at(i)], 'scan', math(`a[${i}] = ${v}`));
    d.grip('check');
    s.counts[1]++;
    const hit = v === s.vars.target;
    s.marked.push(i);
    d.emit('compare', 'check', math(`${v} ${hit ? '=' : '≠'} 50`), hit ? 'green' : 'pink');
    if (hit) {
      s.vars.pos = i;
      s.caption = L('最后一个才命中，和找不到一样要查满 n 次。', 'A hit in the last slot takes n checks, just like a miss.');
      d.emit('mark', 'hit', math('pos = 7'));
      d.release('stop');
      break;
    }
    d.release('check');
  }
  return d.finish(L('直接读 1 次，顺序查 8 次', '1 direct read vs 8 scan checks'),
    L('按下标读是 O(1)，按值顺序找最坏是 O(n)。', 'Indexing takes O(1). A linear search takes O(n) in the worst case.'));
}

export function binary() {
  const a = [3, 7, 11, 18, 24, 31, 42, 56, 63, 79];
  const target = 42;
  const d = new LabDirector({
    id: 'big-o-3', name: 'binary_search', layout: 'binary', a, counts: [0, a.length],
    metrics: [L('探查中点', 'Probes'), L('候选数', 'Candidates')],
    label: L('有序数组', 'Sorted array'), status: L('在有序数组里查找 42', 'Find 42 in a sorted array'),
    caption: L('数组已经有序，比较中点就能排除一整段。', 'The array is sorted, so one midpoint can rule out a whole range.'),
    cpp: main(`init|  int a[] = {${a.join(', ')}};
range|  int L = 0, R = 9, target = 42;
loop|  while (L <= R) {
mid|    int mid = L + (R - L) / 2;
equal|    if (a[mid] == target) {
done|      cout << mid;
      return 0;
    }
less|    if (a[mid] < target)
left|      L = mid + 1;
    else
right|      R = mid - 1;
  }
  cout << -1;`),
    py: `init|a = [${a.join(', ')}]
range|L, R, target = 0, len(a) - 1, 42
loop|while L <= R:
mid|    mid = L + (R - L) // 2
equal|    if a[mid] == target:
done|        print(mid)
        break
less|    if a[mid] < target:
left|        L = mid + 1
    else:
right|        R = mid - 1
else:
    print(-1)`,
  });
  const { s } = d;
  let left = 0, right = a.length - 1;
  s.vars = { L: left, R: right, target };
  s.counts[1] = a.length;
  d.emit('range', 'range', math('L = 0   ·   R = 9'));
  while (left <= right) {
    s.label = L('闭区间', 'Closed range');
    d.emit('range', 'loop', math(`[${left}, ${right}]`), 'cyan');
    const mid = left + Math.floor((right - left) / 2);
    s.vars.mid = mid;
    s.caption = L('从 L 出发，加上两端距离的一半，向下取整。', 'Start at L and add half the distance to R, rounded down.');
    d.move([at(mid)], 'mid', math(`mid = ${left} + ⌊(${right} − ${left}) / 2⌋ = ${mid}`));
    d.grip('equal');
    s.counts[0]++;
    const hit = a[mid] === target;
    d.emit('compare', 'equal', math(`a[${mid}] = ${a[mid]} ${hit ? '=' : '≠'} 42`), hit ? 'green' : 'pink');
    if (hit) {
      s.marked = [mid];
      d.release('equal');
      break;
    }
    const smaller = a[mid] < target;
    s.caption = smaller
      ? L('中点偏小，连同它左边的数一起排除。', 'The midpoint is too small. Discard it and everything to its left.')
      : L('中点偏大，连同它右边的数一起排除。', 'The midpoint is too large. Discard it and everything to its right.');
    d.emit('compare', 'less', math(`${a[mid]} ${smaller ? '<' : '>'} 42`), 'gold');
    d.release('less');
    if (smaller) left = mid + 1;
    else right = mid - 1;
    s.vars = { L: left, R: right, target };
    s.counts[1] = right - left + 1;
    d.emit('range', smaller ? 'left' : 'right',
      math(`${smaller ? 'L = mid + 1' : 'R = mid − 1'}   →   [${left}, ${right}]`), 'cyan');
  }
  return d.finish(L('找到 42，返回下标 6', 'Found 42 at index 6'),
    L('候选数从 10 缩到 5、2、1，第四次探查命中。', 'The range shrinks from 10 to 5 to 2 to 1. The fourth probe finds 42.'));
}

export function pairs() {
  const a = [1, 6, 3, 9, 4, 7, 2, 8];
  const d = new LabDirector({
    id: 'big-o-4', name: 'count_pairs', layout: 'pairs', a,
    metrics: [L('检查对数', 'Pairs checked'), L('和为 10', 'Sum of 10')],
    label: L('嵌套循环', 'Nested loops'), status: L('哪些数对的和是 10？', 'Which pairs add up to 10?'),
    caption: L('两层各跑 8 次是 64 次，限定 i < j 能省下多少？', 'Two full passes nested together take 64 checks. How many does i < j save?'),
    cpp: main(`init|  int a[] = {${a.join(', ')}};
start|  int checks = 0, pairs = 0;
outer|  for (int i = 0; i < 8; ++i) {
inner|    for (int j = i + 1; j < 8; ++j) {
count|      ++checks;
sum|      if (a[i] + a[j] == 10)
hit|        ++pairs;
    }
  }
done|  cout << checks << " " << pairs;`),
    py: `init|a = [${a.join(', ')}]
start|checks = pairs = 0
outer|for i in range(len(a)):
inner|    for j in range(i + 1, len(a)):
count|        checks += 1
sum|        if a[i] + a[j] == 10:
hit|            pairs += 1
done|print(checks, pairs)`,
  });
  const { s } = d;
  d.emit('advance', 'start', math('checks = 0   ·   pairs = 0'));
  for (let i = 0; i < a.length; ++i) {
    s.vars = { i };
    s.caption = L('固定左边的数，右爪从它的下一格开始。', 'Hold the left number fixed and start the right claw one slot further on.');
    d.move([at(i)], 'outer', math(`i = ${i}   ·   a[i] = ${a[i]}`));
    for (let j = i + 1; j < a.length; ++j) {
      s.vars.j = j;
      d.move([at(i), at(j)], 'inner', math(`a[${i}] + a[${j}]`));
      d.grip('count');
      ++s.counts[0];
      d.emit('advance', 'count', math(`checks = ${s.counts[0]}`));
      const sum = a[i] + a[j];
      s.caption = L('只看右边，既不会自己和自己配对，也不会重复计数。', 'Looking only to the right skips self-pairs and counts each pair once.');
      d.emit('compare', 'sum', math(`${a[i]} + ${a[j]} = ${sum}`), sum === 10 ? 'green' : 'pink');
      if (sum === 10) {
        s.counts[1]++;
        d.emit('mark', 'hit', math(`${a[i]} + ${a[j]} = 10   ·   pairs = ${s.counts[1]}`));
      }
      d.release(sum === 10 ? 'hit' : 'sum');
    }
  }
  s.vars = { n: a.length, checks: s.counts[0], pairs: s.counts[1] };
  s.tone = 'green';
  return d.finish(math('8 × 7 / 2 = 28   ·   pairs = 4'),
    L('检查 n(n−1)/2 对仍是 O(n²)，n 翻倍时平方项变成四倍。', 'Checking n(n−1)/2 pairs is O(n²). Doubling n quadruples the leading term.'));
}
