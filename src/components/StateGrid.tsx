import { pickLangText } from '../data/helpers';
import { getUI } from '../data/ui';
import { deriveComplexityInspectorValues, type InspectorValue } from '../lib/complexityInspector';
import type { Lang, LessonStep, StateVar } from '../types/content';

export interface StateGridProps {
  step: LessonStep;
  prevStep: LessonStep | null;
  lang: Lang;
  /** 工作量模式下由滑块实时选择的 n；为空则使用步骤内置值。 */
  activeN?: number | null;
}

export interface StateCell {
  key: string;
  label: string;
  value: string;
  changed: boolean;
  tone?: StateVar['tone'];
}

function fmt(value: InspectorValue | undefined, lang: Lang, empty: string): string {
  if (value === undefined || value === null) return empty;
  return pickLangText(value, lang) || empty;
}

/**
 * 只取当前步骤最关键的变量（step.vars，通常 2–4 项）生成微条数据。
 * workload 模式下叠加 deriveComplexityInspectorValues 的实时值，拖动 n 滑块时同步联动。
 */
export function buildStateCells(
  step: LessonStep,
  prevStep: LessonStep | null,
  lang: Lang,
  activeN: number | null = null,
): StateCell[] {
  const t = getUI(lang);

  let liveValues: Record<string, InspectorValue> = {};
  if (activeN !== null && step.scene.mode === 'workload') {
    liveValues = deriveComplexityInspectorValues(step.scene, activeN, step.vars, step.metrics).liveValues;
  }

  return step.vars.map((item) => {
    const displayValue = liveValues[item.label] ?? item.value;
    const previous = prevStep?.vars.find((candidate) => candidate.label === item.label);
    const currentText = fmt(item.value, lang, t.inspector.empty);
    const previousText = previous ? fmt(previous.value, lang, t.inspector.empty) : null;
    return {
      key: `v-${item.label}`,
      label: item.label,
      value: fmt(displayValue, lang, t.inspector.empty),
      changed: prevStep !== null && previousText !== currentText,
      tone: item.tone,
    };
  });
}

/**
 * 极简变量微条：一行紧凑键值标签，仅关键变量；与上一步不同的项轻闪一次。
 * 某一步没有变量时不渲染空网格。
 */
export function StateGrid({ step, prevStep, lang, activeN = null }: StateGridProps) {
  const t = getUI(lang);
  const cells = buildStateCells(step, prevStep, lang, activeN);
  if (cells.length === 0) return null;

  return (
    <dl className="state-grid" aria-label={t.inspector.vars}>
      {cells.map((cell) => (
        <div
          key={`${step.id}-${cell.key}`}
          className={[
            'state-cell',
            cell.changed ? 'is-changed' : '',
            cell.tone && cell.tone !== 'default' ? `state-cell--${cell.tone}` : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <dt className="state-cell__label">{cell.label}</dt>
          <dd className="state-cell__value">{cell.value}</dd>
        </div>
      ))}
    </dl>
  );
}
