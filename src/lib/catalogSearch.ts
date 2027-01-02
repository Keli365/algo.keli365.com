import type { Chapter, Lang, Lesson, LText } from '../types/content';
import type { LessonRoute } from './router';

/** 统一小写 + 去掉空白，便于中英文关键词的宽松匹配。 */
function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** 把关键词按空白拆分，每个关键词都必须命中才算匹配（AND 语义）。 */
export function matchesQuery(haystack: string, query: string): boolean {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (terms.length === 0) return true;
  const target = normalize(haystack);
  return terms.every((term) => target.includes(term));
}

export interface CatalogLessonHit {
  lesson: Lesson;
}

export interface CatalogChapterHit {
  chapter: Chapter;
  /** 章节自身（标题 / 简介）是否命中关键词。 */
  chapterMatched: boolean;
  lessons: Lesson[];
  /** 规划课时命中关键词（仅 planned 章节）。 */
  plan: LText[];
}

export interface CatalogFilter {
  chapters: CatalogChapterHit[];
  /** 命中的互动课总数（ready 章节且课标题 / 副标题命中，或章节命中）。 */
  lessonCount: number;
  /** 是否处于搜索状态（关键词非空）。 */
  searching: boolean;
}

/**
 * 目录抽屉搜索：按课标题 / 副标题 / 章节标题与简介（中英双语）过滤，
 * planned 章节则匹配其规划课时。空关键词返回完整目录。
 */
export function filterCatalog(
  chapters: readonly Chapter[],
  query: string,
  lang: Lang,
): CatalogFilter {
  const searching = normalize(query).length > 0;
  const result: CatalogChapterHit[] = [];
  let lessonCount = 0;

  for (const chapter of chapters) {
    if (!searching) {
      result.push({
        chapter,
        chapterMatched: false,
        lessons: chapter.status === 'ready' ? [...chapter.lessons] : [],
        plan: [],
      });
      continue;
    }
    const chapterText = [chapter.title.zh, chapter.title.en, chapter.tagline.zh, chapter.tagline.en, chapter.description.zh, chapter.description.en].join(' ');
    const chapterMatched = matchesQuery(chapterText, query);
    const lessons: Lesson[] = chapterMatched
      ? [...chapter.lessons]
      : chapter.lessons.filter((lesson) =>
          matchesQuery([lesson.title.zh, lesson.title.en, lesson.subtitle.zh, lesson.subtitle.en, lang === 'zh' ? lesson.title.zh : lesson.title.en].join(' '), query),
        );
    const plan = chapter.status === 'planned' && !chapterMatched ? chapter.plan.filter((item) => matchesQuery(`${item.zh} ${item.en}`, query)) : [];
    if (chapterMatched || lessons.length > 0 || plan.length > 0) {
      result.push({ chapter, chapterMatched, lessons, plan });
      lessonCount += lessons.length;
    }
  }

  return { chapters: result, lessonCount, searching };
}

/** 第一条可跳转的课程路由（供搜索框回车直接打开）。 */
export function firstHitRoute(filter: CatalogFilter): LessonRoute | null {
  for (const hit of filter.chapters) {
    if (hit.chapter.status === 'ready' && hit.lessons.length > 0) {
      return { chapterSlug: hit.chapter.slug, lessonIndex: hit.lessons[0].index };
    }
  }
  return null;
}
