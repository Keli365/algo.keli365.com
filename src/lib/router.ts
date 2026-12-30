import type { Chapter, Lesson } from '../types/content';

/**
 * Hash 路由：
 *   #/                          → 自动跳转到第一课（big-o / 1）
 *   #/<chapterSlug>/<index>     → 章节内第 index 节课（1 起始），例如 #/big-o/1
 * 刷新不 404；非法路径统一回退到第一课并给出 redirectHash。
 */

export interface LessonRoute {
  chapterSlug: string;
  lessonIndex: number;
}

export type RouteReason = 'ok' | 'root' | 'invalid';

export interface ResolvedRoute {
  route: LessonRoute;
  /** 需要 replace 到规范 hash 时非空；合法路由为 null。 */
  redirectHash: string | null;
  reason: RouteReason;
  /** 非课程路由锚点（如 #main）：保留当前课而不重置。 */
  anchorOnly?: boolean;
}

/** 仅含 # 与锚点名的 hash（如 #main）不是课程路由，不触发回退。 */
export function isNonRouteHash(hash: string): boolean {
  const trimmed = hash.trim();
  return /^#[A-Za-z][A-Za-z0-9_-]*$/.test(trimmed);
}

export interface LocatedLesson {
  chapter: Chapter;
  lesson: Lesson;
  chapterIndex: number;
  lessonIndex: number;
}

export function formatRouteHash(route: LessonRoute): string {
  return `#/${route.chapterSlug}/${route.lessonIndex}`;
}

export function getDefaultRoute(chapters: readonly Chapter[]): LessonRoute {
  const first = chapters.find((chapter) => chapter.status === 'ready' && chapter.lessons.length > 0);
  if (!first) return { chapterSlug: 'big-o', lessonIndex: 1 };
  return { chapterSlug: first.slug, lessonIndex: 1 };
}

/** 严格解析 hash；非法输入返回 null。 */
export function parseRouteHash(hash: string, chapters: readonly Chapter[]): LessonRoute | null {
  const raw = hash.trim();
  if (!raw.startsWith('#')) return null;
  const path = raw.slice(1).replace(/^\/+|\/+$/g, '');
  if (!path) return null;
  const parts = path.split('/');
  if (parts.length !== 2) return null;
  const [slug, indexText] = parts;
  if (!/^\d+$/.test(indexText)) return null;
  const chapter = chapters.find(
    (item) => item.status === 'ready' && item.slug === slug && item.lessons.length > 0,
  );
  if (!chapter) return null;
  const index = Number(indexText);
  if (!Number.isInteger(index) || index < 1 || index > chapter.lessons.length) return null;
  return { chapterSlug: slug, lessonIndex: index };
}

export function resolveRoute(hash: string, chapters: readonly Chapter[]): ResolvedRoute {
  const fallback = getDefaultRoute(chapters);
  const trimmed = hash.trim();
  if (trimmed === '' || trimmed === '#' || trimmed === '#/') {
    return { route: fallback, redirectHash: formatRouteHash(fallback), reason: 'root' };
  }
  const parsed = parseRouteHash(trimmed, chapters);
  if (parsed) {
    return { route: parsed, redirectHash: null, reason: 'ok' };
  }
  if (isNonRouteHash(trimmed)) {
    return { route: fallback, redirectHash: null, reason: 'invalid', anchorOnly: true };
  }
  return { route: fallback, redirectHash: formatRouteHash(fallback), reason: 'invalid' };
}

export function locateLesson(
  route: LessonRoute,
  chapters: readonly Chapter[],
): LocatedLesson | null {
  const chapterIndex = chapters.findIndex(
    (chapter) => chapter.status === 'ready' && chapter.slug === route.chapterSlug,
  );
  if (chapterIndex < 0) return null;
  const chapter = chapters[chapterIndex];
  const lessonIndex = route.lessonIndex - 1;
  const lesson = chapter.lessons[lessonIndex];
  if (!lesson) return null;
  return { chapter, lesson, chapterIndex, lessonIndex };
}

export interface AdjacentLessons {
  prev: LessonRoute | null;
  next: LessonRoute | null;
}

/** 按全站课程顺序计算上一课 / 下一课（可跨章）。 */
export function getAdjacentLessons(
  route: LessonRoute,
  chapters: readonly Chapter[],
): AdjacentLessons {
  const flat: LessonRoute[] = [];
  for (const chapter of chapters) {
    if (chapter.status !== 'ready') continue;
    for (let i = 1; i <= chapter.lessons.length; i += 1) {
      flat.push({ chapterSlug: chapter.slug, lessonIndex: i });
    }
  }
  const position = flat.findIndex(
    (item) => item.chapterSlug === route.chapterSlug && item.lessonIndex === route.lessonIndex,
  );
  if (position < 0) return { prev: null, next: null };
  return {
    prev: position > 0 ? flat[position - 1] : null,
    next: position < flat.length - 1 ? flat[position + 1] : null,
  };
}
