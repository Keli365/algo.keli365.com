import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { allLessons, chapters } from './data/chapters';
import { getUI } from './data/ui';
import {
  getAdjacentLessons,
  isNonRouteHash,
  locateLesson,
  resolveRoute,
  type LessonRoute,
} from './lib/router';
import {
  readProgress,
  readStoredLang,
  readStoredTheme,
  writeProgress,
  writeStoredLang,
  writeStoredTheme,
  type Theme,
} from './lib/storage';
import type { Lang } from './types/content';
import { LessonWorkbench, type AdjacentLesson } from './components/LessonWorkbench';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';

const DESKTOP_QUERY = '(min-width: 1024px)';
const MOBILE_QUERY = '(max-width: 1023px)';

function isDesktopViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches;
}

function readInitialTheme(): Theme {
  const stored = readStoredTheme();
  if (stored) return stored;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function readInitialLang(): Lang {
  return readStoredLang() === 'en' ? 'en' : 'zh';
}

function readInitialProgress(): Set<string> {
  const validIds = new Set(allLessons.map((lesson) => lesson.id));
  return new Set(readProgress().filter((id) => validIds.has(id)));
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const [lang, setLang] = useState<Lang>(readInitialLang);
  const [completed, setCompleted] = useState<Set<string>>(readInitialProgress);
  const [hash, setHash] = useState<string>(() => window.location.hash);
  const [catalogOpen, setCatalogOpen] = useState<boolean>(() => isDesktopViewport());
  const mainRef = useRef<HTMLElement>(null);
  const routeHashRef = useRef<string>(window.location.hash);
  const t = getUI(lang);

  /* ---------------- 路由：hash 驱动，前进 / 后退 / 刷新同步 ---------------- */
  useEffect(() => {
    const handleHashChange = () => {
      const nextHash = window.location.hash;
      // 非课程锚点（如 #main）只做焦点跳转，不覆盖当前课时与步骤。
      if (isNonRouteHash(nextHash)) return;
      routeHashRef.current = nextHash;
      setHash(nextHash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const resolved = useMemo(() => resolveRoute(hash, chapters), [hash]);

  useEffect(() => {
    if (resolved.redirectHash && window.location.hash !== resolved.redirectHash) {
      window.history.replaceState(null, '', resolved.redirectHash);
      routeHashRef.current = resolved.redirectHash;
      setHash(resolved.redirectHash);
    }
  }, [resolved]);

  const located = useMemo(() => {
    return (
      locateLesson(resolved.route, chapters) ?? {
        chapter: chapters[0],
        lesson: chapters[0].lessons[0],
        chapterIndex: 0,
        lessonIndex: 0,
      }
    );
  }, [resolved]);

  const { chapter, lesson } = located;

  const adjacent = useMemo(() => {
    const routes = getAdjacentLessons(resolved.route, chapters);
    const toEntry = (route: LessonRoute | null): AdjacentLesson | null => {
      if (!route) return null;
      const found = locateLesson(route, chapters);
      if (!found) return null;
      return { route, chapter: found.chapter, lesson: found.lesson };
    };
    return { prev: toEntry(routes.prev), next: toEntry(routes.next) };
  }, [resolved]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [lesson.id]);

  /* ---------------- 主题：显式选择写入 localStorage，否则跟随系统 ---------------- */
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f7f4ee' : '#0b0c0e');
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      if (!readStoredTheme()) setTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  /* ---------------- 响应式目录：桌面可收起侧栏，移动端为抽屉 ---------------- */
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setCatalogOpen(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const mobile = window.matchMedia(MOBILE_QUERY).matches;
    const shouldLock = catalogOpen && mobile;
    if (!shouldLock) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [catalogOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && catalogOpen && window.matchMedia(MOBILE_QUERY).matches) {
        setCatalogOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [catalogOpen]);

  /* ---------------- 进度与偏好 ---------------- */
  const markComplete = useCallback((lessonId: string) => {
    setCompleted((previous) => {
      if (previous.has(lessonId)) return previous;
      const next = new Set(previous);
      next.add(lessonId);
      writeProgress([...next]);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((previous) => {
      const next: Theme = previous === 'light' ? 'dark' : 'light';
      writeStoredTheme(next);
      return next;
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLang((previous) => {
      const next: Lang = previous === 'zh' ? 'en' : 'zh';
      writeStoredLang(next === 'en' ? 'en' : 'zh-CN');
      return next;
    });
  }, []);

  const closeCatalogOnMobile = useCallback(() => {
    if (!isDesktopViewport()) setCatalogOpen(false);
  }, []);

  const completedCount = useMemo(
    () => allLessons.filter((item) => completed.has(item.id)).length,
    [completed],
  );

  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
          // 同步清理地址栏中的锚点，避免 hashchange 干扰课程路由。
          if (window.location.hash !== routeHashRef.current) {
            window.history.replaceState(null, '', routeHashRef.current);
          }
        }}
      >
        {lang === 'zh' ? '跳到主要内容' : 'Skip to main content'}
      </a>
      <TopBar
        lang={lang}
        t={t}
        theme={theme}
        completedCount={completedCount}
        total={allLessons.length}
        chapterTitle={chapter.title[lang]}
        lessonTitle={lesson.title[lang]}
        catalogOpen={catalogOpen}
        onToggleCatalog={() => setCatalogOpen((previous) => !previous)}
        onToggleLang={toggleLang}
        onToggleTheme={toggleTheme}
      />

      <div className={`workspace ${catalogOpen ? 'catalog-open' : ''}`}>
        <Sidebar
          chapters={chapters}
          lang={lang}
          t={t}
          currentChapterSlug={chapter.slug}
          currentLessonIndex={lesson.index}
          completed={completed}
          completedCount={completedCount}
          total={allLessons.length}
          catalogOpen={catalogOpen}
          onClose={() => setCatalogOpen(false)}
          onNavigate={closeCatalogOnMobile}
        />

        {catalogOpen ? (
          <div
            className="catalog-backdrop"
            aria-hidden="true"
            onClick={() => setCatalogOpen(false)}
          />
        ) : null}

        <main className="workbench" id="main" ref={mainRef} tabIndex={-1}>
          <LessonWorkbench
            key={lesson.id}
            chapter={chapter}
            lesson={lesson}
            lang={lang}
            t={t}
            completed={completed.has(lesson.id)}
            onComplete={markComplete}
            prev={adjacent.prev}
            next={adjacent.next}
            onNavigate={closeCatalogOnMobile}
          />
        </main>
      </div>
    </div>
  );
}
