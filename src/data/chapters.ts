import type { Chapter, Lesson } from '../types/content';
import { chapter01 } from './chapters/ch01-big-o';
import { chapter02 } from './chapters/ch02-memory-lists';
import { chapter03 } from './chapters/ch03-stacks-queues';
import { chapter04 } from './chapters/ch04-sorting';
import { roadmapChapters } from './roadmap';

/** 全部 14 章：前 4 章完整可交互，后 10 章为路线规划。 */
export const chapters: Chapter[] = [chapter01, chapter02, chapter03, chapter04, ...roadmapChapters];

export const readyChapters: Chapter[] = chapters.filter((chapter) => chapter.status === 'ready');

export const plannedChapters: Chapter[] = chapters.filter((chapter) => chapter.status === 'planned');

/** 全部已上线课时（按全站学习顺序）。 */
export const allLessons: Lesson[] = readyChapters.flatMap((chapter) => chapter.lessons);

export const totalLessons = allLessons.length;
