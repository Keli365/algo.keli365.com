import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  THEME_COLORS,
  readProgress,
  readStoredLang,
  readStoredTheme,
  resolveInitialTheme,
  writeProgress,
  writeStoredLang,
  writeStoredTheme,
  type Theme,
} from './lib/storage';
import type { Lang } from './types/content';
import { CatalogDrawer } from './components/CatalogDrawer';
import type { AdjacentLesson } from './components/LessonWorkbench';
import { TopBar } from './components/TopBar';

const ClawWorkbench = lazy(() => import('./components/ClawWorkbench'));

function readInitialTheme(): Theme {
  return resolveInitialTheme(readStoredTheme());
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
  const [catalogOpen, setCatalogOpen] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement>(null);
  const catalogButtonRef = useRef<HTMLButtonElement>(null);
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

  /* ---------------- 主题：显式选择写入 localStorage，默认深海蓝 ---------------- */
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = `${lesson.title[lang]} · ${t.brand}`;
  }, [lang, lesson.title, t.brand]);

  /* ---------------- 目录抽屉：M 键 / Esc / 遮罩关闭；关闭后焦点回到目录按钮 ---------------- */
  const closeCatalog = useCallback(() => {
    setCatalogOpen(false);
    catalogButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // 事件目标不一定是 Element（如 document / window），用 instanceof 而非真值判断防御。
      const target = event.target;
      const typing = target instanceof Element && target.closest('input, textarea, select, [contenteditable]');
      if (event.key === 'Escape' && catalogOpen) {
        event.preventDefault();
        closeCatalog();
        return;
      }
      if ((event.key === 'm' || event.key === 'M') && !typing && !event.shiftKey) {
        event.preventDefault();
        setCatalogOpen((previous) => !previous);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [catalogOpen, closeCatalog]);

  useEffect(() => {
    if (catalogOpen) {
      document.body.classList.add('is-locked');
    } else {
      document.body.classList.remove('is-locked');
    }
    return () => document.body.classList.remove('is-locked');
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

  /** 抽屉内选课跳转：关闭抽屉并把焦点移到主内容区（tabIndex=-1），避免焦点随 inert 掉落到 body。 */
  const closeCatalogOnNavigate = useCallback(() => {
    setCatalogOpen(false);
    mainRef.current?.focus({ preventScroll: true });
  }, []);

  const completedCount = useMemo(
    () => allLessons.filter((item) => completed.has(item.id)).length,
    [completed],
  );

  const activeLabel = lesson.title[lang].split(/[：:]/)[0];
  const catalogLabel = `${String(lesson.number).padStart(2, '0')}/${allLessons.length} · ${activeLabel}`;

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
        catalogLabel={catalogLabel}
        onToggleCatalog={() => setCatalogOpen((previous) => !previous)}
        onToggleLang={toggleLang}
        onToggleTheme={toggleTheme}
        catalogButtonRef={catalogButtonRef}
      />
      <main className="workbench-main" id="main" ref={mainRef} tabIndex={-1}>
        <Suspense fallback={<div role="status">{lesson.title[lang]}</div>}>
          <ClawWorkbench
            catalogOpen={catalogOpen}
            key={lesson.id}
            chapter={chapter}
            lesson={lesson}
            lang={lang}
            t={t}
            completed={completed.has(lesson.id)}
            onComplete={markComplete}
            prev={adjacent.prev}
            next={adjacent.next}
            onNavigate={closeCatalogOnNavigate}
          />
        </Suspense>
      </main>
      <CatalogDrawer
        open={catalogOpen}
        chapters={chapters}
        lang={lang}
        t={t}
        currentChapterSlug={chapter.slug}
        currentLessonIndex={lesson.index}
        completed={completed}
        completedCount={completedCount}
        total={allLessons.length}
        onClose={closeCatalog}
        onNavigate={closeCatalogOnNavigate}
      />
    </div>
  );
}
