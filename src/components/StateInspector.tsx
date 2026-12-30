import { pickLangText } from '../data/helpers';
import { getUI } from '../data/ui';
import { deriveComplexityInspectorValues, type InspectorValue } from '../lib/complexityInspector';
import type { Lang, Lesson, LessonStep, StepMetrics } from '../types/content';

export interface StateInspectorProps {
  lesson: Lesson;
  step: LessonStep;
  prevStep: LessonStep | null;
  lang: Lang;
  /** 工作量模式下由滑块实时选择的 n；为空则使用步骤内置值。 */
  activeN?: number | null;
}

type MetricKey = keyof StepMetrics;

export function StateInspector({ lesson, step, prevStep, lang, activeN = null }: StateInspectorProps) {
  const t = getUI(lang);

  let liveValues: Record<string, InspectorValue> = {};
  let liveMetrics: StepMetrics = step.metrics;
  if (activeN !== null && step.scene.mode === 'workload') {
    const derived = deriveComplexityInspectorValues(step.scene, activeN, step.vars, step.metrics);
    liveValues = derived.liveValues;
    liveMetrics = derived.metrics;
  }

  const metricDefs: Array<{ key: MetricKey; label: string; wide?: boolean }> = [
    { key: 'ops', label: t.inspector.ops },
  ];
  if (lesson.steps.some((item) => item.metrics.comparisons !== undefined)) {
    metricDefs.push({ key: 'comparisons', label: t.inspector.comparisons });
  }
  if (lesson.steps.some((item) => item.metrics.swaps !== undefined)) {
    metricDefs.push({ key: 'swaps', label: t.inspector.swaps });
  }
  if (lesson.steps.some((item) => item.metrics.memory !== undefined)) {
    metricDefs.push({ key: 'memory', label: t.inspector.memory, wide: true });
  }

  return (
    <section className="panel inspector" aria-label={t.inspector.title}>
      <div className="inspector__head">
        <div className="inspector__heading">
          <p className="eyebrow">{t.inspector.eyebrow}</p>
          <h2 className="inspector__title">{t.inspector.title}</h2>
        </div>
        <span className="inspector__hint">
          <span className="pulse-dot" aria-hidden="true" />
          {t.inspector.hint}
        </span>
      </div>

      <div className="inspector__body">
        <div className="metric-row">
          {metricDefs.map((metric) => {
            const value = liveValues[metric.key] ?? liveMetrics[metric.key];
            const prevValue = prevStep?.metrics[metric.key];
            const changed = prevStep !== null && value !== prevValue;
            return (
              <div
                key={`${step.id}-${metric.key}`}
                className={`metric ${metric.wide ? 'metric--wide' : ''} ${changed ? 'is-changed' : ''}`}
              >
                <span className="metric__label">{metric.label}</span>
                <span className="metric__value">
                  {value !== undefined ? pickLangText(value, lang) || t.inspector.empty : t.inspector.empty}
                </span>
              </div>
            );
          })}
        </div>

        <div className="var-row" aria-label={t.inspector.vars}>
          {step.vars.map((item, index) => {
            const displayValue = liveValues[item.label] ?? item.value;
            const previous = prevStep?.vars.find((candidate) => candidate.label === item.label);
            const changed = prevStep !== null && (!previous || previous.value !== displayValue);
            return (
              <div
                key={`${step.id}-${index}-${item.label}`}
                className={`var-pill ${changed ? 'is-changed' : ''} ${
                  item.tone && item.tone !== 'default' ? `var-pill--${item.tone}` : ''
                }`}
              >
                <span className="var-pill__label">{item.label}</span>
                <span className="var-pill__eq" aria-hidden="true">
                  =
                </span>
                <span className="var-pill__value">{pickLangText(displayValue, lang)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
