import { afterEach, describe, expect, it, vi } from 'vitest';
import initScript from '../public/theme-init.js?raw';
import indexHtml from '../index.html?raw';
import {
  DEFAULT_THEME,
  STORAGE_KEYS,
  THEME_COLORS,
  resolveInitialTheme,
  systemPrefersDark,
  type Theme,
} from '../src/lib/storage';

/** 用最小假 DOM 真实执行首屏脚本，返回它落下的三处副作用。 */
function runInitScript(options: {
  stored?: string | null;
  prefers?: 'dark' | 'light' | null;
  noMatchMedia?: boolean;
  storageThrows?: boolean;
}): { theme: string; colorScheme: string; metaColor: string } {
  const root: { dataset: Record<string, string>; style: Record<string, string>; lang: string } = {
    dataset: {},
    style: {},
    lang: '',
  };
  const meta = {
    content: '',
    setAttribute(name: string, value: string) {
      if (name === 'content') this.content = value;
    },
  };
  const document = {
    documentElement: root,
    querySelector: (selector: string) => (selector === 'meta[name="theme-color"]' ? meta : null),
  };
  const probe = options.prefers ?? '\0';
  const window = options.noMatchMedia
    ? {}
    : { matchMedia: (query: string) => ({ matches: query.includes(probe) }) };
  const localStorage = {
    getItem(key: string): string | null {
      if (options.storageThrows) throw new Error('storage denied');
      return key === STORAGE_KEYS.theme ? (options.stored ?? null) : null;
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function('document', 'window', 'localStorage', initScript)(document, window, localStorage);
  return { theme: root.dataset.theme, colorScheme: root.style.colorScheme, metaColor: meta.content };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('initial theme resolution', () => {
  it('defaults to dark when nothing is stored and no system preference exists', () => {
    expect(DEFAULT_THEME).toBe('dark');
    expect(resolveInitialTheme(null, null)).toBe('dark');
  });

  it('uses dark regardless of system preference when nothing is stored', () => {
    expect(resolveInitialTheme(null, true)).toBe('dark');
    expect(resolveInitialTheme(null, false)).toBe('dark');
  });

  it('lets an explicit stored choice win over the system', () => {
    expect(resolveInitialTheme('light', true)).toBe('light');
    expect(resolveInitialTheme('dark', false)).toBe('dark');
  });

  it('ignores corrupted stored values', () => {
    expect(resolveInitialTheme('sepia' as never, false)).toBe('dark');
    expect(resolveInitialTheme(undefined as never, null)).toBe('dark');
  });
});

describe('systemPrefersDark (three-state)', () => {
  function matchMediaMatching(matches: (query: string) => boolean): void {
    vi.stubGlobal('window', { matchMedia: (query: string) => ({ matches: matches(query) }) });
  }

  it('returns true only when prefers-color-scheme: dark matches', () => {
    matchMediaMatching((query) => query.includes('dark'));
    expect(systemPrefersDark()).toBe(true);
  });

  it('returns false only when prefers-color-scheme: light matches', () => {
    matchMediaMatching((query) => query.includes('light'));
    expect(systemPrefersDark()).toBe(false);
  });

  it('returns null when neither media query matches', () => {
    matchMediaMatching(() => false);
    expect(systemPrefersDark()).toBeNull();
  });

  it('returns null without matchMedia or outside the browser', () => {
    vi.stubGlobal('window', {});
    expect(systemPrefersDark()).toBeNull();
    vi.stubGlobal('window', undefined);
    expect(systemPrefersDark()).toBeNull();
    expect(resolveInitialTheme(null, systemPrefersDark())).toBe(DEFAULT_THEME);
  });

  it('returns null when matchMedia throws (sandboxed / privacy modes)', () => {
    vi.stubGlobal('window', {
      matchMedia: (): never => {
        throw new Error('blocked');
      },
    });
    expect(systemPrefersDark()).toBeNull();
  });
});

describe('public/theme-init.js', () => {
  it('shares the same storage keys and dark default with the app', () => {
    expect(initScript).toContain(`localStorage.getItem('${STORAGE_KEYS.theme}')`);
    expect(initScript).toContain(`localStorage.getItem('${STORAGE_KEYS.lang}')`);
    expect(initScript).toContain("applyTheme('dark')");
  });

  it.each([
    { name: 'nothing stored, system prefers dark', options: { prefers: 'dark' }, expected: 'dark' },
    { name: 'nothing stored, system prefers light', options: { prefers: 'light' }, expected: 'dark' },
    { name: 'nothing stored, no system preference', options: { prefers: null }, expected: 'dark' },
    { name: 'stored light wins over dark system', options: { stored: 'light', prefers: 'dark' }, expected: 'light' },
    { name: 'stored dark wins over light system', options: { stored: 'dark', prefers: 'light' }, expected: 'dark' },
    { name: 'corrupted stored value falls back to default', options: { stored: 'sepia', prefers: 'light' }, expected: 'dark' },
    { name: 'no matchMedia falls back to dark', options: { noMatchMedia: true }, expected: 'dark' },
    { name: 'storage access denied falls back to dark', options: { storageThrows: true, prefers: 'light' }, expected: 'dark' },
  ] as const)('resolves exactly like resolveInitialTheme: $name', ({ options, expected }) => {
    const result = runInitScript(options);
    const stored = options.stored === 'light' || options.stored === 'dark' ? options.stored : null;
    // 沙箱里的偏好是 'dark' | 'light' | null，按 systemPrefersDark 的三态口径映射为 boolean | null
    const prefersDark: boolean | null =
      options.noMatchMedia || options.storageThrows ? null : options.prefers === 'dark' ? true : options.prefers === 'light' ? false : null;
    expect(result.theme).toBe(expected);
    expect(result.theme).toBe(resolveInitialTheme(stored, prefersDark));
    // data-theme、colorScheme、<meta name="theme-color"> 三处必须同步到同一主题
    expect(result.colorScheme).toBe(expected);
    expect(result.metaColor).toBe(THEME_COLORS[expected as Theme]);
  });

  it('syncs <meta name="theme-color"> to the resolved theme (no light-mode top-bar colour jump)', () => {
    expect(runInitScript({ stored: 'light' }).metaColor).toBe('#f8fafc');
    expect(runInitScript({ prefers: 'dark' }).metaColor).toBe('#0a1424');
    expect(runInitScript({ stored: 'dark', prefers: 'light' }).metaColor).toBe('#0a1424');
    expect(THEME_COLORS).toEqual({ dark: '#0a1424', light: '#f8fafc' });
  });

  it('ships a CSP-safe index.html: dark default, no inline script, no inline handlers', () => {
    expect(indexHtml).toContain('data-theme="dark"');
    expect(indexHtml).toContain(`<meta name="theme-color" content="${THEME_COLORS.dark}" />`);
    // 静态外链脚本必须在 meta 之后，首屏脚本才能通过 querySelector 找到它并同步颜色
    expect(indexHtml.indexOf('name="theme-color"')).toBeLessThan(indexHtml.indexOf('src="/theme-init.js"'));
    expect(indexHtml).not.toMatch(/<script(?![^>]*src=)/);
    expect(indexHtml).not.toMatch(/\son[a-z]+=/i);
    expect(indexHtml).toContain('src="/theme-init.js"');
    // 脚本本身也不得引入内联脚本 / 内联事件属性（CSP script-src 'self'）
    expect(initScript).not.toMatch(/\.innerHTML\s*=/);
  });
});
