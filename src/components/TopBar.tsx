import type { Lang } from '../types/content';
import type { Theme } from '../lib/storage';
import type { UIStrings } from '../data/ui';
import { Logo } from './Logo';
import {
  IconChevronRight,
  IconMenu,
  IconMoon,
  IconSun,
} from './Icons';

export interface TopBarProps {
  lang: Lang;
  t: UIStrings;
  theme: Theme;
  completedCount: number;
  total: number;
  chapterTitle: string;
  lessonTitle: string;
  catalogOpen: boolean;
  onToggleCatalog: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  lang,
  t,
  theme,
  completedCount,
  total,
  chapterTitle,
  lessonTitle,
  catalogOpen,
  onToggleCatalog,
  onToggleLang,
  onToggleTheme,
}: TopBarProps) {
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? Math.min(1, Math.max(0, completedCount / total)) : 0;
  const progressText = `${t.nav.progress}: ${completedCount} / ${total}`;

  return (
    <header className="topbar">
      <div className="topbar__inner">
        <div className="topbar__left">
          <a className="brand" href="#/" aria-label={t.nav.home}>
            <Logo size={38} />
            <span className="brand__text">
              <span className="brand__name">{t.brand}</span>
              <span className="brand__tag">{t.brandTag}</span>
            </span>
          </a>
          <span className="topbar__divider" aria-hidden="true" />
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <span className="breadcrumb__chapter">{chapterTitle}</span>
            <IconChevronRight size={14} className="breadcrumb__sep" />
            <span className="breadcrumb__lesson">{lessonTitle}</span>
          </nav>
        </div>

        <div className="topbar__right">
          <div className="progress-pill" title={`${t.nav.progress}: ${completedCount} / ${total}`}>
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="progress-ring">
              <circle cx="11" cy="11" r={radius} className="progress-ring__track" />
              <circle
                cx="11"
                cy="11"
                r={radius}
                className="progress-ring__fill"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - ratio)}
                transform="rotate(-90 11 11)"
              />
            </svg>
            <span className="progress-pill__text" aria-label={progressText}>
              {completedCount} / {total}
            </span>
          </div>

          <button
            type="button"
            className="lang-toggle"
            onClick={onToggleLang}
            aria-label={t.nav.langSwitch}
            title={t.nav.langSwitch}
          >
            <span className={lang === 'zh' ? 'is-active' : ''}>中文</span>
            <span className="lang-toggle__sep" aria-hidden="true">
              /
            </span>
            <span className={lang === 'en' ? 'is-active' : ''}>EN</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? t.nav.themeToDark : t.nav.themeToLight}
            title={theme === 'light' ? t.nav.themeToDark : t.nav.themeToLight}
          >
            {theme === 'light' ? <IconMoon size={19} /> : <IconSun size={19} />}
          </button>

          <button
            type="button"
            className="icon-btn catalog-toggle"
            onClick={onToggleCatalog}
            aria-label={catalogOpen ? t.nav.catalogHide : t.nav.catalogShow}
            title={catalogOpen ? t.nav.catalogHide : t.nav.catalogShow}
            aria-expanded={catalogOpen}
            aria-controls="course-catalog"
          >
            <IconMenu size={19} />
          </button>
        </div>
      </div>
    </header>
  );
}
