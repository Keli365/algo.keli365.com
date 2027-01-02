import { formatTemplate, pickText, type UIStrings } from '../data/ui';
import { formatRouteHash } from '../lib/router';
import type { Chapter, Lang, Lesson } from '../types/content';
import { IconArrowLeft, IconArrowRight } from './Icons';
import type { AdjacentLesson } from './LessonWorkbench';

export interface LessonNavLinksProps {
  prev: AdjacentLesson | null;
  next: AdjacentLesson | null;
  lang: Lang;
  t: UIStrings;
  onNavigate: () => void;
}


/** 上一课 / 下一课：各占一行的纯文字链接。 */
export function LessonNavLinks({ prev, next, lang, t, onNavigate }: LessonNavLinksProps) {
  const meta = (entry: { chapter: Chapter; lesson: Lesson }) =>
    `${formatTemplate(t.lessonNav.chapter, { n: String(entry.chapter.number).padStart(2, '0') })} · ${formatTemplate(t.lessonNav.lesson, { n: entry.lesson.index })}`;
  return (
    <nav className="lesson-links" aria-label={t.lessonNav.prev + ' / ' + t.lessonNav.next}>
      {prev ? (
        <a className="lesson-link lesson-link--prev" href={formatRouteHash(prev.route)} onClick={onNavigate}>
          <IconArrowLeft size={14} />
          <span className="lesson-link__text">
            <span className="lesson-link__title">{pickText(prev.lesson.title, lang)}</span>
            <span className="lesson-link__meta">{meta(prev)}</span>
          </span>
        </a>
      ) : (
        <span className="lesson-link is-disabled">
          <IconArrowLeft size={14} />
          <span className="lesson-link__text">
            <span className="lesson-link__title">{t.lessonNav.first}</span>
          </span>
        </span>
      )}
      {next ? (
        <a className="lesson-link lesson-link--next" href={formatRouteHash(next.route)} onClick={onNavigate}>
          <span className="lesson-link__text">
            <span className="lesson-link__title">{pickText(next.lesson.title, lang)}</span>
            <span className="lesson-link__meta">{meta(next)}</span>
          </span>
          <IconArrowRight size={14} />
        </a>
      ) : (
        <span className="lesson-link is-disabled">
          <span className="lesson-link__text">
            <span className="lesson-link__title">{t.lessonNav.last}</span>
          </span>
          <IconArrowRight size={14} />
        </span>
      )}
    </nav>
  );
}
