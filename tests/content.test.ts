import { describe, expect, it } from 'vitest';
import {
  allLessons,
  chapters,
  plannedChapters,
  readyChapters,
  totalLessons,
} from '../src/data/chapters';
import { hexAddress, parseHexAddress } from '../src/lib/format';
import { formatTemplate, getUI } from '../src/data/ui';
import type { LText, Lesson, LessonStep, StateVar } from '../src/types/content';
import type {
  ArraySceneState,
  BinarySceneState,
  ComplexityKey,
  ComplexitySceneState,
  LinkedSceneState,
  LookupSceneState,
  MemorySceneState,
  QueueSceneState,
  ResizeSceneState,
  SceneState,
  SortingSceneState,
  StackQueueSceneState,
  StackSceneState,
  WorkloadSceneState,
} from '../src/types/scene';

const COMPLEXITY_KEYS: ComplexityKey[] = ['constant', 'log', 'linear', 'quadratic'];

function expectBilingual(text: LText | undefined, where: string): void {
  expect(text, `${where} missing`).toBeDefined();
  expect(typeof text?.zh, `${where}.zh type`).toBe('string');
  expect(typeof text?.en, `${where}.en type`).toBe('string');
  expect(text?.zh.trim().length, `${where}.zh empty`).toBeGreaterThan(0);
  expect(text?.en.trim().length, `${where}.en empty`).toBeGreaterThan(0);
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function expectNonEmptyText(value: string | { zh: string; en: string } | undefined, where: string): void {
  if (typeof value === 'string') {
    expect(value.trim().length, `${where} empty`).toBeGreaterThan(0);
    return;
  }
  expectBilingual(value, where);
}

function validateStateVars(vars: StateVar[], where: string): void {
  expect(Array.isArray(vars), `${where}.vars array`).toBe(true);
  expect(vars.length, `${where}.vars non-empty`).toBeGreaterThan(0);
  for (const [index, item] of vars.entries()) {
    expect(typeof item.label === 'string' && item.label.trim().length > 0, `${where}.vars[${index}].label`).toBe(true);
    expectNonEmptyText(item.value, `${where}.vars[${index}].value`);
  }
}

function validateWorkload(scene: WorkloadSceneState, where: string): void {
  expect(Number.isInteger(scene.n), `${where}.n integer`).toBe(true);
  expect(scene.n, `${where}.n >= 2`).toBeGreaterThanOrEqual(2);
  expect(scene.active.length, `${where}.active non-empty`).toBeGreaterThan(0);
  for (const key of scene.active) {
    expect(COMPLEXITY_KEYS, `${where}.active key ${key}`).toContain(key);
  }
}

function validateLookup(scene: LookupSceneState, where: string): void {
  expect(['direct', 'linear'], `${where}.variant`).toContain(scene.variant);
  expect(scene.items.length, `${where}.items`).toBeGreaterThan(0);
  for (const value of scene.items) expect(Number.isFinite(value), `${where}.items finite`).toBe(true);
  expect(scene.items, `${where}.target in items`).toContain(scene.target);
  if (scene.activeIndex !== null) {
    expect(inRange(scene.activeIndex, 0, scene.items.length - 1), `${where}.activeIndex`).toBe(true);
  }
  for (const index of scene.scanned) {
    expect(inRange(index, 0, scene.items.length - 1), `${where}.scanned index ${index}`).toBe(true);
  }
  if (scene.found) expect(scene.activeIndex, `${where}.found needs activeIndex`).not.toBeNull();
}

function validateBinary(scene: BinarySceneState, where: string): void {
  expect(scene.items.length, `${where}.items`).toBeGreaterThan(1);
  for (let i = 1; i < scene.items.length; i += 1) {
    expect(scene.items[i], `${where}.items sorted at ${i}`).toBeGreaterThanOrEqual(scene.items[i - 1]);
  }
  expect(inRange(scene.low, 0, scene.items.length - 1), `${where}.low`).toBe(true);
  expect(inRange(scene.high, 0, scene.items.length - 1), `${where}.high`).toBe(true);
  expect(scene.low, `${where}.low <= high`).toBeLessThanOrEqual(scene.high);
  if (scene.mid !== null) {
    expect(inRange(scene.mid, 0, scene.items.length - 1), `${where}.mid`).toBe(true);
  }
  for (const index of scene.discarded) {
    expect(inRange(index, 0, scene.items.length - 1), `${where}.discarded ${index}`).toBe(true);
  }
  if (scene.found) {
    expect(scene.mid, `${where}.found mid`).not.toBeNull();
    expect(scene.items[scene.mid as number], `${where}.found value`).toBe(scene.target);
  }
}

function validateArrayScene(scene: ArraySceneState, where: string): void {
  expect(scene.cells.length, `${where}.cells`).toBeGreaterThan(0);
  expect(scene.cells.length, `${where}.cells max`).toBeLessThanOrEqual(8);
  const size = scene.cellSize ?? 4;
  for (const [index, cell] of scene.cells.entries()) {
    expect(
      cell.value === null || typeof cell.value === 'number' || typeof cell.value === 'string',
      `${where}.cells[${index}].value`,
    ).toBe(true);
  }
  if (scene.activeIndex !== undefined && scene.activeIndex !== null) {
    expect(inRange(scene.activeIndex, 0, scene.cells.length - 1), `${where}.activeIndex`).toBe(true);
  }
  if (scene.formula) {
    const f = scene.formula;
    expect(parseHexAddress(f.address), `${where}.formula address hex`).toBeGreaterThan(0);
    expect(parseHexAddress(f.base), `${where}.formula base hex`).toBeGreaterThan(0);
    expect(f.address, `${where}.formula address`).toBe(hexAddress(f.base, f.index, f.size));
    expect(f.size, `${where}.formula size`).toBe(size);
    expect(f.index, `${where}.formula index`).toBe(scene.activeIndex);
  }
}

function validateResizeScene(scene: ResizeSceneState, where: string): void {
  expect(scene.oldValues.length, `${where}.oldValues`).toBe(4);
  expect(inRange(scene.copied, 0, scene.oldValues.length), `${where}.copied`).toBe(true);
  expect(['full', 'allocate', 'copy', 'release', 'write', 'done'], `${where}.phase`).toContain(scene.phase);
  if (scene.phase === 'full') {
    expect(scene.newValues.length, `${where}.full newValues`).toBe(0);
  } else {
    expect(scene.newValues.length, `${where}.newValues`).toBe(8);
  }
  for (let i = 0; i < scene.copied; i += 1) {
    expect(scene.newValues[i], `${where}.copied value ${i}`).toBe(scene.oldValues[i]);
  }
  if (scene.phase === 'write' || scene.phase === 'done') {
    expect(scene.newValues[4], `${where}.newValue slot`).toBe(scene.newValue ?? null);
  }
}

function validateLinkedScene(scene: LinkedSceneState, where: string): void {
  const ids = new Set<string>();
  for (const node of scene.nodes) {
    expect(ids.has(node.id), `${where}.duplicate node ${node.id}`).toBe(false);
    ids.add(node.id);
    expect(Number.isFinite(node.x) && Number.isFinite(node.y), `${where}.node coords`).toBe(true);
    expect(Number.isFinite(node.value), `${where}.node value`).toBe(true);
    expect(node.address.startsWith('0x'), `${where}.node address`).toBe(true);
  }
  for (const arrow of scene.arrows) {
    expect(ids.has(arrow.from), `${where}.arrow from ${arrow.from}`).toBe(true);
    if (arrow.to !== null) expect(ids.has(arrow.to), `${where}.arrow to ${arrow.to}`).toBe(true);
  }
  for (const pointer of scene.pointers) {
    expect(ids.has(pointer.nodeId), `${where}.pointer ${pointer.label}`).toBe(true);
  }
}

function validateStackScene(scene: StackSceneState, where: string): void {
  expect(['plain', 'brackets', 'calls'].includes(scene.variant ?? 'plain'), `${where}.variant`).toBe(true);
  for (const [index, item] of scene.items.entries()) {
    expect(item.label.trim().length, `${where}.items[${index}].label`).toBeGreaterThan(0);
  }
  if (scene.highlightIndex !== undefined && scene.highlightIndex !== null) {
    expect(inRange(scene.highlightIndex, 0, scene.items.length - 1), `${where}.highlightIndex`).toBe(true);
  }
  if (scene.tokens) {
    expect(scene.tokens.length, `${where}.tokens`).toBeGreaterThan(0);
    for (const token of scene.tokens) {
      expect(token.text.trim().length, `${where}.token text`).toBeGreaterThan(0);
    }
    if (scene.cursor !== undefined && scene.cursor !== null) {
      expect(inRange(scene.cursor, 0, scene.tokens.length - 1), `${where}.cursor`).toBe(true);
    }
  }
}

function validateQueueScene(scene: QueueSceneState, where: string): void {
  expect(scene.capacity, `${where}.capacity`).toBeGreaterThanOrEqual(2);
  expect(scene.slots.length, `${where}.slots length`).toBe(scene.capacity);
  if (scene.circular) {
    expect(inRange(scene.head, 0, scene.capacity - 1), `${where}.head`).toBe(true);
    expect(inRange(scene.tail, 0, scene.capacity - 1), `${where}.tail`).toBe(true);
  } else {
    expect(inRange(scene.head, 0, scene.capacity), `${where}.head`).toBe(true);
    expect(inRange(scene.tail, 0, scene.capacity), `${where}.tail`).toBe(true);
    expect(scene.head, `${where}.head <= tail`).toBeLessThanOrEqual(scene.tail);
  }
  if (scene.activeSlot !== undefined && scene.activeSlot !== null) {
    expect(inRange(scene.activeSlot, 0, scene.capacity - 1), `${where}.activeSlot`).toBe(true);
  }
  const allowed = ['head', 'tail', 'both', 'enqueue', 'dequeue', 'overflow', 'full', 'idle'];
  if (scene.highlight) expect(allowed, `${where}.highlight ${scene.highlight}`).toContain(scene.highlight);
  if (scene.incoming != null) expect(scene.incoming.trim().length, `${where}.incoming`).toBeGreaterThan(0);
}

function validateSortingScene(scene: SortingSceneState, where: string): void {
  expect(scene.values.length, `${where}.values`).toBeGreaterThan(1);
  for (const value of scene.values) expect(Number.isFinite(value), `${where}.values finite`).toBe(true);
  const max = scene.values.length - 1;
  for (const pointer of scene.pointers ?? []) {
    expect(inRange(pointer.index, 0, max), `${where}.pointer ${pointer.label}`).toBe(true);
    expect(pointer.label.trim().length, `${where}.pointer label`).toBeGreaterThan(0);
  }
  for (const pair of [scene.compare, scene.swap]) {
    if (pair) {
      expect(inRange(pair[0], 0, max) && inRange(pair[1], 0, max), `${where}.pair`).toBe(true);
    }
  }
  for (const index of scene.settled ?? []) {
    expect(inRange(index, 0, max), `${where}.settled ${index}`).toBe(true);
  }
  for (const index of scene.ordered ?? []) {
    expect(inRange(index, 0, max), `${where}.ordered ${index}`).toBe(true);
  }
  if (scene.statusBadge) expectBilingual(scene.statusBadge, `${where}.statusBadge`);
  if (scene.range) {
    expect(inRange(scene.range[0], 0, max) && inRange(scene.range[1], 0, max), `${where}.range`).toBe(true);
    expect(scene.range[0], `${where}.range order`).toBeLessThanOrEqual(scene.range[1]);
  }
  for (const group of scene.groups ?? []) {
    expect(inRange(group.start, 0, max) && inRange(group.end, 0, max), `${where}.group`).toBe(true);
    expect(group.start, `${where}.group order`).toBeLessThanOrEqual(group.end);
  }
  if (scene.pivot !== undefined && scene.pivot !== null) {
    expect(inRange(scene.pivot, 0, max), `${where}.pivot`).toBe(true);
  }
  if (scene.holeIndex !== undefined && scene.holeIndex !== null) {
    expect(inRange(scene.holeIndex, 0, max), `${where}.holeIndex`).toBe(true);
    expect(scene.ordered ?? [], `${where}.ordered excludes holeIndex`).not.toContain(scene.holeIndex);
    expect(scene.keyValue, `${where}.keyValue with hole`).not.toBeNull();
    expect(Number.isFinite(scene.keyValue), `${where}.keyValue finite`).toBe(true);
  }
  if (scene.mergeTray !== undefined) {
    expect(Array.isArray(scene.mergeTray), `${where}.mergeTray array`).toBe(true);
    for (const [index, item] of scene.mergeTray.entries()) {
      expect(Number.isFinite(item.value), `${where}.mergeTray[${index}].value`).toBe(true);
    }
  }
  if (scene.mergeTraySize !== undefined) {
    expect(Number.isInteger(scene.mergeTraySize), `${where}.mergeTraySize integer`).toBe(true);
    expect(scene.mergeTraySize, `${where}.mergeTraySize positive`).toBeGreaterThan(0);
    expect(scene.mergeTray?.length ?? 0, `${where}.mergeTray fits size`).toBeLessThanOrEqual(scene.mergeTraySize);
  }
  for (const index of scene.consumed ?? []) {
    expect(inRange(index, 0, max), `${where}.consumed ${index}`).toBe(true);
  }
  if (scene.pickFrom !== undefined && scene.pickFrom !== null) {
    expect(inRange(scene.pickFrom, 0, max), `${where}.pickFrom`).toBe(true);
  }
}

function validateScene(lesson: Lesson, scene: SceneState, where: string): void {
  switch (lesson.sceneKind) {
    case 'complexity': {
      const s = scene as ComplexitySceneState;
      expect(['workload', 'lookup', 'binary'], `${where}.scene mode`).toContain(s.mode);
      if (s.mode === 'workload') validateWorkload(s, where);
      else if (s.mode === 'lookup') validateLookup(s, where);
      else validateBinary(s, where);
      break;
    }
    case 'memory': {
      const s = scene as MemorySceneState;
      expect(['array', 'resize', 'linked'], `${where}.scene mode`).toContain(s.mode);
      if (s.mode === 'array') validateArrayScene(s, where);
      else if (s.mode === 'resize') validateResizeScene(s, where);
      else validateLinkedScene(s, where);
      break;
    }
    case 'stackQueue': {
      const s = scene as StackQueueSceneState;
      expect(['stack', 'queue'], `${where}.scene mode`).toContain(s.mode);
      if (s.mode === 'stack') validateStackScene(s, where);
      else validateQueueScene(s, where);
      break;
    }
    case 'sorting': {
      const s = scene as SortingSceneState;
      expect(s.mode, `${where}.scene mode`).toBe('sorting');
      validateSortingScene(s, where);
      break;
    }
    default:
      throw new Error(`${where}: unknown sceneKind`);
  }
}

function learnerText(value: unknown, key = '', lang: 'zh' | 'en' = 'zh'): string[] {
  if (typeof value === 'string') return ['code', 'cpp', 'py', 'id', 'slug'].includes(key) ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((item) => learnerText(item, key, lang));
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  if (typeof record.zh === 'string' && typeof record.en === 'string') return [record[lang] as string];
  return Object.entries(record).flatMap(([childKey, child]) => learnerText(child, childKey, lang));
}

/** 全站面向学习者的内容（章节、课程、步骤、变量、指标、徽章、测验与 UI 文案） bilingual 扫描。 */
function allLearnerContent(): Record<'zh' | 'en', string[]> {
  const collected = { zh: [] as string[], en: [] as string[] };
  for (const lang of ['zh', 'en'] as const) {
    for (const chapter of chapters) {
      collected[lang].push(...learnerText({ title: chapter.title, tagline: chapter.tagline, description: chapter.description, plan: chapter.plan }, '', lang));
      for (const lesson of chapter.lessons) {
        collected[lang].push(...learnerText({
          title: lesson.title,
          subtitle: lesson.subtitle,
          takeaway: lesson.takeaway,
          complexity: lesson.complexity,
          quiz: lesson.quiz,
        }, '', lang));
        for (const step of lesson.steps) {
          collected[lang].push(...learnerText(step, '', lang));
        }
      }
    }
    collected[lang].push(...learnerText(getUI(lang)));
  }
  return collected;
}

function validateStep(lesson: Lesson, step: LessonStep, where: string): void {
  expect(typeof step.id === 'string' && step.id.trim().length > 0, `${where}.id`).toBe(true);
  expectBilingual(step.title, `${where}.title`);
  expectBilingual(step.description, `${where}.description`);
  expectBilingual(step.insight, `${where}.insight`);

  expect(Number.isInteger(step.code.cpp), `${where}.code.cpp integer`).toBe(true);
  expect(Number.isInteger(step.code.py), `${where}.code.py integer`).toBe(true);
  expect(inRange(step.code.cpp, 1, lesson.code.cpp.length), `${where}.code.cpp ${step.code.cpp}`).toBe(true);
  expect(inRange(step.code.py, 1, lesson.code.py.length), `${where}.code.py ${step.code.py}`).toBe(true);
  for (const lang of ['cpp', 'py'] as const) {
    const target = (lesson.code[lang][step.code[lang] - 1] ?? '').trim();
    expect(target, `${where}.code.${lang} line ${step.code[lang]} must not be blank or a lone brace`).not.toBe('');
    expect(target, `${where}.code.${lang} line ${step.code[lang]} must not be a lone brace`).not.toMatch(/^[{}]$/);
  }

  expect(Number.isFinite(step.metrics.ops), `${where}.metrics.ops finite`).toBe(true);
  expect(step.metrics.ops, `${where}.metrics.ops >= 0`).toBeGreaterThanOrEqual(0);
  for (const key of ['comparisons', 'swaps'] as const) {
    const value = step.metrics[key];
    if (value !== undefined) {
      expect(Number.isFinite(value) && value >= 0, `${where}.metrics.${key}`).toBe(true);
    }
  }
  if (lesson.sceneKind === 'sorting') {
    expect(Number.isFinite(step.metrics.comparisons), `${where}.sorting comparisons`).toBe(true);
    expect(Number.isFinite(step.metrics.swaps), `${where}.sorting swaps`).toBe(true);
  }
  validateStateVars(step.vars, where);
  if (step.metrics.memory !== undefined) {
    expectNonEmptyText(step.metrics.memory, `${where}.metrics.memory`);
  }

  const scene = step.scene;
  const expectedMode = {
    complexity: ['workload', 'lookup', 'binary'],
    memory: ['array', 'resize', 'linked'],
    stackQueue: ['stack', 'queue'],
    sorting: ['sorting'],
  }[lesson.sceneKind];
  expect(expectedMode, `${where}.scene mode matches ${lesson.sceneKind}`).toContain(scene.mode);
  if ('caption' in scene && scene.caption) expectBilingual(scene.caption, `${where}.caption`);
  validateScene(lesson, scene, where);
}

describe('curriculum structure (derived dynamically from chapter data)', () => {
  it('has consistent chapter counts and lesson totals', () => {
    expect(chapters.length).toBe(readyChapters.length + plannedChapters.length);
    expect(readyChapters.length).toBeGreaterThan(0);
    expect(totalLessons).toBe(allLessons.length);
    expect(totalLessons).toBe(readyChapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0));
  });

  it('has unique slugs, sequential numbers and complete bilingual chapter metadata', () => {
    const slugs = new Set<string>();
    chapters.forEach((chapter, index) => {
      expect(chapter.number, `chapter[${index}].number`).toBe(index + 1);
      expect(chapter.slug).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(slugs.has(chapter.slug), `duplicate slug ${chapter.slug}`).toBe(false);
      slugs.add(chapter.slug);
      expectBilingual(chapter.title, `${chapter.slug}.title`);
      expectBilingual(chapter.tagline, `${chapter.slug}.tagline`);
      expectBilingual(chapter.description, `${chapter.slug}.description`);
      if (chapter.status === 'ready') {
        expect(chapter.lessons.length, `${chapter.slug}.lessons`).toBeGreaterThan(0);
        expect(chapter.plan).toHaveLength(0);
      } else {
        expect(chapter.lessons).toHaveLength(0);
        expect(chapter.plan.length, `${chapter.slug}.plan`).toBeGreaterThanOrEqual(3);
        for (const [i, item] of chapter.plan.entries()) {
          expectBilingual(item, `${chapter.slug}.plan[${i}]`);
        }
      }
    });
  });

  it('has lessons with unique ids and sequential numbering', () => {
    const ids = new Set<string>();
    let expectedNumber = 1;
    for (const chapter of readyChapters) {
      chapter.lessons.forEach((lesson, index) => {
        expect(lesson.slug, `${lesson.id}.slug`).toBe(chapter.slug);
        expect(lesson.index, `${lesson.id}.index`).toBe(index + 1);
        expect(lesson.number, `${lesson.id}.number`).toBe(expectedNumber);
        expectedNumber += 1;
        expect(ids.has(lesson.id), `duplicate lesson id ${lesson.id}`).toBe(false);
        ids.add(lesson.id);
        expect(lesson.id).toBe(`${chapter.slug}-${lesson.index}`);
      });
    }
    expect(ids.size).toBe(totalLessons);
  });
});

describe.each(allLessons.map((lesson) => [lesson.id, lesson] as const))('lesson %s', (_id, lesson) => {
  it('has complete bilingual lesson metadata, code snippets and quiz', () => {
    expectBilingual(lesson.title, `${lesson.id}.title`);
    expectBilingual(lesson.subtitle, `${lesson.id}.subtitle`);
    expectBilingual(lesson.takeaway, `${lesson.id}.takeaway`);
    expect(lesson.complexity.time.trim().length).toBeGreaterThan(0);
    expect(lesson.complexity.space.trim().length).toBeGreaterThan(0);

    for (const lang of ['cpp', 'py'] as const) {
      const lines = lesson.code[lang];
      expect(lines.length, `${lesson.id}.code.${lang}`).toBeGreaterThanOrEqual(5);
      for (const line of lines) expect(typeof line).toBe('string');
    }

    expectBilingual(lesson.quiz.question, `${lesson.id}.quiz.question`);
    expectBilingual(lesson.quiz.explanation, `${lesson.id}.quiz.explanation`);
    expect(lesson.quiz.options.length, `${lesson.id}.quiz.options`).toBeGreaterThanOrEqual(3);
    expect(lesson.quiz.options.length, `${lesson.id}.quiz.options`).toBeLessThanOrEqual(4);
    for (const [i, option] of lesson.quiz.options.entries()) {
      expectBilingual(option, `${lesson.id}.quiz.options[${i}]`);
    }
    expect(Number.isInteger(lesson.quiz.answer), `${lesson.id}.quiz.answer integer`).toBe(true);
    expect(inRange(lesson.quiz.answer, 0, lesson.quiz.options.length - 1), `${lesson.id}.quiz.answer range`).toBe(true);
  });

  it('has 5–12 valid, bilingual, scene-consistent steps', () => {
    expect(lesson.steps.length, `${lesson.id}.steps`).toBeGreaterThanOrEqual(5);
    expect(lesson.steps.length, `${lesson.id}.steps`).toBeLessThanOrEqual(12);
    const stepIds = new Set<string>();
    lesson.steps.forEach((step, index) => {
      expect(stepIds.has(step.id), `${lesson.id} duplicate step id ${step.id}`).toBe(false);
      stepIds.add(step.id);
      validateStep(lesson, step, `${lesson.id}.steps[${index}]`);
    });
  });
});

describe('scene coverage', () => {
  it('uses every declared scene renderer', () => {
    const counts = new Map<string, number>();
    for (const lesson of allLessons) {
      counts.set(lesson.sceneKind, (counts.get(lesson.sceneKind) ?? 0) + 1);
    }
    for (const kind of ['complexity', 'memory', 'stackQueue', 'sorting']) {
      expect(counts.get(kind), `sceneKind ${kind}`).toBeGreaterThan(0);
    }
    expect([...counts.values()].reduce((sum, n) => sum + n, 0)).toBe(totalLessons);
  });

  it('highlights a real statement on every step of every lesson (222 lines)', () => {
    const lessons = allLessons;
    const stepCount = lessons.reduce((sum, lesson) => sum + lesson.steps.length, 0);
    expect(stepCount).toBeGreaterThan(0);
    for (const lesson of lessons) {
      for (const step of lesson.steps) {
        for (const lang of ['cpp', 'py'] as const) {
          const target = (lesson.code[lang][step.code[lang] - 1] ?? '').trim();
          expect(target, `${lesson.id}/${step.id} ${lang}:${step.code[lang]}`).not.toBe('');
          expect(target, `${lesson.id}/${step.id} ${lang}:${step.code[lang]}`).not.toMatch(/^[{}]$/);
        }
      }
    }
  });

  it('never marks the insertion-sort hole as ordered', () => {
    for (const lesson of allLessons) {
      for (const step of lesson.steps) {
        const scene = step.scene;
        if (scene.mode !== 'sorting' || scene.holeIndex == null) continue;
        expect(scene.ordered ?? [], `${lesson.id}/${step.id} ordered excludes hole`).not.toContain(scene.holeIndex);
      }
    }
  });

  it('has no Chinese characters in English learner text and no English quantity phrases in Chinese text', () => {
    const untranslatedUnits = /\b\d+\s+(?:slots?|elements?|items?|steps?|copies|writes|moves|allocations?|nodes?)\b/i;
    const chinese = /[一-鿿]/;
    const content = allLearnerContent();
    for (const text of content.en) {
      expect(text, `en output: ${text}`).not.toMatch(chinese);
    }
    for (const text of content.zh) {
      expect(text, `zh output: ${text}`).not.toMatch(untranslatedUnits);
    }
  });

  it('keeps every sorting status badge count consistent with scene.ordered.length', () => {
    for (const lesson of allLessons) {
      for (const step of lesson.steps) {
        const scene = step.scene;
        if (scene.mode !== 'sorting' || !scene.statusBadge) continue;
        const en = scene.statusBadge.en;
        if (/^\d+ ordered runs?|^\d+ sorted singleton runs|ordered halves/i.test(en)) continue;
        const count = en.match(/ordered (?:prefix|runs?) (\d+)\s*\//i)?.[1];
        expect(Number(count), `${lesson.id}/${step.id} ${en}`).toBe(scene.ordered?.length ?? 0);
      }
    }
  });

  it('uses neutral interactive-stage copy in both languages', () => {
    expect(getUI('zh').stage.aria).toBe('交互算法舞台');
    expect(getUI('en').stage.aria).toBe('Interactive algorithm stage');
    expect(getUI('zh').footer.note).toContain('交互算法舞台');
    expect(getUI('en').footer.note).toContain('Interactive algorithm stage');
    for (const lang of ['zh', 'en'] as const) {
      expect(getUI(lang).stage.aria).not.toMatch(/等距|isometric|2\.5D/i);
      expect(getUI(lang).footer.note).not.toMatch(/等距|isometric|2\.5D/i);
    }
  });

  it('formats catalog chapter and lesson counts from actual data', () => {
    const summary = formatTemplate(getUI('zh').catalog.summary, {
      readyChapters: readyChapters.length,
      readyLessons: totalLessons,
      totalChapters: chapters.length,
    });
    expect(summary).toContain(`${readyChapters.length} 章`);
    expect(summary).toContain(`${totalLessons} 节互动课`);
    expect(summary).toContain(`${chapters.length} 章完整路线`);
    expect(summary).not.toMatch(/\{(?:readyChapters|readyLessons|totalChapters)\}/);
  });
});
