import { useCallback, useEffect, useState } from 'react';
import { formatTemplate, pickText, type UIStrings } from '../data/ui';
import { totalLessons } from '../data/chapters';
import { formatRouteHash, type LessonRoute } from '../lib/router';
import type { Chapter, Lang, Lesson } from '../types/content';
import { CodePanel } from './CodePanel';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconLayers,
} from './Icons';
import { IsometricStage } from './IsometricStage';
import { NarrationCard } from './NarrationCard';
import { QuizCard } from './QuizCard';
import { StateInspector } from './StateInspector';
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
  const [activeN, setActiveN] = useState<number | null>(null);

  const safeIndex = Math.min(Math.max(stepIndex, 0), maxIndex);
  const step = steps[safeIndex];
  const prevStep = safeIndex > 0 ? steps[safeIndex - 1] : null;

  useEffect(() => {
    document.title = `${pickText(lesson.title, lang)} · Algo Lab`;
  }, [lesson.title, lang]);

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
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        target.closest(
          'input, textarea, select, button, a, [role="button"], [role="slider"], [contenteditable]',
        )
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
    <article className="lesson">
      <header className="lesson-header">
        <div className="lesson-header__main">
          <p className="eyebrow lesson-header__eyebrow">
            <span>{formatTemplate(t.lessonHeader.chapter, { n: String(chapter.number).padStart(2, '0') })}</span>
            <span className="eyebrow__dot" aria-hidden="true">
              ·
            </span>
            <span>{formatTemplate(t.lessonHeader.lesson, { n: String(lesson.index).padStart(2, '0') })}</span>
            <span className="eyebrow__dot" aria-hidden="true">
              ·
            </span>
            <span>{formatTemplate(t.lessonHeader.global, { n: lesson.number, total: totalLessons })}</span>
          </p>
          <h1 className="lesson-title">{pickText(lesson.title, lang)}</h1>
          <p className="lesson-subtitle">{pickText(lesson.subtitle, lang)}</p>
          <div className="lesson-badges">
            <span className="complexity-badge complexity-badge--time">
              <IconClock size={15} />
              <span className="complexity-badge__label">{t.lessonHeader.time}</span>
              <code>{lesson.complexity.time}</code>
            </span>
            <span className="complexity-badge complexity-badge--space">
              <IconLayers size={15} />
              <span className="complexity-badge__label">{t.lessonHeader.space}</span>
              <code>{lesson.complexity.space}</code>
            </span>
            {completed ? (
              <span className="done-badge">
                <IconCheck size={13} />
                {t.lessonHeader.completed}
              </span>
            ) : null}
          </div>
        </div>
        <div className="lesson-header__num" aria-hidden="true">
          {String(lesson.number).padStart(2, '0')}
        </div>
      </header>

      <IsometricStage
        lesson={lesson}
        step={step}
        stepIndex={safeIndex}
        lang={lang}
        onNChange={setActiveN}
      />

      <StateInspector
        lesson={lesson}
        step={step}
        prevStep={prevStep}
        lang={lang}
        activeN={activeN}
      />

      <section className="panel step-card" aria-label={t.narration.eyebrow}>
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
        <NarrationCard
          step={step}
          stepIndex={safeIndex}
          total={steps.length}
          lang={lang}
          t={t}
        />
      </section>

      <div className="lesson-bottom">
        <CodePanel code={lesson.code} step={step} lang={lang} t={t} />
        <aside className="lesson-side">
          <QuizCard
            lesson={lesson}
            lang={lang}
            t={t}
            completed={completed}
            onComplete={onComplete}
          />
          <div className="takeaway-card">
            <p className="eyebrow">{lang === 'zh' ? 'TAKEAWAY' : 'TAKEAWAY'}</p>
            <p className="takeaway-card__text">{pickText(lesson.takeaway, lang)}</p>
          </div>
        </aside>
      </div>

      <nav className="lesson-nav" aria-label={lang === 'zh' ? '上一课 / 下一课' : 'Previous / next lesson'}>
        {prev ? (
          <a
            className="lesson-nav__card lesson-nav__card--prev"
            href={formatRouteHash(prev.route)}
            onClick={onNavigate}
          >
            <span className="lesson-nav__dir">
              <IconArrowLeft size={16} />
              {t.lessonNav.prev}
            </span>
            <span className="lesson-nav__meta">
              {formatTemplate(t.lessonNav.chapter, { n: String(prev.chapter.number).padStart(2, '0') })}
              {' · '}
              {formatTemplate(t.lessonNav.lesson, { n: String(prev.lesson.index).padStart(2, '0') })}
            </span>
            <span className="lesson-nav__title">{pickText(prev.lesson.title, lang)}</span>
          </a>
        ) : (
          <span className="lesson-nav__card is-disabled">
            <span className="lesson-nav__dir">
              <IconArrowLeft size={16} />
              {t.lessonNav.prev}
            </span>
            <span className="lesson-nav__title">{t.lessonNav.first}</span>
          </span>
        )}

        {next ? (
          <a
            className="lesson-nav__card lesson-nav__card--next"
            href={formatRouteHash(next.route)}
            onClick={onNavigate}
          >
            <span className="lesson-nav__dir">
              {t.lessonNav.next}
              <IconArrowRight size={16} />
            </span>
            <span className="lesson-nav__meta">
              {formatTemplate(t.lessonNav.chapter, { n: String(next.chapter.number).padStart(2, '0') })}
              {' · '}
              {formatTemplate(t.lessonNav.lesson, { n: String(next.lesson.index).padStart(2, '0') })}
            </span>
            <span className="lesson-nav__title">{pickText(next.lesson.title, lang)}</span>
          </a>
        ) : (
          <span className="lesson-nav__card is-disabled">
            <span className="lesson-nav__dir">
              {t.lessonNav.next}
              <IconArrowRight size={16} />
            </span>
            <span className="lesson-nav__title">{t.lessonNav.last}</span>
          </span>
        )}
      </nav>

      <footer className="site-foot">
        <span>{t.footer.built}</span>
        <span className="site-foot__dot" aria-hidden="true">
          ·
        </span>
        <span>{t.footer.note}</span>
        <span className="site-foot__dot" aria-hidden="true">
          ·
        </span>
        <span>{t.footer.rights}</span>
      </footer>
    </article>
  );
}
