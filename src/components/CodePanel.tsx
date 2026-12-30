import { useState } from 'react';
import type { UIStrings } from '../data/ui';
import { tokenizeCodeLine } from '../lib/highlight';
import { readStoredCodeLang, writeStoredCodeLang, type CodeLang } from '../lib/storage';
import type { CodeSnippets, Lang, LessonStep } from '../types/content';
import { IconCode } from './Icons';

export interface CodePanelProps {
  code: CodeSnippets;
  step: LessonStep;
  lang: Lang;
  t: UIStrings;
}

export function CodePanel({ code, step, lang, t }: CodePanelProps) {
  const [codeLang, setCodeLang] = useState<CodeLang>(() => readStoredCodeLang() ?? 'cpp');
  const lines = code[codeLang];
  const activeLine = step.code[codeLang];

  const chooseLanguage = (next: CodeLang) => {
    setCodeLang(next);
    writeStoredCodeLang(next);
  };

  return (
    <section className="panel code-panel" aria-label={t.code.title}>
      <header className="panel-head code-panel__head">
        <div className="panel-head__title">
          <span className="panel-icon" aria-hidden="true">
            <IconCode size={18} />
          </span>
          <div>
            <p className="eyebrow">{t.code.eyebrow}</p>
            <h2 className="panel-title">{t.code.title}</h2>
          </div>
        </div>
        <div className="code-panel__tools">
          <span className="line-badge" aria-live="polite">
            {t.code.currentLine} L{activeLine}
          </span>
          <div className="segmented" role="group" aria-label={t.code.toggle}>
            <button
              type="button"
              className={codeLang === 'cpp' ? 'is-active' : ''}
              aria-pressed={codeLang === 'cpp'}
              onClick={() => chooseLanguage('cpp')}
            >
              {t.code.cpp}
            </button>
            <button
              type="button"
              className={codeLang === 'py' ? 'is-active' : ''}
              aria-pressed={codeLang === 'py'}
              onClick={() => chooseLanguage('py')}
            >
              {t.code.py}
            </button>
          </div>
        </div>
      </header>

      <div className="code-body" tabIndex={0} role="region" aria-label={`${t.code.title} · ${codeLang === 'cpp' ? t.code.cpp : t.code.py}`}>
        <pre className="code-pre">
          <code>
            {lines.map((line, index) => {
              const lineNumber = index + 1;
              const active = lineNumber === activeLine;
              const tokens = tokenizeCodeLine(line, codeLang);
              return (
                <span
                  key={lineNumber}
                  className={`code-line ${active ? 'is-active' : ''}`}
                  data-line={lineNumber}
                >
                  <span className="code-line__no" aria-hidden="true">
                    {lineNumber}
                  </span>
                  <span className="code-line__text">
                    {tokens.length === 0 ? (
                      '\u00A0'
                    ) : (
                      tokens.map((token, tokenIndex) =>
                        token.cls === 'plain' ? (
                          <span key={tokenIndex}>{token.text}</span>
                        ) : (
                          <span key={tokenIndex} className={`tok-${token.cls}`}>
                            {token.text}
                          </span>
                        ),
                      )
                    )}
                    {active ? <span className="code-line__cursor" aria-hidden="true" /> : null}
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      </div>
      <footer className="code-panel__foot">
        <span>{lang === 'zh' ? `高亮行随步骤自动同步 · 第 ${activeLine} 行` : `Highlight follows the current step · line ${activeLine}`}</span>
        <span className="code-panel__lang">{codeLang === 'cpp' ? 'C++17' : 'Python 3'}</span>
      </footer>
    </section>
  );
}
