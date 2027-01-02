import { L } from '../../data/helpers';
import { at, empty, LabDirector, main, math, port } from './lab';

const stackMetrics = [L('入栈次数', 'Pushes'), L('出栈次数', 'Pops')] as const;

function push(d: LabDirector, tag: string, status: string, token?: number) {
  const { s } = d;
  const top = Number(s.vars.top) + 1;
  d.transfer(token === undefined ? port : at(token, 'aux'), at(top), tag, math(status), {
    copy: token !== undefined,
    onDrop: () => {
      s.vars.top = top;
      if (s.layout === 'calls') s.vars.n = 4 - top;
      s.counts[0]++;
    },
  });
}

function pop(d: LabDirector, tag: string, status: string) {
  const { s } = d;
  const top = Number(s.vars.top);
  d.transfer(at(top), port, tag, math(status), { onLift: () => {
    s.vars.top = top - 1;
    if (s.layout === 'calls') {
      const value = Number(s.vars.n) * Number(s.vars.sub ?? 1);
      s.vars = top === 1 ? { top: 0, result: value } : { top: top - 1, n: 5 - top, sub: value };
    }
    s.counts[1]++;
  } });
}

export function stack() {
  const d = new LabDirector({
    id: 'stacks-queues-1', name: 'stack', layout: 'stack', a: [10, 20, null],
    vars: { top: 1 }, start: at(1), metrics: [...stackMetrics],
    label: L('栈顶', 'Stack top'), status: L('栈底 10，栈顶 20', '10 on the bottom, 20 on top'),
    caption: L('top 是栈顶下标，所有操作都在这一端进行。', 'The top index marks the only end where the stack changes.'),
    cpp: main(`init|  vector<int> st = {10, 20};
push|  st.push_back(30);
guard|  if (st.empty()) return 0;
peek|  int peek = st.back();
read|  int item = st.back();
pop|  st.pop_back();
done|  cout << peek << " " << item << " " << st.back();`, ['vector']),
    py: `init|st = [10, 20]
push|st.append(30)
guard|if not st: raise SystemExit
peek|peek = st[-1]
read|item = st[-1]
pop|st.pop()
done|print(peek, item, st[-1])`,
  });
  const { s } = d;
  s.label = math('Push');
  s.caption = L('把 30 放在 20 上方，栈顶下标从 1 变为 2。', 'Place 30 above 20. The top index rises from 1 to 2.');
  s.port[0] = 30;
  push(d, 'push', 'push(30)');
  s.label = math('Peek');
  s.caption = L('先确认栈不为空，再读栈顶，栈的大小不变。', 'Check for an empty stack first. Peeking leaves the size unchanged.');
  d.emit('compare', 'guard', L('栈非空，可以读取', 'The stack has a top element'), 'cyan');
  d.move([at(2)], 'peek', math('peek()'));
  d.grip('peek');
  s.vars.peek = 30;
  d.emit('mark', 'peek', math('peek() = 30'), 'green');
  d.release('peek');
  s.label = math('Pop');
  s.caption = L('先保存栈顶的值，再弹出它，20 重新成为栈顶。', 'Save the top value before removing it. That brings 20 back to the top.');
  s.vars.item = 30;
  d.emit('advance', 'read', math('item = 30'), 'gold');
  pop(d, 'pop', 'pop() → 30');
  return d.finish(math('top = 1   ·   st[top] = 20'),
    L('30 最后入栈，最先出栈，这就是后进先出。', '30 was the last in and the first out. That is LIFO.'));
}

export function brackets() {
  const input = '([])';
  const d = new LabDirector({
    id: 'stacks-queues-2', name: 'frames', layout: 'brackets', a: empty(2), aux: [...input],
    start: at(0, 'aux'), vars: { top: -1 }, metrics: [...stackMetrics],
    label: L('括号匹配', 'Brackets'), status: L('从左到右读入 ( [ ] )', 'Read ( [ ] ) from left to right'),
    caption: L('栈只保存还没有配对的左括号。', 'The stack holds only opening brackets still waiting for a match.'),
    cpp: main(`init|  string s = "${input}";
validate|  if (!valid(s)) return 1;
call|  int result = fact(3);
done|  cout << result;`, ['string'], `bool valid(const string& s) {
stack|  string st, opens = "([{", closes = ")]}";
read|  for (char c : s) {
open|    if (opens.find(c) != string::npos) {
push|      st.push_back(c);
    } else {
match|      if (st.empty() || closes.find(c) !=
          opens.find(st.back())) return false;
pop|      st.pop_back();
    }
  }
empty|  return st.empty();
}

int fact(int n) {
base|  if (n == 1) return 1;
recur|  int sub = fact(n - 1);
return|  return n * sub;
}

`),
    py: `def valid(s):
stack|    st = []
    pairs = {')': '(', ']': '[', '}': '{'}
read|    for c in s:
open|        if c in '([{':
push|            st.append(c)
        else:
match|            if not st or pairs.get(c) != st[-1]:
                return False
pop|            st.pop()
empty|    return not st

def fact(n):
base|    if n == 1: return 1
recur|    sub = fact(n - 1)
return|    return n * sub

def main():
init|    s = "${input}"
validate|    if not valid(s): raise ValueError(s)
call|    result = fact(3)
done|    print(result)

main()`,
  });
  const { s } = d;
  d.emit('advance', 'validate', math('valid("([])")'));
  d.emit('range', 'stack', L('空栈，top = −1', 'Empty stack, top = −1'));
  for (const [i, c] of [...input].entries()) {
    s.vars = { i, c, top: s.vars.top };
    s.port[0] = null;
    const opening = '(['.includes(c);
    s.caption = opening
      ? L('读到左括号，把它压到栈顶等待配对。', 'Push each opening bracket and wait for its partner.')
      : L('读到右括号，只能和最近一个未配对的左括号匹配。', 'A closing bracket must match the latest unmatched opening bracket.');
    d.move([at(i, 'aux')], 'read', math(`s[${i}] = ${c}`));
    d.grip('open');
    d.emit('compare', 'open', opening ? L('左括号，准备入栈', 'Opening bracket. Push it.')
      : L('右括号，检查栈顶', 'Closing bracket. Check the top.'), 'cyan');
    d.release('open');
    if (opening) push(d, 'push', `push('${c}')`, i);
    else {
      const top = Number(s.vars.top);
      const open = s.a[top];
      const pair = `${open}${c}`;
      if (pair !== '[]' && pair !== '()') throw new Error('Mismatched sample');
      d.move([at(top)], 'match', math(pair));
      d.grip('match');
      d.emit('compare', 'match', L(`${pair} 匹配成功`, `${pair} is a match`), 'green');
      d.release('match');
      pop(d, 'pop', `pop() → ${open}`);
    }
  }
  s.port[0] = null;
  s.vars = { top: -1, valid: true };
  s.caption = L('每个右括号都匹配成功，读完时栈也空了。', 'Every closing bracket matched and the stack ended empty.');
  d.emit('mark', 'empty', L('([]) 合法', '([]) is balanced'), 'green');

  s.layout = 'calls';
  s.aux = [];
  s.a = ['main', null, null, null];
  s.arms = [{ ...at(0), height: 'rest', closed: false }];
  s.label = L('调用栈', 'Call stack');
  s.vars = { top: 0 };
  s.caption = L('现在看函数调用，main 在栈底，每次调用压入一帧。', 'Now start with main at the bottom. Each function call pushes one frame.');
  d.emit('range', 'call', math('main → fact(3)'), 'cyan');
  for (let n = 3; n >= 1; --n) {
    s.port[0] = `fact(${n})`;
    push(d, n === 3 ? 'call' : 'recur', `fact(${n})`);
    d.emit('compare', 'base', math(`n = ${n} ${n === 1 ? '=' : '≠'} 1`), n === 1 ? 'green' : 'gold');
  }
  s.caption = L('最后调用的 fact(1) 最先返回，上一层接着计算。', 'The last call, fact(1), returns first. Its caller can now continue.');
  let result = 1;
  for (let n = 1; n <= 3; ++n) {
    s.vars = { top: 4 - n, n };
    if (n > 1) s.vars.sub = result;
    const expr = n === 1 ? '1' : `${n} × ${result}`;
    result *= n;
    s.port[0] = null;
    pop(d, n === 1 ? 'base' : 'return', `fact(${n}) → ${expr}${n === 1 ? '' : ' = ' + result}`);
  }
  s.vars = { top: 0, result };
  s.port[0] = result;
  return d.finish(math('fact(3) = 3 × 2 × 1 = 6'),
    L('括号从内向外匹配，函数按调用的相反顺序返回。', 'Brackets match from inside out. Functions return in reverse call order.'));
}
