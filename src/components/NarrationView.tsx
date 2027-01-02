import type { UIStrings } from '../data/ui';
import { pickText } from '../data/ui';
import type { Lang, Lesson, LessonStep } from '../types/content';
import { StateGrid } from './StateGrid';

export interface NarrationViewProps {
  lesson: Lesson;
  step: LessonStep;
  stepIndex: number;
  prevStep: LessonStep | null;
  lang: Lang;
  t: UIStrings;
  /** 舞台当前步骤的说明文字（workload 滑块拖动时实时更新）。 */
  caption: string;
  activeN: number | null;
  onQuizNudge: () => void;
}

/** 本步“一句话怎么弄”：优先取舞台实时 caption（随 workload 滑块联动），为空时回退步骤描述。 */
export function narrationLead(caption: string, step: LessonStep, lang: Lang): string {
  const trimmed = caption.trim();
  return trimmed || pickText(step.description, lang).trim();
}

/**
 * 讲解视图（极致瘦身）：步号 + 短标题 → 一句话怎么弄 → 一句话核心思想 → 轻量变量行。
 * 仅在最后一步保留「小测 →」跳转；不再重复渲染长段描述、舞台字幕盒与每步总结。
 */
export function NarrationView({
  lesson,
  step,
  stepIndex,
  prevStep,
  lang,
  t,
  caption,
  activeN,
  onQuizNudge,
}: NarrationViewProps) {
  const total = lesson.steps.length;
  const lastStep = stepIndex >= total - 1;
  const lead = narrationLead(caption, step, lang);
  const insight = pickText(step.insight, lang);
  return (
    <div className="narration" key={step.id}>
      <div className="narration__head">
        <span className="step-badge">
          {String(stepIndex + 1).padStart(2, '0')}
          <span className="step-badge__sep">/</span>
          {String(total).padStart(2, '0')}
        </span>
        <h2 className="narration__title">{pickText(step.title, lang)}</h2>
      </div>

      {lead ? <p className="narration__lead">{lead}</p> : null}

      {insight ? (
        <div className="insight">
          <p className="insight__label">{t.narration.intuition}</p>
          <p className="insight__text">{insight}</p>
        </div>
      ) : null}

      <StateGrid step={step} prevStep={prevStep} lang={lang} activeN={activeN} />

      {lastStep ? (
        <button type="button" className="quiz-nudge" onClick={onQuizNudge}>
          {t.tabs.quiz} →
        </button>
      ) : null}
    </div>
  );
}
