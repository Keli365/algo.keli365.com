import type { Lang, LText } from '../types/content';

/** 取双语文本；普通字符串原样返回，便于语言无关的记号。 */

export function pickLangText(text: string | number | LText | undefined | null, lang: Lang): string {
  if (text === undefined || text === null) return '';
  if (typeof text === 'number') return Number.isNaN(text) ? '' : String(text);
  if (typeof text === 'string') return text;
  return text[lang] || text[lang === 'zh' ? 'en' : 'zh'];
}

export function L(zh: string, en: string): LText {
  return { zh, en };
}
