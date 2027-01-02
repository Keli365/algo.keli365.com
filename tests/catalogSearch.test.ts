import { describe, expect, it } from 'vitest';
import { chapters } from '../src/data/chapters';
import { chapter01 } from '../src/data/chapters/ch01-big-o';
import { L } from '../src/data/helpers';
import type { Chapter } from '../src/types/content';
import { filterCatalog, firstHitRoute, matchesQuery } from '../src/lib/catalogSearch';

describe('catalog search', () => {
  it('returns the full catalog for an empty query', () => {
    const result = filterCatalog(chapters, '   ', 'zh');
    expect(result.searching).toBe(false);
    expect(result.chapters).toHaveLength(chapters.length);
    expect(result.lessonCount).toBe(0);
  });

  it('matches lesson titles in Chinese and English, case-insensitively', () => {
    const zh = filterCatalog(chapters, '二分', 'zh');
    expect(zh.searching).toBe(true);
    expect(zh.lessonCount).toBeGreaterThan(0);
    expect(zh.chapters[0].lessons.some((lesson) => lesson.title.zh.includes('二分'))).toBe(true);

    const en = filterCatalog(chapters, 'BINARY', 'en');
    expect(en.lessonCount).toBeGreaterThan(0);
    expect(en.chapters[0].lessons.some((lesson) => lesson.title.en.toLowerCase().includes('binary'))).toBe(true);
  });

  it('matches chapter titles and surfaces every lesson of that chapter', () => {
    const result = filterCatalog(chapters, 'sorting', 'en');
    const sorting = result.chapters.find((hit) => hit.chapter.slug === 'sorting');
    expect(sorting?.chapterMatched).toBe(true);
    expect(sorting?.lessons).toHaveLength(4);
  });

  it('matches planned chapters by their plan items (not by chapter blurb)', () => {
    const planned: Chapter = {
      ...chapter01,
      slug: 'graphs',
      number: 6,
      status: 'planned',
      lessons: [],
      title: L('图', 'Graphs'),
      tagline: L('关系', 'Relations'),
      description: L('图的描述', 'Graph description'),
      plan: [
        L('拓扑排序与有向无环图', 'Topological sorting and directed acyclic graphs'),
        L('最短路', 'Shortest paths'),
      ],
    };
    const onlyPlan = filterCatalog([planned], 'topological', 'en');
    expect(onlyPlan.chapters).toHaveLength(1);
    expect(onlyPlan.chapters[0].chapterMatched).toBe(false);
    expect(onlyPlan.chapters[0].plan).toHaveLength(1);
    expect(onlyPlan.chapters[0].plan[0].en).toContain('Topological');
    // 章节整体命中时不再单独列规划项，规划中的章节不计入可上课数
    const broad = filterCatalog([planned], 'graph', 'en');
    expect(broad.chapters[0].chapterMatched).toBe(true);
    expect(broad.chapters[0].plan).toHaveLength(0);
    expect(broad.lessonCount).toBe(0);
    // 规划章节不提供回车直达路由
    expect(firstHitRoute(onlyPlan)).toBeNull();
  });

  it('returns nothing for gibberish and no first route', () => {
    const result = filterCatalog(chapters, 'zzzzqqq', 'zh');
    expect(result.chapters).toHaveLength(0);
    expect(firstHitRoute(result)).toBeNull();
  });

  it('exposes the first ready lesson route for Enter-to-open', () => {
    const result = filterCatalog(chapters, 'binary', 'en');
    const route = firstHitRoute(result);
    expect(route).toEqual({ chapterSlug: 'big-o', lessonIndex: expect.any(Number) });
  });

  it('requires every whitespace-separated term to match (AND semantics)', () => {
    expect(matchesQuery('binary search bounds', 'binary bounds')).toBe(true);
    expect(matchesQuery('binary search bounds', 'binary quicksort')).toBe(false);
    expect(matchesQuery('anything', '')).toBe(true);
  });
});
