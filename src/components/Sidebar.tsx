import { useEffect, useState } from 'react';
import { formatTemplate } from '../data/ui';
import { formatRouteHash } from '../lib/router';
import type { Chapter, Lang } from '../types/content';
import type { UIStrings } from '../data/ui';
import { IconCheck, IconChevronDown, IconClose } from './Icons';

export interface SidebarProps {
  chapters: Chapter[];
  lang: Lang;
  t: UIStrings;
  currentChapterSlug: string;
  currentLessonIndex: number;
  completed: ReadonlySet<string>;
  completedCount: number;
  total: number;
  catalogOpen: boolean;
  onClose: () => void;
  onNavigate: () => void;
}

export function Sidebar({
  chapters,
  lang,
  t,
  currentChapterSlug,
  currentLessonIndex,
  completed,
  completedCount,
  total,
  catalogOpen,
  onClose,
  onNavigate,
}: SidebarProps) {
  const [expandedPlanned, setExpandedPlanned] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const handleChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  // 仅移动端收起抽屉时施加 inert / aria-hidden，桌面端常驻目录保持可访问。
  const hiddenDrawer = isMobile && !catalogOpen;
  const overall = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const liveChapters = chapters.filter((chapter) => chapter.status === 'ready');
  const plannedCount = chapters.filter((chapter) => chapter.status === 'planned').length;
  const readyCount = liveChapters.length;
  const totalChapterCount = chapters.length;
  const liveLessons = liveChapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
  const summaryTemplate = t.sidebar.summary;
  const counts = {
    readyChapters: readyCount,
    readyLessons: liveLessons,
    totalChapters: totalChapterCount,
    plannedChapters: plannedCount,
  };
  const summary = formatTemplate(summaryTemplate, counts);
  const roadmapNote = formatTemplate(t.sidebar.roadmapNote, counts);

  return (
    <aside
      id="course-catalog"
      className="catalog"
      aria-label={t.nav.catalog}
      aria-hidden={hiddenDrawer ? true : undefined}
      {...(hiddenDrawer ? { inert: true } : {})}
    >
      <div className="catalog__inner">
        <div className="catalog__head">
          <div>
            <p className="eyebrow">{t.sidebar.eyebrow}</p>
            <h2 className="catalog__title">{t.sidebar.title}</h2>
          </div>
          <button
            type="button"
            className="icon-btn catalog__close"
            onClick={onClose}
            aria-label={t.sidebar.close}
          >
            <IconClose size={18} />
          </button>
        </div>
        <p className="catalog__summary">{summary}</p>
        <div
          className="catalog__overall"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completedCount}
          aria-label={t.nav.progress}
        >
          <span className="catalog__overall-fill" style={{ width: `${overall}%` }} />
        </div>

        <ol className="chapter-list">
          {chapters.map((chapter) => {
            if (chapter.status === 'ready') {
              const doneInChapter = chapter.lessons.filter((lesson) => completed.has(lesson.id)).length;
              const isCurrentChapter = chapter.slug === currentChapterSlug;
              return (
                <li
                  key={chapter.slug}
                  className={`chapter chapter--ready ${isCurrentChapter ? 'is-current' : ''}`}
                >
                  <div className="chapter__head">
                    <span className="chapter__num">{String(chapter.number).padStart(2, '0')}</span>
                    <div className="chapter__meta">
                      <h3 className="chapter__title">{chapter.title[lang]}</h3>
                      <p className="chapter__tagline">{chapter.tagline[lang]}</p>
                    </div>
                    <span className="chapter__count" aria-label={t.sidebar.chapterProgress}>
                      {doneInChapter}/{chapter.lessons.length}
                    </span>
                  </div>
                  <ul className="lesson-list">
                    {chapter.lessons.map((lesson) => {
                      const active =
                        lesson.slug === currentChapterSlug && lesson.index === currentLessonIndex;
                      const done = completed.has(lesson.id);
                      return (
                        <li key={lesson.id}>
                          <a
                            href={formatRouteHash({
                              chapterSlug: lesson.slug,
                              lessonIndex: lesson.index,
                            })}
                            className={`lesson-link ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                            aria-current={active ? 'page' : undefined}
                            onClick={onNavigate}
                          >
                            <span className="lesson-link__num">
                              {String(lesson.index).padStart(2, '0')}
                            </span>
                            <span className="lesson-link__title">{lesson.title[lang]}</span>
                            {done ? (
                              <span className="lesson-link__check" title={t.sidebar.completed}>
                                <IconCheck size={12} />
                              </span>
                            ) : (
                              <span className="lesson-link__dot" aria-hidden="true" />
                            )}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            }

            const expanded = expandedPlanned === chapter.slug;
            return (
              <li
                key={chapter.slug}
                className={`chapter chapter--planned ${expanded ? 'is-expanded' : ''}`}
              >
                <button
                  type="button"
                  className="chapter__head chapter__head--button"
                  onClick={() => setExpandedPlanned(expanded ? null : chapter.slug)}
                  aria-expanded={expanded}
                  aria-controls={`chapter-plan-${chapter.slug}`}
                  title={expanded ? t.sidebar.hidePlan : t.sidebar.viewPlan}
                >
                  <span className="chapter__num">{String(chapter.number).padStart(2, '0')}</span>
                  <span className="chapter__meta">
                    <span className="chapter__title">{chapter.title[lang]}</span>
                    <span className="chapter__tagline">{chapter.tagline[lang]}</span>
                  </span>
                  <span className="chapter__soon">{t.sidebar.plannedTag}</span>
                  <IconChevronDown size={15} className="chapter__chevron" />
                </button>
                {expanded ? (
                  <div id={`chapter-plan-${chapter.slug}`} className="chapter-plan">
                    <p className="chapter-plan__desc">{chapter.description[lang]}</p>
                    <ol className="chapter-plan__list">
                      {chapter.plan.map((item, index) => (
                        <li key={index}>
                          <span className="chapter-plan__index">{index + 1}</span>
                          <span>{item[lang]}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="chapter-plan__note">{t.sidebar.plannedNote}</p>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        <p className="catalog__note">{roadmapNote}</p>
      </div>
    </aside>
  );
}
