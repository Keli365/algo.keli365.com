import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { formatTemplate, pickText, type UIStrings } from '../data/ui';
import { filterCatalog, firstHitRoute } from '../lib/catalogSearch';
import { formatRouteHash, type LessonRoute } from '../lib/router';
import type { Chapter, Lang } from '../types/content';
import { IconCheck, IconChevronDown, IconClose, IconSearch } from './Icons';
import { Logo } from './Logo';

export interface CatalogDrawerProps {
  open: boolean;
  chapters: Chapter[];
  lang: Lang;
  t: UIStrings;
  currentChapterSlug: string;
  currentLessonIndex: number;
  completed: Set<string>;
  completedCount: number;
  total: number;
  onClose: () => void;
  onNavigate: () => void;
}

/**
 * 滑出式目录抽屉：48px 顶栏 + 抽屉取代 308px 常驻侧栏，
 * 支持按标题 / 关键词快速跳课；桌面与移动端共用一套交互（M 键 / Esc / 点击遮罩）。
 */
export function CatalogDrawer({
  open,
  chapters,
  lang,
  t,
  currentChapterSlug,
  currentLessonIndex,
  completed,
  completedCount,
  total,
  onClose,
  onNavigate,
}: CatalogDrawerProps) {
  const [query, setQuery] = useState('');
  const [expandedPlan, setExpandedPlan] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const filter = useMemo(() => filterCatalog(chapters, query, lang), [chapters, query, lang]);
  const readyChapters = chapters.filter((chapter) => chapter.status === 'ready').length;
  const plannedChapters = chapters.length - readyChapters;

  // 打开时聚焦搜索框；关闭时清空关键词，下次打开即完整目录。
  useEffect(() => {
    if (open) {
      setQuery('');
      const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  // 焦点圈在抽屉内（简化版焦点陷阱）。
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      const route: LessonRoute | null = firstHitRoute(filter);
      if (route) {
        event.preventDefault();
        window.location.hash = formatRouteHash(route);
        onNavigate();
      }
    } else if (event.key === 'ArrowDown') {
      const firstLink = panelRef.current?.querySelector<HTMLElement>('.drawer-lesson__link');
      if (firstLink) {
        event.preventDefault();
        firstLink.focus();
      }
    }
  };

  const togglePlan = (slug: string) => {
    setExpandedPlan((previous) => {
      const next = new Set(previous);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'is-open' : ''}`}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className={`drawer ${open ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t.catalog.title}
        aria-hidden={!open}
        inert={!open}
      >
        <header className="drawer-head">
          <a className="brand" href="#/" onClick={onNavigate} aria-label={t.nav.home}>
            <Logo size={30} />
            <span className="brand-name">{t.brand}</span>
            <span className="brand-tag">{t.brandTag}</span>
          </a>
          <button
            type="button"
            className="icon-btn drawer-close"
            onClick={onClose}
            aria-label={t.catalog.close}
            title={`${t.catalog.close} (Esc)`}
          >
            <IconClose size={18} />
          </button>
        </header>

        <div className="drawer-search">
          <IconSearch size={16} className="drawer-search__icon" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            className="drawer-search__input"
            placeholder={t.catalog.searchPlaceholder}
            aria-label={t.catalog.searchLabel}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          {query ? (
            <button
              type="button"
              className="icon-btn drawer-search__clear"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={t.catalog.clearSearch}
            >
              <IconClose size={14} />
            </button>
          ) : (
            <kbd className="drawer-search__kbd">{t.catalog.hotkey}</kbd>
          )}
        </div>

        <p className="drawer-summary">
          {formatTemplate(t.catalog.summary, {
            readyChapters,
            readyLessons: total,
            totalChapters: chapters.length,
          })}
        </p>

        <nav className="drawer-list" aria-label={t.catalog.title}>
          {filter.chapters.length === 0 ? (
            <p className="drawer-empty">
              {filter.searching
                ? formatTemplate(t.catalog.noResults, { query })
                : t.catalog.noResultsShort}
            </p>
          ) : null}

          {filter.chapters.map(({ chapter, chapterMatched, lessons, plan }) => {
            const isReady = chapter.status === 'ready';
            const isCurrent = chapter.slug === currentChapterSlug;
            const doneCount = isReady ? chapter.lessons.filter((lesson) => completed.has(lesson.id)).length : 0;
            const planExpanded = expandedPlan.has(chapter.slug) || plan.length > 0;
            return (
              <section key={chapter.slug} className={`drawer-chapter ${isReady ? 'is-ready' : 'is-planned'}`}>
                <header className="drawer-chapter__head">
                  <span className="drawer-chapter__num">{String(chapter.number).padStart(2, '0')}</span>
                  <div className="drawer-chapter__text">
                    <h2 className="drawer-chapter__title">{pickText(chapter.title, lang)}</h2>
                    <p className="drawer-chapter__tagline">{pickText(chapter.tagline, lang)}</p>
                  </div>
                  {isReady ? (
                    <span className="drawer-chapter__progress" aria-label={t.catalog.chapterProgress}>
                      {doneCount}/{lessons.length || chapter.lessons.length}
                    </span>
                  ) : (
                    <span className="drawer-tag">{t.catalog.plannedTag}</span>
                  )}
                </header>

                {isReady ? (
                  <ul className="drawer-lessons">
                    {(chapterMatched && query ? chapter.lessons : lessons).map((lesson) => {
                      const active = isCurrent && lesson.index === currentLessonIndex;
                      const done = completed.has(lesson.id);
                      return (
                        <li key={lesson.id} className="drawer-lesson">
                          <a
                            href={formatRouteHash({ chapterSlug: chapter.slug, lessonIndex: lesson.index })}
                            className={`drawer-lesson__link ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                            aria-current={active ? 'page' : undefined}
                            onClick={onNavigate}
                          >
                            <span className="drawer-lesson__index">{String(lesson.index).padStart(2, '0')}</span>
                            <span className="drawer-lesson__text">
                              <span className="drawer-lesson__title">{pickText(lesson.title, lang)}</span>
                              <span className="drawer-lesson__sub">{pickText(lesson.subtitle, lang)}</span>
                            </span>
                            {done ? (
                              <span className="drawer-lesson__check" aria-label={t.catalog.completed}>
                                <IconCheck size={14} />
                              </span>
                            ) : null}
                            {active ? <span className="drawer-lesson__current">{t.catalog.currentLesson}</span> : null}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="drawer-plan">
                    <button
                      type="button"
                      className="drawer-plan__toggle"
                      onClick={() => togglePlan(chapter.slug)}
                      aria-expanded={planExpanded}
                    >
                      {planExpanded ? t.catalog.hidePlan : t.catalog.viewPlan}
                      <IconChevronDown size={14} className={planExpanded ? 'is-flipped' : ''} />
                    </button>
                    {planExpanded ? (
                      <ul className="drawer-plan__list">
                        {(plan.length > 0 ? plan : chapter.plan).map((item, index) => (
                          <li key={index}>{pickText(item, lang)}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )}
              </section>
            );
          })}
        </nav>

        <footer className="drawer-foot">
          <span>
            {t.catalog.completed} {completedCount} / {total}
          </span>
          <span className="drawer-foot__roadmap">{t.catalog.roadmapTitle}</span>
          <span>
            {readyChapters} + {plannedChapters}
          </span>
        </footer>
      </aside>
    </>
  );
}
