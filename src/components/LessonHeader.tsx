import { formatTemplate, pickText, type UIStrings } from '../data/ui';
import type { Chapter, Lang, Lesson } from '../types/content';
import { IconCheck } from './Icons';

export interface LessonHeaderProps {
  chapter: Chapter;
  lesson: Lesson;
  lang: Lang;
  t: UIStrings;
  completed: boolean;
}

/**
 * 左栏极简头部：一行章节眉标 + 单行标题 + 一行等宽复杂度。
 */
export function LessonHeader({ chapter, lesson, lang, t, completed }: LessonHeaderProps) {
  return (
    <header className="lesson-head">
      <p className="lesson-head__eyebrow">
        <span className="lesson-head__num">{String(chapter.number).padStart(2, '0')}</span>
        <span className="lesson-head__sep" aria-hidden="true">·</span>
        <span>{pickText(chapter.title, lang)}</span>
        <span className="lesson-head__sep" aria-hidden="true">·</span>
        <span>{formatTemplate(t.lessonHeader.lesson, { n: lesson.index })}</span>
      </p>
      <h1 className="lesson-head__title" title={pickText(lesson.title, lang)}>
        {pickText(lesson.title, lang)}
      </h1>
      <p className="lesson-head__meta">
        <span>
          {t.lessonHeader.time} <code>{lesson.complexity.time}</code>
        </span>
        <span className="lesson-head__sep" aria-hidden="true">·</span>
        <span>
          {t.lessonHeader.space} <code>{lesson.complexity.space}</code>
        </span>
        {completed ? (
          <span className="lesson-head__done">
            <IconCheck size={12} />
            {t.lessonHeader.completed}
          </span>
        ) : null}
      </p>
    </header>
  );
}
