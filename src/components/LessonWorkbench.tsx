import { useCallback, useEffect, useMemo, useState } from 'react';
import type { UIStrings } from '../data/ui';
import type { LessonRoute } from '../lib/router';
import type { Chapter, Lang, Lesson } from '../types/content';
import { CodePanel } from './CodePanel';
import { ContentTabs, type ContentTab } from './ContentTabs';
import { IsometricStage, stageMeta } from './IsometricStage';
import { LessonHeader } from './LessonHeader';
import { LessonNavLinks } from './LessonNavLinks';
import { NarrationView } from './NarrationView';
import { QuizCard } from './QuizCard';
import { StepControls } from './StepControls';

export interface AdjacentLesson {
  route: LessonRoute;
  chapter: Chapter;
  lesson: Lesson;
}

export interface LessonWorkbenchProps {
  chapter: Chapter;
  lesson: Lesson;
  lang: Lang;
  t: UIStrings;
  completed: boolean;
  onComplete: (lessonId: string) => void;
  prev: AdjacentLesson | null;
  next: AdjacentLesson | null;
  onNavigate: () => void;
}

const BASE_STEP_MS = 2600;

/**
 * 单屏双栏工作台：左栏 = 头部 + 分段视图 + 内容 + 粘性播放控制；右栏 = 纯净舞台。
 * 桌面端整页锁定 100dvh 不滚动，各栏内部自行滚动。
 */
export function LessonWorkbench({
  chapter,
  lesson,
  lang,
  t,
  completed,
  onComplete,
  prev,
  next,
  onNavigate,
}: LessonWorkbenchProps) {
  const steps = lesson.steps;
  const maxIndex = steps.length - 1;
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState<ContentTab>('narration');
  const [activeN, setActiveN] = useState<number | null>(null);

  const safeIndex = Math.min(Math.max(stepIndex, 0), maxIndex);
  const step = steps[safeIndex];
  const prevStep = safeIndex > 0 ? steps[safeIndex - 1] : null;
  const sceneN = lesson.sceneKind === 'complexity' && step.scene.mode === 'workload' ? (activeN ?? step.scene.n) : 16;
  const meta = useMemo(() => stageMeta(lesson, step, lang, sceneN), [lesson, step, lang, sceneN]);

  useEffect(() => {
    document.title = `${lesson.title[lang]} · ${t.brand}`;
  }, [lesson.title, lang, t.brand]);

  useEffect(() => {
    setTab('narration');
  }, [lesson.id]);

  const goPrev = useCallback(() => {
    setPlaying(false);
    setStepIndex((current) => Math.max(0, current - 1));
  }, []);

  const goNext = useCallback(() => {
    setPlaying(false);
    setStepIndex((current) => Math.min(maxIndex, current + 1));
  }, [maxIndex]);

  const seek = useCallback(
    (index: number) => {
      setPlaying(false);
      setStepIndex(Math.min(maxIndex, Math.max(0, index)));
    },
    [maxIndex],
  );

  const reset = useCallback(() => {
    setPlaying(false);
    setStepIndex(0);
  }, []);

  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (stepIndex >= maxIndex) setStepIndex(0);
    setPlaying(true);
  }, [playing, stepIndex, maxIndex]);

  // 自动播放：每一步停留 2600ms / speed，走到最后一步自动停下。
  useEffect(() => {
    if (!playing) return;
    if (stepIndex >= maxIndex) {
      setPlaying(false);
      return;
    }
    const delay = BASE_STEP_MS / speed;
    const timer = window.setTimeout(() => {
      setStepIndex(stepIndex + 1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, speed, maxIndex]);

  // 键盘快捷键：焦点位于交互控件或按下组合键时一律不拦截，避免抢占原生控件交互。
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      // 事件目标不一定是 Element（如 document / window）：用 instanceof 而非真值判断防御。
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, button, a, [role="button"], [role="slider"], [role="tab"], [contenteditable]')
      ) {
        return;
      }
      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          goPrev();
          break;
        case 'ArrowRight':
          event.preventDefault();
          goNext();
          break;
        case ' ':
        case 'Spacebar':
          event.preventDefault();
          togglePlay();
          break;
        case 'r':
        case 'R':
          event.preventDefault();
          reset();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goPrev, goNext, togglePlay, reset]);

  return (
    <div className="workbench">
      <article className="pane pane-left" aria-label={lesson.title[lang]}>
        <LessonHeader chapter={chapter} lesson={lesson} lang={lang} t={t} completed={completed} />
        <ContentTabs tab={tab} quizDone={completed} t={t} onChange={setTab} />
        <div className={`pane-body ${tab === 'code' ? 'pane-body--code' : ''}`} key={tab}>
          {tab === 'narration' ? (
            <div role="tabpanel" id="panel-narration" aria-labelledby="tab-narration">
              <NarrationView
                lesson={lesson}
                step={step}
                stepIndex={safeIndex}
                prevStep={prevStep}
                lang={lang}
                t={t}
                caption={meta.caption}
                activeN={activeN}
                onQuizNudge={() => setTab('quiz')}
              />
            </div>
          ) : null}
          {tab === 'code' ? <CodePanel code={lesson.code} step={step} lang={lang} t={t} /> : null}
          {tab === 'quiz' ? <QuizCard lesson={lesson} lang={lang} t={t} completed={completed} onComplete={onComplete} /> : null}
        </div>
        <footer className="pane-foot">
          <StepControls
            stepIndex={safeIndex}
            total={steps.length}
            playing={playing}
            speed={speed}
            t={t}
            onPrev={goPrev}
            onNext={goNext}
            onTogglePlay={togglePlay}
            onReset={reset}
            onSeek={seek}
            onSpeedChange={setSpeed}
          />
          <LessonNavLinks prev={prev} next={next} lang={lang} t={t} onNavigate={onNavigate} />
        </footer>
      </article>

      <section className="pane pane-right" aria-label={t.stage.title}>
        <IsometricStage
          lesson={lesson}
          step={step}
          stepIndex={safeIndex}
          lang={lang}
          note={meta.note}
          onNChange={setActiveN}
        />
      </section>
    </div>
  );
}

