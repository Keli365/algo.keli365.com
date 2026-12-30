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
import { ComplexityScene } from './scenes/ComplexityScene';
import { MemoryScene } from './scenes/MemoryScene';
import { SortingScene } from './scenes/SortingScene';
import { StackQueueScene } from './scenes/StackQueueScene';

export interface IsometricStageProps {
  lesson: Lesson;
  step: LessonStep;
  stepIndex: number;
  lang: Lang;
  /** 拖动滑块后的实时 n，供 StateInspector 同步显示。 */
  onNChange?: (n: number | null) => void;
}

export { workloadOps } from '../lib/complexityInspector';

export function IsometricStage({ lesson, step, stepIndex, lang, onNChange }: IsometricStageProps) {
  const t = getUI(lang);
  const workload =
    lesson.sceneKind === 'complexity' && step.scene.mode === 'workload'
      ? (step.scene as WorkloadSceneState)
      : null;

  // 工作量模式的交互式 n 滑动条：每一步先回到课程内置的 n，用户可随时拖动探索。
  const [nOverride, setNOverride] = useState<number | null>(null);
  useEffect(() => {
    setNOverride(null);
  }, [lesson.id, stepIndex]);
  useEffect(() => {
    onNChange?.(workload ? (nOverride ?? workload.n) : null);
  }, [workload, nOverride, onNChange]);

  const effectiveN = workload ? (nOverride ?? workload.n) : 16;

  let sceneNode: ReactNode = null;
  if (lesson.sceneKind === 'complexity') {
    sceneNode = (
      <ComplexityScene state={step.scene as ComplexitySceneState} lang={lang} n={effectiveN} />
    );
  } else if (lesson.sceneKind === 'memory') {
    sceneNode = <MemoryScene state={step.scene as MemorySceneState} lang={lang} />;
  } else if (lesson.sceneKind === 'stackQueue') {
    sceneNode = <StackQueueScene state={step.scene as StackQueueSceneState} lang={lang} />;
  } else {
    sceneNode = <SortingScene state={step.scene as SortingSceneState} lang={lang} />;
  }

  const sceneTitle = {
    complexity: t.stage.sceneComplexity,
    memory: t.stage.sceneMemory,
    stackQueue: t.stage.sceneStackQueue,
    sorting: t.stage.sceneSorting,
  }[lesson.sceneKind];

  return (
    <section className="panel stage-card" aria-label={t.stage.title}>
      <header className="stage-toolbar">
        <div className="stage-toolbar__title">
          <span className="stage-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            {t.stage.eyebrow}
          </span>
          <span className="stage-title">
            {t.stage.title} <span className="stage-title__sep">/</span> {sceneTitle}
          </span>
        </div>
        {workload ? (
          <label className="n-control" title={t.stage.nHint}>
            <span className="n-control__label">{t.stage.nLabel}</span>
            <input
              type="range"
              className="n-control__range"
              min={2}
              max={32}
              step={1}
              value={effectiveN}
              onChange={(event) => setNOverride(Number(event.target.value))}
              aria-label={t.stage.nLabel}
            />
            <output className="n-control__value">n = {effectiveN}</output>
          </label>
        ) : null}
      </header>
      <div className="stage-canvas">{sceneNode}</div>
    </section>
  );
}
