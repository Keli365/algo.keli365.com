import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NarrationView, narrationLead } from '../src/components/NarrationView';
import { StateGrid, buildStateCells } from '../src/components/StateGrid';
import { allLessons } from '../src/data/chapters';
import { pickLangText } from '../src/data/helpers';
import { getUI, pickText } from '../src/data/ui';
import type { Lesson, LessonStep } from '../src/types/content';

const lesson: Lesson = allLessons[0];
const firstStep = lesson.steps[0];
const lastStep = lesson.steps[lesson.steps.length - 1];
const noop = () => {};

function renderNarration(options: {
  step?: LessonStep;
  stepIndex?: number;
  lang?: 'zh' | 'en';
  caption?: string;
}): string {
  const lang = options.lang ?? 'zh';
  return renderToStaticMarkup(
    createElement(NarrationView, {
      lesson,
      step: options.step ?? firstStep,
      stepIndex: options.stepIndex ?? 0,
      prevStep: null,
      lang,
      t: getUI(lang),
      caption: options.caption ?? '实时一句话说明',
      activeN: null,
      onQuizNudge: noop,
    }),
  );
}

describe('narrationLead', () => {
  it('prefers the trimmed live caption as the one-line lead', () => {
    expect(narrationLead('  n = 8：实时说明  ', firstStep, 'zh')).toBe('n = 8：实时说明');
  });

  it('falls back to the step description when the caption is blank', () => {
    expect(narrationLead('', firstStep, 'zh')).toBe(pickText(firstStep.description, 'zh'));
    expect(narrationLead('   ', firstStep, 'en')).toBe(pickText(firstStep.description, 'en'));
  });
});

describe('NarrationView · 极致瘦身渲染', () => {
  it('renders step badge, title, one-line lead and key idea only once', () => {
    const html = renderNarration({ caption: 'n = 8：四种复杂度的工作量' });
    const total = String(lesson.steps.length).padStart(2, '0');
    expect(html).toContain('01');
    expect(html).toContain(`>${total}<`);
    expect(html).toContain(pickText(firstStep.title, 'zh'));
    expect(html).toContain('n = 8：四种复杂度的工作量');
    expect(html).toContain(pickText(firstStep.insight, 'zh'));
    expect(html).toContain('核心思想');
  });

  it('drops the duplicated description, stage caption box, takeaway and metric grid', () => {
    const html = renderNarration({ caption: 'n = 8：四种复杂度的工作量' });
    expect(html).not.toContain(pickText(firstStep.description, 'zh'));
    expect(html).not.toContain(pickText(lesson.takeaway, 'zh'));
    expect(html).not.toContain('带走一句话');
    expect(html).not.toContain('舞台');
    expect(html).not.toContain('narration__desc');
    expect(html).not.toContain('narration__caption');
    expect(html).not.toContain('takeaway');
    expect(html).not.toContain('state-grid--wide');
    // 只保留本步关键变量，不再铺 ops / comparisons / swaps / memory 大格。
    for (const item of firstStep.vars) expect(html).toContain(item.label);
    expect(html).not.toContain('>ops<');
  });

  it('falls back to the description when no caption is provided', () => {
    const html = renderNarration({ caption: '   ' });
    expect(html).toContain(pickText(firstStep.description, 'zh'));
  });

  it('shows the quiz nudge only on the last step', () => {
    expect(renderNarration({ stepIndex: 0 })).not.toContain('quiz-nudge');
    const last = renderNarration({ step: lastStep, stepIndex: lesson.steps.length - 1 });
    expect(last).toContain('quiz-nudge');
    expect(last).toContain('小测 →');
  });

  it('keeps English mode free of Chinese text', () => {
    const html = renderNarration({ lang: 'en', caption: 'Live caption for n = 8' });
    expect(html).toContain('Key idea');
    expect(html).not.toContain('核心思想');
    expect(html).not.toMatch(/[一-鿿]/);
  });
});

describe('StateGrid · 极简变量微条', () => {
  it('renders only the step vars as compact inline cells', () => {
    const html = renderToStaticMarkup(createElement(StateGrid, { step: firstStep, prevStep: null, lang: 'zh' }));
    expect(html).toContain('state-grid');
    for (const item of firstStep.vars) {
      expect(html).toContain(item.label);
      expect(html).toContain(pickLangText(item.value, 'zh'));
    }
    expect(html.match(/class="state-cell"/g)?.length).toBe(firstStep.vars.length);
  });

  it('overlays live workload values from the slider n', () => {
    const workloadStep = lesson.steps.find((step) => step.scene.mode === 'workload');
    if (!workloadStep) throw new Error('fixture missing');
    const cells = buildStateCells(workloadStep, null, 'zh', 8);
    const byLabel = new Map(cells.map((cell) => [cell.label, cell.value]));
    expect(byLabel.get('n')).toBe('8');
    expect(byLabel.get('O(n²)')).toBe('64');
    expect(cells).toHaveLength(workloadStep.vars.length);
  });

  it('renders nothing when a step has no vars', () => {
    const bare: LessonStep = { ...firstStep, vars: [] };
    expect(renderToStaticMarkup(createElement(StateGrid, { step: bare, prevStep: null, lang: 'zh' }))).toBe('');
  });
});
