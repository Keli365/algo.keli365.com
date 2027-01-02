/** localStorage 安全封装：键名固定，读写失败时静默降级。 */

export const STORAGE_KEYS = {
  theme: 'algolab:theme',
  lang: 'algolab:lang',
  progress: 'algolab:progress',
  codeLang: 'algolab:code-lang',
} as const;

export type Theme = 'light' | 'dark';
export type StoredLang = 'zh-CN' | 'en';
export type CodeLang = 'cpp' | 'py';

function safeGet(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    // 隐私模式或存储配额已满时忽略：功能仍可用，只是不持久化。
  }
}

export function readStoredTheme(): Theme | null {
  const value = safeGet(STORAGE_KEYS.theme);
  return value === 'light' || value === 'dark' ? value : null;
}

export function writeStoredTheme(theme: Theme): void {
  safeSet(STORAGE_KEYS.theme, theme);
}

export function readStoredLang(): StoredLang | null {
  const value = safeGet(STORAGE_KEYS.lang);
  if (value === 'en' || value === 'zh-CN') return value;
  return null;
}

export function writeStoredLang(lang: StoredLang): void {
  safeSet(STORAGE_KEYS.lang, lang);
}

export function readStoredCodeLang(): CodeLang | null {
  const value = safeGet(STORAGE_KEYS.codeLang);
  return value === 'cpp' || value === 'py' ? value : null;
}

export function writeStoredCodeLang(lang: CodeLang): void {
  safeSet(STORAGE_KEYS.codeLang, lang);
}

/** 读取已完成课时 id 列表；格式异常时返回空数组。 */
export function readProgress(): string[] {
  const raw = safeGet(STORAGE_KEYS.progress);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim().length > 0) seen.add(item);
    }
    return [...seen];
  } catch {
    return [];
  }
}

export function writeProgress(ids: readonly string[]): void {
  safeSet(STORAGE_KEYS.progress, JSON.stringify([...new Set(ids)]));
}

/** 判断是否应尊重系统的“减少动态效果”偏好。 */
export function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

/** 首次打开使用深海蓝，尊重已保存的手动选择。 */
export const DEFAULT_THEME: Theme = 'dark';

/** 与 `<meta name="theme-color">` 对应的顶栏颜色；`public/theme-init.js` 首屏同步使用同一组值。 */
export const THEME_COLORS: Record<Theme, string> = { dark: '#0a1424', light: '#f8fafc' };

/** 保留旧调用签名。系统浅色偏好不会覆盖工作台的默认深色。 */
export function resolveInitialTheme(stored: Theme | null, _systemPrefersDark?: boolean | null): Theme {
  return stored === 'light' || stored === 'dark' ? stored : DEFAULT_THEME;
}

/**
 * 系统主题偏好（三态）：匹配 `prefers-color-scheme: dark` → `true`；
 * 匹配 `prefers-color-scheme: light` → `false`；都不匹配 / 无 matchMedia / 非浏览器环境 → `null`（无偏好）。
 * 供需要单独检测系统偏好的视图使用。
 */
export function systemPrefersDark(): boolean | null {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return true;
    if (window.matchMedia('(prefers-color-scheme: light)').matches) return false;
    return null;
  } catch {
    return null;
  }
}
