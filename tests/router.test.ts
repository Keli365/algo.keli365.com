import { describe, expect, it } from 'vitest';
import { chapters, plannedChapters, readyChapters } from '../src/data/chapters';
import {
  formatRouteHash,
  getAdjacentLessons,
  getDefaultRoute,
  locateLesson,
  parseRouteHash,
  resolveRoute,
} from '../src/lib/router';

const firstChapter = readyChapters[0];
const lastReadyChapter = readyChapters[readyChapters.length - 1];
const lastLessonIndex = lastReadyChapter.lessons.length;
const lastLessonRoute = { chapterSlug: lastReadyChapter.slug, lessonIndex: lastLessonIndex };

describe('parseRouteHash', () => {
  it('parses first lesson and every published lesson route', () => {
    expect(parseRouteHash(formatRouteHash({ chapterSlug: firstChapter.slug, lessonIndex: 1 }), chapters)).toEqual({
      chapterSlug: firstChapter.slug,
      lessonIndex: 1,
    });
    for (const chapter of readyChapters) {
      for (let i = 1; i <= chapter.lessons.length; i += 1) {
        expect(parseRouteHash(`#/${chapter.slug}/${i}`, chapters)).toEqual({
          chapterSlug: chapter.slug,
          lessonIndex: i,
        });
      }
    }
  });

  it('tolerates surrounding whitespace, leading zeros and trailing slashes', () => {
    expect(parseRouteHash(`  #/${firstChapter.slug}/0${firstChapter.lessons.length}  `, chapters)).toEqual({
      chapterSlug: firstChapter.slug,
      lessonIndex: firstChapter.lessons.length,
    });
    expect(parseRouteHash(`#/${readyChapters[1].slug}/2/`, chapters)).toEqual({
      chapterSlug: readyChapters[1].slug,
      lessonIndex: 2,
    });
  });

  it('rejects root, malformed, unknown, planned and out-of-range hashes', () => {
    const invalid = [
      '',
      '#',
      '#/',
      `${firstChapter.slug}/1`,
      `#/${firstChapter.slug}`,
      `#/${firstChapter.slug}/`,
      `#/${firstChapter.slug}/0`,
      `#/${firstChapter.slug}/${firstChapter.lessons.length + 1}`,
      `#/${firstChapter.slug}/-1`,
      `#/${firstChapter.slug}/abc`,
      `#/${firstChapter.slug}/1.5`,
      `#/${firstChapter.slug}/1/extra`,
      '#/unknown/1',
      `#/${plannedChapters[0].slug}/1`,
      `#/${firstChapter.slug.toUpperCase()}/1`,
      `#/${firstChapter.slug}/1?x=1`,
    ];
    for (const hash of invalid) {
      expect(parseRouteHash(hash, chapters), hash).toBeNull();
    }
  });
});

describe('formatRouteHash', () => {
  it('round-trips every published route', () => {
    for (const chapter of readyChapters) {
      for (let i = 1; i <= chapter.lessons.length; i += 1) {
        const route = { chapterSlug: chapter.slug, lessonIndex: i };
        expect(formatRouteHash(route)).toBe(`#/${chapter.slug}/${i}`);
        expect(parseRouteHash(formatRouteHash(route), chapters)).toEqual(route);
      }
    }
  });
});

describe('resolveRoute', () => {
  it('redirects the root hash to the first lesson', () => {
    for (const hash of ['', '#', '#/', '   #/   ']) {
      const resolved = resolveRoute(hash, chapters);
      expect(resolved.route).toEqual({ chapterSlug: firstChapter.slug, lessonIndex: 1 });
      expect(resolved.redirectHash).toBe(formatRouteHash({ chapterSlug: firstChapter.slug, lessonIndex: 1 }));
      expect(resolved.reason).toBe('root');
    }
  });

  it('accepts valid routes without a redirect', () => {
    const validRoute = { chapterSlug: readyChapters[1].slug, lessonIndex: readyChapters[1].lessons.length };
    const resolved = resolveRoute(formatRouteHash(validRoute), chapters);
    expect(resolved).toEqual({
      route: validRoute,
      redirectHash: null,
      reason: 'ok',
    });
  });

  it('gracefully falls back to the first lesson for invalid hashes', () => {
    for (const hash of [
      `#/nope/9`,
      `#/${plannedChapters[0].slug}/1`,
      `#/${firstChapter.slug}/${firstChapter.lessons.length + 99}`,
      `#/${firstChapter.slug}/x`,
      `#/${firstChapter.slug}/1/2`,
    ]) {
      const resolved = resolveRoute(hash, chapters);
      expect(resolved.route).toEqual(getDefaultRoute(chapters));
      expect(resolved.route).toEqual({ chapterSlug: firstChapter.slug, lessonIndex: 1 });
      expect(resolved.redirectHash).toBe(formatRouteHash({ chapterSlug: firstChapter.slug, lessonIndex: 1 }));
      expect(resolved.reason).toBe('invalid');
    }
  });
});

describe('locateLesson and adjacency', () => {
  it('locates every route to a chapter and lesson', () => {
    const midChapter = readyChapters[1];
    const midLessonIndex = midChapter.lessons.length;
    const located = locateLesson({ chapterSlug: midChapter.slug, lessonIndex: midLessonIndex }, chapters);
    expect(located?.chapter.slug).toBe(midChapter.slug);
    expect(located?.lesson.id).toBe(`${midChapter.slug}-${midLessonIndex}`);
    expect(located?.chapterIndex).toBe(chapters.findIndex((c) => c.slug === midChapter.slug));
    expect(located?.lessonIndex).toBe(midLessonIndex - 1);
    expect(locateLesson({ chapterSlug: plannedChapters[0].slug, lessonIndex: 1 }, chapters)).toBeNull();
    expect(
      locateLesson({ chapterSlug: firstChapter.slug, lessonIndex: firstChapter.lessons.length + 1 }, chapters),
    ).toBeNull();
  });

  it('walks across chapter boundaries and stops at both ends', () => {
    const firstRoute = { chapterSlug: firstChapter.slug, lessonIndex: 1 };
    expect(getAdjacentLessons(firstRoute, chapters)).toEqual({
      prev: null,
      next: { chapterSlug: firstChapter.slug, lessonIndex: 2 },
    });
    const firstChapterLast = { chapterSlug: firstChapter.slug, lessonIndex: firstChapter.lessons.length };
    expect(getAdjacentLessons(firstChapterLast, chapters)).toEqual({
      prev: { chapterSlug: firstChapter.slug, lessonIndex: firstChapter.lessons.length - 1 },
      next: { chapterSlug: readyChapters[1].slug, lessonIndex: 1 },
    });
    expect(getAdjacentLessons({ chapterSlug: readyChapters[1].slug, lessonIndex: 1 }, chapters)).toEqual({
      prev: firstChapterLast,
      next: { chapterSlug: readyChapters[1].slug, lessonIndex: 2 },
    });
    expect(getAdjacentLessons(lastLessonRoute, chapters)).toEqual({
      prev: { chapterSlug: lastReadyChapter.slug, lessonIndex: lastLessonIndex - 1 },
      next: null,
    });
    expect(getAdjacentLessons({ chapterSlug: 'missing', lessonIndex: 1 }, chapters)).toEqual({
      prev: null,
      next: null,
    });
  });
});
