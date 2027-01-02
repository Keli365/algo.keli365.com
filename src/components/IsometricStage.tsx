import { useEffect, useState, type ReactNode } from 'react';
import { getUI } from '../data/ui';
import type { Lang, Lesson, LessonStep } from '../types/content';
import type {
  ComplexitySceneState,
  MemorySceneState,
  SortingSceneState,
  StackQueueSceneState,
  WorkloadSceneState,
} from '../types/scene';
import { complexityStageMeta, ComplexityScene, type StageMeta } from './scenes/ComplexityScene';
import { memoryStageMeta, MemoryScene } from './scenes/MemoryScene';
import { sortingStageMeta, SortingScene } from './scenes/SortingScene';
import { stackQueueStageMeta, StackQueueScene } from './scenes/StackQueueScene';

export interface IsometricStageProps {
  lesson: Lesson;
  step: LessonStep;
  stepIndex: number;
  lang: Lang;
  /** 右上角单行上下文提示（由 LessonWorkbench 通过 stageMeta 计算）。 */
  note: string | null;
  /** 拖动滑块后的实时 n，供左栏状态微格同步显示。 */
  onNChange?: (n: number | null) => void;
}

/** 统一计算舞台元信息：说明文字（进左栏）与右上角提示。 */
export function stageMeta(lesson: Lesson, step: LessonStep, lang: Lang, n: number): StageMeta {
  if (lesson.sceneKind === 'complexity') {
    return complexityStageMeta(step.scene as ComplexitySceneState, lang, n);
  }
  if (lesson.sceneKind === 'memory') return memoryStageMeta(step.scene as MemorySceneState, lang);
  if (lesson.sceneKind === 'stackQueue') return stackQueueStageMeta(step.scene as StackQueueSceneState, lang);
  return sortingStageMeta(step.scene as SortingSceneState, lang);
}

export function IsometricStage({ lesson, step, stepIndex, lang, note, onNChange }: IsometricStageProps) {
  const t = getUI(lang);
  const workload =
    lesson.sceneKind === 'complexity' && step.scene.mode === 'workload'
      ? (step.scene as WorkloadSceneState)
      : null;

  // 工作量模式的交互式 n 滑动条：每一步先回到课程内置的 n，用户可随时拖动探索。
  // 切步瞬间立刻作废旧覆盖值（渲染期同步重置，不靠 effect 晚一帧）；
  // 因此离开某一步后再回到旧步，旧的 n 也不会“复活”。
  const nKey = `${lesson.id}:${stepIndex}`;
  const [nOverride, setNOverride] = useState<{ key: string; value: number } | null>(null);
  if (nOverride && nOverride.key !== nKey) setNOverride(null);
  const overrideN = nOverride && nOverride.key === nKey ? nOverride.value : null;
  useEffect(() => {
    onNChange?.(workload ? overrideN ?? workload.n : null);
  }, [workload, overrideN, onNChange]);

  const effectiveN = workload ? overrideN ?? workload.n : 16;

  let sceneNode: ReactNode = null;
  if (lesson.sceneKind === 'complexity') {
    sceneNode = <ComplexityScene state={step.scene as ComplexitySceneState} lang={lang} n={effectiveN} />;
  } else if (lesson.sceneKind === 'memory') {
    sceneNode = <MemoryScene state={step.scene as MemorySceneState} lang={lang} />;
  } else if (lesson.sceneKind === 'stackQueue') {
    sceneNode = <StackQueueScene state={step.scene as StackQueueSceneState} lang={lang} />;
  } else {
    sceneNode = <SortingScene state={step.scene as SortingSceneState} lang={lang} stepIndex={stepIndex} />;
  }

  const sceneTitle = {
    complexity: t.stage.sceneComplexity,
    memory: t.stage.sceneMemory,
    stackQueue: t.stage.sceneStackQueue,
    sorting: t.stage.sceneSorting,
  }[lesson.sceneKind];

  return (
    <section className="stage" aria-label={`${t.stage.title} · ${sceneTitle}`} aria-live="off">
      <div className="stage-canvas" key={lesson.id}>
        {sceneNode}
      </div>
      {note ? <p className="stage-note">{note}</p> : null}
      {workload ? (
        <label className="stage-slider" title={t.stage.nHint}>
          <span className="stage-slider__label">{t.stage.nLabel}</span>
          <input
            type="range"
            className="stage-slider__range"
            min={2}
            max={32}
            step={1}
            value={effectiveN}
            onChange={(event) => setNOverride({ key: nKey, value: Number(event.target.value) })}
            aria-label={t.stage.nLabel}
          />
          <output className="stage-slider__value">n = {effectiveN}</output>
        </label>
      ) : null}
    </section>
  );
}
