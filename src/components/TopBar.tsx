import type { Ref } from 'react';
import type { UIStrings } from '../data/ui';
import type { Lang } from '../types/content';
import type { Theme } from '../lib/storage';
import { IconMoon, IconSun } from './Icons';
import { Logo } from './Logo';

export interface TopBarProps {
  lang: Lang;
  t: UIStrings;
  theme: Theme;
  completedCount: number;
  total: number;
  /** 顶栏目录按钮上的章节标签，例如 “01/16 · 时间复杂度与 Big-O”。 */
  catalogLabel: string;
  onToggleCatalog: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  catalogButtonRef?: Ref<HTMLButtonElement>;
}

/**
 * 48px 极简顶栏：左 = 品牌 + 目录按钮（M 键滑出抽屉），右 = 进度 + 中/EN + 主题。
 */
export function TopBar({
  lang,
  t,
  theme,
  completedCount,
  total,
  catalogLabel,
  onToggleCatalog,
  onToggleLang,
  onToggleTheme,
  catalogButtonRef,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar__left">
        <a className="brand brand--compact" href="#/" aria-label={t.nav.home}>
          <Logo size={26} />
          <span className="brand-name">{t.brand}</span>
        </a>
        <button
          ref={catalogButtonRef}
          type="button"
          className="catalog-btn"
          onClick={onToggleCatalog}
          aria-haspopup="dialog"
          aria-label={`${t.catalog.open} (${t.catalog.hotkey})`}
          title={`${t.catalog.open} (${t.catalog.hotkey})`}
        >
          <span className="catalog-btn__bar" aria-hidden="true" />
          <span className="catalog-btn__label">{catalogLabel}</span>
          <kbd className="catalog-btn__kbd">{t.catalog.hotkey}</kbd>
        </button>
      </div>
      <div className="topbar__right">
        <span className="progress-chip" title={t.nav.progress} aria-label={`${t.nav.progress} ${completedCount} / ${total}`}>
          <span className="progress-chip__bar" aria-hidden="true">
            <span className="progress-chip__fill" style={{ width: `${total > 0 ? (completedCount / total) * 100 : 0}%` }} />
          </span>
          <span className="progress-chip__text">
            {completedCount}/{total}
          </span>
        </span>
        <button
          type="button"
          className="icon-btn lang-btn"
          onClick={onToggleLang}
          aria-label={t.nav.langSwitch}
          title={t.nav.langSwitch}
          lang={lang === 'zh' ? 'en' : 'zh-CN'}
        >
          {lang === 'zh' ? 'EN' : 'ZH'}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? t.nav.themeToLight : t.nav.themeToDark}
          title={theme === 'dark' ? t.nav.themeToLight : t.nav.themeToDark}
        >
          {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
        </button>
      </div>
    </header>
  );
}
