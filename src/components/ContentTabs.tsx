import type { ReactNode } from 'react';
import type { UIStrings } from '../data/ui';
import { IconBookOpen, IconCode, IconHelp } from './Icons';

export type ContentTab = 'narration' | 'code' | 'quiz';

export const CONTENT_TABS: ContentTab[] = ['narration', 'code', 'quiz'];

export interface ContentTabsProps {
  tab: ContentTab;
  quizDone: boolean;
  t: UIStrings;
  onChange: (tab: ContentTab) => void;
}

/** 分段式内容视图切换：讲解 | 代码 | 小测。 */
export function ContentTabs({ tab, quizDone, t, onChange }: ContentTabsProps) {
  const labels: Record<ContentTab, string> = {
    narration: t.tabs.narration,
    code: t.tabs.code,
    quiz: quizDone ? t.tabs.quizDone : t.tabs.quiz,
  };
  const icons: Record<ContentTab, ReactNode> = {
    narration: <IconBookOpen size={14} />,
    code: <IconCode size={14} />,
    quiz: <IconHelp size={14} />,
  };
  return (
    <div className="segmented content-tabs" role="tablist" aria-label={t.tabs.ariaLabel}>
      {CONTENT_TABS.map((item) => (
        <button
          key={item}
          type="button"
          role="tab"
          className={`segmented__btn ${tab === item ? 'is-active' : ''}`}
          aria-selected={tab === item}
          aria-controls={`panel-${item}`}
          id={`tab-${item}`}
          onClick={() => onChange(item)}
        >
          {icons[item]}
          <span>{labels[item]}</span>
        </button>
      ))}
    </div>
  );
}
