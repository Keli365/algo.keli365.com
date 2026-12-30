import { pickText, type UIStrings } from '../data/ui';
import type { Lang, LessonStep } from '../types/content';
import { IconLightbulb } from './Icons';

export interface NarrationCardProps {
  step: LessonStep;
  stepIndex: number;
  total: number;
  lang: Lang;
  t: UIStrings;
}

export function NarrationCard({ step, stepIndex, total, lang, t }: NarrationCardProps) {
  return (
    <div className="narration" key={step.id}>
      <div className="narration__head">
        <span className="step-badge">
          {t.narration.eyebrow} {String(stepIndex + 1).padStart(2, '0')}
          <span className="step-badge__sep">/</span>
          {String(total).padStart(2, '0')}
        </span>
        <h3 className="narration__title">{pickText(step.title, lang)}</h3>
      </div>
      <p className="narration__desc">{pickText(step.description, lang)}</p>
      <div className="insight">
        <span className="insight__icon" aria-hidden="true">
          <IconLightbulb size={18} />
        </span>
        <div>
          <p className="insight__label">{t.narration.intuition}</p>
          <p className="insight__text">{pickText(step.insight, lang)}</p>
        </div>
      </div>
    </div>
  );
}
