import { describe, expect, it } from 'vitest';
import { readyChapters } from '../src/data/chapters';
import {
  deriveComplexityInspectorValues,
  workloadOps,
} from '../src/lib/complexityInspector';
import { seekIndexFromClientX } from '../src/components/StepControls';
import { seekIndexFromKey } from '../src/lib/stepNavigation';
import { isNonRouteHash, resolveRoute } from '../src/lib/router';
import { L, pickLangText } from '../src/data/helpers';
import { pickText } from '../src/data/ui';
import { shouldShowResizeArrows } from '../src/components/scenes/MemoryScene';
import type { ArraySceneState, SortingSceneState } from '../src/types/scene';

const [chapter01, chapter02, chapter03, chapter04] = readyChapters;

/* ------------------------------------------------------------------ */
/*  回归实现：与课程 C++ / Python 示例逐句等价                         */
/* ------------------------------------------------------------------ */

/** 与 ch03-stacks-queues.ts 第 2 课 C++ isValid 配对规则完全一致。 */
function isBracketValid(s: string): boolean {
  const st: string[] = [];
  for (const c of s) {
    if (c === '(' || c === '[' || c === '{') {
      st.push(c);
    } else {
      if (st.length === 0) return false;
      const open = st.pop() as string;
      if (
        (c === ')' && open !== '(') ||
        (c === ']' && open !== '[') ||
        (c === '}' && open !== '{')
      ) {
        return false;
      }
    }
  }
  return st.length === 0;
}

/** 闭区间 while (low <= high) 二分查找的精确比较次数。 */
function closedBinarySearchComparisons(items: number[], target: number): number {
  let low = 0;
  let high = items.length - 1;
  let comparisons = 0;
  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    comparisons += 1;
    if (items[mid] === target) return comparisons;
    if (items[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return comparisons;
}

/** 静态容量循环队列，带空队保护，保留一个空槽判满。 */
class GuardedCircularQueue {
  readonly cap: number;
  readonly slots: (string | null)[];
  head = 0;
  tail = 0;

  constructor(cap: number) {
    this.cap = cap;
    this.slots = Array<string | null>(cap).fill(null);
  }

  isEmpty(): boolean {
    return this.head === this.tail;
  }

  isFull(): boolean {
    return (this.tail + 1) % this.cap === this.head;
  }

  enqueue(x: string): boolean {
    if (this.isFull()) return false;
    this.slots[this.tail] = x;
    this.tail = (this.tail + 1) % this.cap;
    return true;
  }

  dequeue(): string | null {
    if (this.isEmpty()) return null;
    const item = this.slots[this.head];
    this.slots[this.head] = null;
    this.head = (this.head + 1) % this.cap;
    return item;
  }
}

/* ------------------------------------------------------------------ */
/*  算法回归测试                                                       */
/* ------------------------------------------------------------------ */

describe('bracket matching (P0)', () => {
  it('rejects mismatched curly brackets and mixed nesting', () => {
    for (const bad of ['{]', '{)', '([)]', '[(])', '}{', '{{]', '([}']) {
      expect(isBracketValid(bad), `expected ${bad} invalid`).toBe(false);
    }
  });

  it('accepts balanced strings and rejects unmatched opens / stray closes', () => {
    for (const good of ['', '()', '[]', '{}', '({[]})', '([()])', '{}[]()']) {
      expect(isBracketValid(good), `expected ${good} valid`).toBe(true);
    }
    for (const bad of ['(', '{', '[', ')', ']', '}', '(()']) {
      expect(isBracketValid(bad), `expected ${bad} invalid`).toBe(false);
    }
  });

  it('ships C++ and Python snippets that both cover all three bracket pairs', () => {
    const lesson = chapter03.lessons[1];
    const cpp = lesson.code.cpp.join('\n');
    const py = lesson.code.py.join('\n');
    expect(cpp).toContain("c == ')' && open != '('");
    expect(cpp).toContain("c == ']' && open != '['");
    expect(cpp).toContain("c == '}' && open != '{'");
    expect(py).toContain("pairs = {')': '(', ']': '[', '}': '{'}");
  });
});

describe('closed-interval binary search comparisons (P1)', () => {
  it('needs exactly 5 comparisons for 16 elements and 11 for 1024', () => {
    const n16 = Array.from({ length: 16 }, (_, i) => i);
    for (let target = 0; target < 16; target += 1) {
      expect(closedBinarySearchComparisons(n16, target)).toBeLessThanOrEqual(5);
    }
    // 查找最右端 15：7 → 11 → 13 → 14 → 15（5 次）
    expect(closedBinarySearchComparisons(n16, 15)).toBe(5);

    const n1024 = Array.from({ length: 1024 }, (_, i) => i);
    expect(closedBinarySearchComparisons(n1024, 1023)).toBe(11);
    expect(closedBinarySearchComparisons(n1024, 0)).toBe(10);
  });

  it('keeps workloadOps and lesson quiz consistent with ⌊log₂ n⌋ + 1', () => {
    expect(workloadOps(16).log).toBe(5);
    expect(workloadOps(32).log).toBe(6);
    expect(workloadOps(1024).log).toBe(11);
    const quiz = chapter01.lessons[2].quiz;
    expect(pickText(quiz.options[quiz.answer], 'zh')).toBe('5 次');
    expect(quiz.explanation.zh).toContain('5 次');
  });
});

describe('circular queue empty dequeue guard (P1)', () => {
  it('does not corrupt empty/full detection when dequeuing an empty queue', () => {
    const q = new GuardedCircularQueue(6);
    expect(q.dequeue()).toBeNull();
    expect(q.head).toBe(0);
    expect(q.tail).toBe(0);
    expect(q.isEmpty()).toBe(true);
    expect(q.isFull()).toBe(false);

    for (const item of ['C', 'D', 'E', 'F', 'G']) expect(q.enqueue(item)).toBe(true);
    expect(q.isFull()).toBe(true);
    expect(q.enqueue('H')).toBe(false);

    expect(q.dequeue()).toBe('C');
    expect(q.isFull()).toBe(false);
    expect(q.enqueue('H')).toBe(true);
    expect(q.isFull()).toBe(true);
    expect([q.dequeue(), q.dequeue(), q.dequeue(), q.dequeue(), q.dequeue()]).toEqual([
      'D',
      'E',
      'F',
      'G',
      'H',
    ]);
    expect(q.isEmpty()).toBe(true);
    expect(q.dequeue()).toBeNull();
    expect(q.head).toBe(q.tail);
    expect(q.isFull()).toBe(false);
  });

  it('ships empty guards in both C++ and Python queue snippets', () => {
    const plain = chapter03.lessons[2];
    const circular = chapter03.lessons[3];
    for (const lesson of [plain, circular]) {
      const cppDequeue = lesson.code.cpp.slice(lesson.code.cpp.findIndex((l) => l.startsWith('string dequeue()'))).join('\n');
      expect(cppDequeue).toMatch(/^string dequeue\(\)\s*\{\s*if \([^\n]*\) return "";/);
      expect(lesson.code.py.join('\n')).toContain('return None');
    }
  });

  it('aligns stack peek and pop highlights to guarded operations', () => {
    const lesson = chapter03.lessons[0];
    expect(lesson.steps[3].code).toEqual({ cpp: 18, py: 16 });
    expect(lesson.code.cpp[17]).toContain('return st.back()');
    expect(lesson.code.py[15]).toContain('return stack[-1]');
    expect(lesson.steps[4].code).toEqual({ cpp: 12, py: 10 });
    expect(lesson.code.cpp[11]).toContain('st.pop_back()');
    expect(lesson.code.py[9]).toContain('stack.pop()');
    expect(lesson.steps[5].code).toEqual({ cpp: 13, py: 11 });
    expect(lesson.code.cpp[12]).toContain('return top');
    expect(lesson.code.py[10]).toContain('return top');
  });
});

describe('non-route hash anchors (P1)', () => {
  it('treats #main as an anchor-only hash without redirecting away from the current lesson', () => {
    expect(isNonRouteHash('#main')).toBe(true);
    expect(isNonRouteHash('#/')).toBe(false);
    expect(isNonRouteHash('#/sorting/2')).toBe(false);
    const resolved = resolveRoute('#main', [
      chapter01,
      chapter02,
      chapter03,
      chapter04,
    ]);
    expect(resolved.anchorOnly).toBe(true);
    expect(resolved.redirectHash).toBeNull();
  });
});

describe('scrubber boundary safety (P2)', () => {
  it('never returns NaN for zero, negative or non-finite widths', () => {
    for (const width of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(seekIndexFromClientX(50, { left: 0, width }, 6)).toBe(0);
    }
  });

  it('clamps to [0, maxIndex] and handles single-step timelines', () => {
    expect(seekIndexFromClientX(-100, { left: 0, width: 200 }, 6)).toBe(0);
    expect(seekIndexFromClientX(400, { left: 0, width: 200 }, 6)).toBe(6);
    expect(seekIndexFromClientX(100, { left: 0, width: 200 }, 6)).toBe(3);
    expect(seekIndexFromClientX(999, { left: 10, width: 100 }, 0)).toBe(0);
  });
});

describe('metric formatting and live complexity inspector (P1)', () => {
  it('formats numbers including zero, strings and LText without undefined or em dash', () => {
    expect(pickLangText(0, 'zh')).toBe('0');
    expect(pickLangText(5, 'zh')).toBe('5');
    expect(pickLangText(1024, 'en')).toBe('1024');
    expect(pickLangText('32×', 'zh')).toBe('32×');
    expect(pickLangText(L('搬移 3 个元素', '3 elements moved'), 'zh')).toBe('搬移 3 个元素');
    expect(pickLangText(L('搬移 3 个元素', '3 elements moved'), 'en')).toBe('3 elements moved');
    expect(pickLangText(Number.NaN, 'zh')).toBe('');
    expect(pickLangText(undefined, 'zh')).toBe('');
    for (const value of [0, 5, '16', L('已释放', 'Freed')]) {
      const formatted = pickLangText(value, 'zh');
      expect(formatted).toBeDefined();
      expect(formatted).not.toBe('—');
    }
  });

  it('re-derives non-default logarithmic and quadratic growth values from the slider', () => {
    const logarithmicStep = chapter01.lessons[0].steps[4];
    const logarithmic = deriveComplexityInspectorValues(
      logarithmicStep.scene as Extract<typeof logarithmicStep.scene, { mode: 'workload' }>,
      16,
      logarithmicStep.vars,
      logarithmicStep.metrics,
    );
    expect(logarithmic.liveValues.n).toBe('16');
    expect(logarithmic.liveValues['O(log n) ops']).toBe('5');
    expect(logarithmic.liveValues['O(log n)']).toBe('5');
    expect(logarithmic.metrics.ops).toBe(5);

    const growthStep = chapter01.lessons[3].steps[3];
    const growth = deriveComplexityInspectorValues(
      growthStep.scene as Extract<typeof growthStep.scene, { mode: 'workload' }>,
      32,
      growthStep.vars,
      growthStep.metrics,
    );
    expect(growth.liveValues.n).toBe('32');
    expect(growth.liveValues.growth).toBe('16×');

    for (const n of [8, 16, 32]) {
      const result = deriveComplexityInspectorValues(
        growthStep.scene as Extract<typeof growthStep.scene, { mode: 'workload' }>,
        n,
        growthStep.vars,
        growthStep.metrics,
      );
      expect(result.liveValues.growth).toBe(`${(n / 8) ** 2}×`);
    }
  });

  it('scales linear growth linearly instead of quadratically (big-o-1-s3)', () => {
    const step = chapter01.lessons[0].steps[2];
    expect(step.id).toBe('big-o-1-s3');
    expect(step.vars.find((v) => v.label === 'growth')?.value).toBe('2×');
    for (const [liveN, expected] of [[32, '2×'], [16, '1×'], [8, '0.5×']] as const) {
      const result = deriveComplexityInspectorValues(
        step.scene as Extract<typeof step.scene, { mode: 'workload' }>,
        liveN,
        step.vars,
        step.metrics,
      );
      expect(result.liveValues.growth, `liveN=${liveN}`).toBe(expected);
    }
  });

  it('scales quadratic growth quadratically from its own baseline (big-o-4-s4)', () => {
    const step = chapter01.lessons[3].steps[3];
    expect(step.id).toBe('big-o-4-s4');
    expect(step.vars.find((v) => v.label === 'growth')?.value).toBe('4×');
    for (const [liveN, expected] of [[8, '1×'], [16, '4×'], [32, '16×']] as const) {
      const result = deriveComplexityInspectorValues(
        step.scene as Extract<typeof step.scene, { mode: 'workload' }>,
        liveN,
        step.vars,
        step.metrics,
      );
      expect(result.liveValues.growth, `liveN=${liveN}`).toBe(expected);
    }
  });

  it('never contradicts static scalar vars at the default liveN for any workload step', () => {
    let checked = 0;
    for (const chapter of readyChapters) {
      for (const lesson of chapter.lessons) {
        for (const step of lesson.steps) {
          if (step.scene.mode !== 'workload') continue;
          const derived = deriveComplexityInspectorValues(
            step.scene,
            step.scene.n,
            step.vars,
            step.metrics,
          );
          for (const { label, value } of step.vars) {
            if (typeof value !== 'string') continue;
            const isScalar = /^\d+(?:\.\d+)?$/.test(value);
            const isDerivedFactor = (label === 'growth' || label === 'ratio') && /^\d+(?:\.\d+)?×$/.test(value);
            if (!isScalar && !isDerivedFactor) continue;
            expect(String(derived.liveValues[label]), `${step.id} var "${label}"`).toBe(value);
            checked += 1;
          }
          expect(String(derived.liveValues.n), `${step.id} live n`).toBe(String(step.scene.n));
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('keeps every related inspector value in sync when n slides to 32', () => {
    const quadraticStep = chapter01.lessons[0].steps[3];
    const quadratic = deriveComplexityInspectorValues(
      quadraticStep.scene as Extract<typeof quadraticStep.scene, { mode: 'workload' }>,
      32,
      quadraticStep.vars,
      quadraticStep.metrics,
    );
    expect(quadratic.metrics.ops).toBe(1024);
    expect(quadratic.liveValues.n).toBe('32');
    expect(quadratic.liveValues['n²']).toBe('1024');
    expect(quadratic.liveValues['O(1)']).toBe('1');
    expect(quadratic.liveValues['O(log n)']).toBe('6');
    expect(quadratic.liveValues['O(n)']).toBe('32');
    expect(quadratic.liveValues['O(n²)']).toBe('1024');
    expect(quadratic.liveValues['O(n log n)']).toBe('192');
    expect(quadratic.liveValues.ratio).toBe('32×');
    expect(quadratic.liveValues.ops).toBe(1024);

    const ladderStep = chapter01.lessons[0].steps[5];
    const ladder = deriveComplexityInspectorValues(
      ladderStep.scene as Extract<typeof ladderStep.scene, { mode: 'workload' }>,
      32,
      ladderStep.vars,
      ladderStep.metrics,
    );
    expect(ladder.metrics.ops).toBe(1024);
    expect(ladder.liveValues['O(1)']).toBe('1');
    expect(ladder.liveValues['O(log n)']).toBe('6');
    expect(ladder.liveValues['O(n)']).toBe('32');
    expect(ladder.liveValues['O(n²)']).toBe('1024');

    const pairsStep = chapter01.lessons[3].steps[5];
    const pairs = deriveComplexityInspectorValues(
      pairsStep.scene as Extract<typeof pairsStep.scene, { mode: 'workload' }>,
      32,
      pairsStep.vars,
      pairsStep.metrics,
    );
    expect(pairs.metrics.ops).toBe(1024);
    expect(pairs.metrics.comparisons).toBe(496);
    expect(pairs.liveValues.pairs).toBe('496');
    expect(pairs.liveValues.comparisons).toBe('496');
    expect(pairs.liveValues['n²']).toBe('1024');
    expect(pairs.liveValues.ratio).toBe('32×');
  });
});

describe('slider keyboard navigation (P1)', () => {
  it('handles Arrow keys, Home and End with clamping', () => {
    expect(seekIndexFromKey('ArrowLeft', 3, 6)).toBe(2);
    expect(seekIndexFromKey('ArrowDown', 0, 6)).toBe(0);
    expect(seekIndexFromKey('ArrowRight', 3, 6)).toBe(4);
    expect(seekIndexFromKey('ArrowUp', 6, 6)).toBe(6);
    expect(seekIndexFromKey('Home', 3, 6)).toBe(0);
    expect(seekIndexFromKey('End', 3, 6)).toBe(6);
    expect(seekIndexFromKey('Enter', 3, 6)).toBeNull();
    expect(seekIndexFromKey('Home', 0, 0)).toBe(0);
    expect(seekIndexFromKey('End', 0, 0)).toBe(0);
  });
});

describe('content invariants for reviewed fixes', () => {
  it('shows resize migration arrows only while copying old elements', () => {
    expect(shouldShowResizeArrows('copy', 1)).toBe(true);
    expect(shouldShowResizeArrows('copy', 0)).toBe(false);
    for (const phase of ['release', 'write', 'full', 'allocate', 'done'] as const) {
      expect(shouldShowResizeArrows(phase, 4), phase).toBe(false);
    }
  });

  it('keeps insertion-sort ordered-count badges equal to ordered.length', () => {
    const insertion = chapter04.lessons[1];
    for (const step of insertion.steps) {
      const scene = step.scene as SortingSceneState;
      if (!scene.statusBadge) continue;
      const count = pickLangText(scene.statusBadge, 'en').match(/ordered (?:prefix|runs?) (\d+)\s*\//i)?.[1];
      expect(Number(count), step.id).toBe(scene.ordered?.length ?? 0);
    }
    for (const [stepIndex, expectedCount] of [[1, 1], [4, 2], [5, 1]] as const) {
      expect(insertion.steps[stepIndex].id).toBe(`sorting-2-s${stepIndex + 1}`);
      expect((insertion.steps[stepIndex].scene as SortingSceneState).ordered).toHaveLength(expectedCount);
    }
  });

  it('follows the dynamic-array source order: test, allocate, release, then write', () => {
    const lesson = chapter02.lessons[2];
    expect(lesson.steps[0].code).toEqual({ cpp: 2, py: 6 });
    expect(lesson.code.cpp[1]).toContain('if (size == cap)');
    expect(lesson.code.py[5]).toContain('if self.size == self.cap');
    expect(lesson.steps[1].code).toEqual({ cpp: 4, py: 8 });
    expect(lesson.code.cpp[3]).toContain('vector<int> next(newCap)');
    expect(lesson.steps[4].code).toEqual({ cpp: 7, py: 11 });
    expect(lesson.code.cpp[6]).toContain('a = move(next)');
    expect(lesson.code.py[10]).toContain('self.buf = next_buf');
    expect((lesson.steps[4].scene as { phase: string }).phase).toBe('release');
    expect(lesson.steps[5].code).toEqual({ cpp: 10, py: 13 });
    expect(lesson.code.cpp[9]).toContain('a[size++] = value');
    expect(lesson.code.py[12]).toContain('self.size += 1');
    expect((lesson.steps[5].scene as { phase: string }).phase).toBe('write');
  });

  it('deletes index 1 from a 6-element array with 4 moves and 5 survivors', () => {
    const lesson = chapter02.lessons[1];
    const queueLesson = chapter03.lessons[2];
    expect(pickLangText(queueLesson.steps[2].vars.find((v) => v.label === 'freed')?.value, 'zh')).toBe('2 个槽位');
    expect(pickLangText(queueLesson.steps[4].vars.find((v) => v.label === 'free front')?.value, 'zh')).toBe('2 个槽位');
    const scene = lesson.steps[5].scene as ArraySceneState;
    expect(scene.cells.map((cell) => cell.value)).toEqual([12, 99, 35, 41, 58, null]);
    expect(lesson.steps[4].vars.find((v) => v.label === 'moved')?.value).toBe('4');
    expect(lesson.steps[4].metrics.memory).toEqual({ zh: '搬移 4 个元素', en: '4 elements moved' });
  });

  it('counts 5 comparisons for insertion sort on [3, 1, 4, 2]', () => {
    const lesson = chapter04.lessons[1];
    expect(lesson.steps[6].metrics.comparisons).toBe(5);
  });

  it('keeps bubble sort swapped=true after the first swap in a pass', () => {
    const lesson = chapter04.lessons[0];
    expect(pickLangText(lesson.steps[2].vars.find((v) => v.label === 'swapped')?.value, 'zh')).toContain('true');
  });

  it('aligns all merge-sort highlights with the 1-based C++ and Python code lines', () => {
    const lesson = chapter04.lessons[2];
    expect(lesson.code.cpp[0]).toContain('void merge(');
    expect(lesson.code.cpp[14]).toContain('int mid = l + (r - l) / 2;');
    // 12 步：拆分 3 步 → 左右半段合并 2 步 → 最终双轨合并 6 步（比较 + 逐颗落槽 + 写回）→ 共 12 步
    expect(lesson.steps).toHaveLength(12);
    expect(lesson.steps.map((step) => step.code.cpp)).toEqual([13, 15, 15, 18, 18, 4, 6, 6, 5, 5, 9, 10]);
    expect(lesson.steps.map((step) => step.code.py)).toEqual([1, 4, 4, 7, 7, 12, 16, 16, 14, 14, 18, 19]);
    for (const step of lesson.steps) {
      expect(lesson.code.cpp[step.code.cpp - 1].trim()).not.toMatch(/^[{}]$/);
      expect(lesson.code.py[step.code.py - 1].trim()).not.toMatch(/^[{}]$/);
    }
    const groups = (lesson.steps[2].scene as SortingSceneState).groups;
    expect(groups?.map((g) => [g.start, g.end])).toEqual([
      [0, 1],
      [2, 2],
      [3, 4],
      [5, 5],
    ]);
  });

  it('animates the final merge pick-by-pick into the tmp tray, ending fully settled', () => {
    const lesson = chapter04.lessons[2];
    const scenes = lesson.steps.map((step) => step.scene as SortingSceneState);
    // 最终合并阶段：s6 摆好空槽 → s7..s11 逐颗落入 tmp → s12 写回主轨道全部归位
    expect(scenes[5].mergeTray).toEqual([]);
    expect(scenes[5].mergeTraySize).toBe(6);
    expect(scenes[5].compare).toEqual([0, 3]);
    expect(scenes[6].mergeTray?.map((item) => item.value)).toEqual([3]);
    expect(scenes[6].consumed).toEqual([3]);
    expect(scenes[6].pickFrom).toBe(3);
    expect(scenes[7].mergeTray?.map((item) => item.value)).toEqual([3, 9]);
    expect(scenes[8].mergeTray?.map((item) => item.value)).toEqual([3, 9, 27]);
    expect(scenes[9].mergeTray?.map((item) => item.value)).toEqual([3, 9, 27, 38, 43]);
    expect(scenes[10].mergeTray?.map((item) => item.value)).toEqual([3, 9, 27, 38, 43, 82]);
    expect(scenes[10].consumed).toHaveLength(6);
    expect(scenes[11].mergeTray).toBeUndefined();
    expect(scenes[11].values).toEqual([3, 9, 27, 38, 43, 82]);
    expect(scenes[11].settled).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('shows the exhausted merge half as done and removes its pointer/bridge', () => {
    const step = chapter04.lessons[2].steps[9];
    const scene = step.scene as SortingSceneState;
    expect(scene.compare).toBeNull();
    expect(scene.pointers).toEqual([{ label: 'j', index: 5, tone: 'warn' }]);
    expect(step.code).toEqual({ cpp: 5, py: 14 });
    const i = step.vars.find((item) => item.label === 'i')?.value;
    expect(pickLangText(i, 'zh')).toBe('3（左半取尽）');
    expect(pickLangText(i, 'en')).toBe('3 (left done)');
  });

  it('highlights comparisons for no-swap bubble steps and key writes for insertion steps', () => {
    const bubble = chapter04.lessons[0];
    for (const index of [2, 4]) {
      expect(bubble.steps[index].code).toEqual({ cpp: 6, py: 6 });
      expect(bubble.code.cpp[bubble.steps[index].code.cpp - 1]).toContain('if (a[j] > a[j + 1])');
      expect(bubble.code.py[bubble.steps[index].code.py - 1]).toContain('if a[j] > a[j + 1]');
    }
    const insertion = chapter04.lessons[1];
    for (const index of [2, 6]) {
      expect(insertion.steps[index].code).toEqual({ cpp: 10, py: 8 });
      expect(insertion.code.cpp[insertion.steps[index].code.cpp - 1]).toContain('a[j + 1] = key');
      expect(insertion.code.py[insertion.steps[index].code.py - 1]).toContain('a[j + 1] = key');
    }
    for (const step of insertion.steps) {
      const scene = step.scene as SortingSceneState;
      if (scene.holeIndex !== undefined) expect(scene.ordered ?? []).not.toContain(scene.holeIndex);
    }
  });

  it('names the right swapped values and average/worst space in quick sort', () => {
    const lesson = chapter04.lessons[3];
    expect(lesson.steps[4].title.zh).toContain('交换 4 与 1');
    expect(lesson.steps[4].title.zh).not.toContain('交换 5 与 1');
    expect(lesson.complexity.space).toContain('O(log n) avg');
    expect(lesson.complexity.space).toContain('O(n) worst');
  });

  it('uses powers of two below n and < 3n total writes in dynamic array analysis', () => {
    const lesson = chapter02.lessons[2];
    expect(lesson.steps[5].description.zh).toContain('所有小于 n 的 2 的幂之和');
    expect(lesson.steps[5].description.zh).toContain('< 3n');
    expect(lesson.steps[5].description.zh).not.toContain('n/2');
    expect(lesson.code.py.join('\n')).toContain('self.buf[self.size] = value');
  });

  it('separates ordered prefix / ordered runs from final settled positions', () => {
    for (const lesson of [chapter04.lessons[1], chapter04.lessons[2]]) {
      for (const step of lesson.steps.slice(0, -1)) {
        const scene = step.scene as SortingSceneState;
        expect(scene.settled?.length ?? 0, `${step.id} settled`).toBe(0);
        expect(scene.statusBadge, `${step.id} statusBadge`).toBeDefined();
      }
    }
  });

  it('marks only genuine ordered runs during merge sort split', () => {
    const step = chapter04.lessons[2].steps[2];
    const scene = step.scene as SortingSceneState;
    expect(scene.ordered).toEqual([2, 5]);
    expect(scene.statusBadge?.zh).toContain('局部有序 2 段');
    expect(scene.statusBadge?.zh).not.toContain('局部有序 4 段');
  });

  it('uses long long return type for countPairs', () => {
    expect(chapter01.lessons[3].code.cpp[0]).toContain('long long countPairs(');
  });

  it('states amortized O(1) for push in the stack summary', () => {
    expect(chapter03.lessons[0].steps[6].scene.caption?.zh).toContain('push 均摊 O(1)');
    expect(chapter03.lessons[0].takeaway.zh).toContain('push 为均摊 O(1)');
  });

  it('uses the correct modulo wraparound arithmetic in the circular queue lesson', () => {
    const step = chapter03.lessons[3].steps[0];
    expect(step.scene.caption?.zh).toBe('tail = 6 % 6 = 0：环上空间复活');
    expect(step.scene.caption?.en).not.toContain('(6 + 1) % 6');
    expect(chapter03.lessons[2].steps[6].code).toEqual({ cpp: 10, py: 11 });
  });
});
