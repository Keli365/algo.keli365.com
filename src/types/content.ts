import type { SceneState } from './scene';

/** 界面与内容统一使用的内部语言代码（持久化时中文写作 zh-CN，英文写作 en）。 */
export type Lang = 'zh' | 'en';

/** 双语文本：所有面向学习者的内容都必须同时提供中文与英文。 */
export interface LText {
  zh: string;
  en: string;
}

/** 舞台色板：对应 CSS 中按主题定义的一组六面体明暗色（base 为舞台底板）。 */
export type IsoTone = 'accent' | 'info' | 'ok' | 'warn' | 'muted' | 'ink' | 'base';

export type SceneKind = 'complexity' | 'memory' | 'stackQueue' | 'sorting';

export interface CodeSnippets {
  /** C++ 源码，每个数组元素是一行（不含换行符）。 */
  cpp: string[];
  /** Python 源码，每个数组元素是一行（不含换行符）。 */
  py: string[];
}

export interface Quiz {
  question: LText;
  options: LText[];
  /** 正确选项的 0 起始下标。 */
  answer: number;
  explanation: LText;
}

export interface StepMetrics {
  ops: number;
  comparisons?: number;
  swaps?: number;
  /** 内存 / 空间描述；支持中英双语对象或语言无关记号。 */
  memory?: string | LText;
}

export interface StateVar {
  label: string;
  /** 关键变量值；支持中英双语对象或语言无关记号。 */
  value: string | LText;
  tone?: 'default' | 'accent' | 'ok' | 'warn' | 'info' | 'muted';
}

export interface LessonStep<S extends SceneState = SceneState> {
  id: string;
  title: LText;
  description: LText;
  insight: LText;
  /** 当前步骤高亮的源码行号（1 起始，分别对应 C++ 与 Python）。 */
  code: { cpp: number; py: number };
  metrics: StepMetrics;
  vars: StateVar[];
  scene: S;
}

export interface Lesson<S extends SceneState = SceneState> {
  /** 全局唯一 id，例如 big-o-1。 */
  id: string;
  /** 所属章节 slug，与 Chapter.slug 一致。 */
  slug: string;
  /** 章节内课号，1 起始。 */
  index: number;
  /** 全局课号，1 起始。 */
  number: number;
  title: LText;
  subtitle: LText;
  complexity: { time: string; space: string };
  sceneKind: SceneKind;
  code: CodeSnippets;
  steps: LessonStep<S>[];
  quiz: Quiz;
  takeaway: LText;
}

export interface Chapter {
  slug: string;
  number: number;
  title: LText;
  tagline: LText;
  description: LText;
  status: 'ready' | 'planned';
  /** ready 章节包含 4 节完整互动课；planned 章节为空数组。 */
  lessons: Lesson[];
  /** planned 章节的规划课时列表；ready 章节可为空。 */
  plan: LText[];
}
