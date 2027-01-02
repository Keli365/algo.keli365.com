import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { UIStrings } from '../data/ui';
import { tokenizeCodeLine } from '../lib/highlight';
import { prefersReducedMotion, readStoredCodeLang, writeStoredCodeLang, type CodeLang } from '../lib/storage';
import type { CodeSnippets, Lang, LessonStep } from '../types/content';

export interface CodePanelProps {
  code: CodeSnippets;
  step: Pick<LessonStep, 'code'>;
  filename?: string;
  action?: ReactNode;
  lang: Lang;
  t: UIStrings;
}

/**
 * 代码视图：高亮行与当前步骤精确同步，并自动平滑滚入视野；C++ / Python 切换持久化。
 */
export function CodePanel({ code, step, lang, t, filename, action }: CodePanelProps) {
  const [codeLang, setCodeLang] = useState<CodeLang>(() => readStoredCodeLang() ?? 'cpp');
  const bodyRef = useRef<HTMLDivElement>(null);
  const lines = code[codeLang];
  const activeLine = step.code[codeLang];
  const langName = codeLang === 'cpp' ? t.code.cpp : t.code.py;

  // 当前行变化 → 在代码容器内滚入视野（不触动页面滚动）。
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const target = body.querySelector<HTMLElement>(`[data-line="${activeLine}"]`);
    if (!target) return;
    if (filename && target.offsetTop >= body.scrollTop + 12 &&
        target.offsetTop + target.offsetHeight <= body.scrollTop + body.clientHeight - 12) return;
    const top = target.offsetTop - body.clientHeight / 2 + target.offsetHeight / 2;
    body.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }, [activeLine, codeLang, filename]);

  const chooseLanguage = (next: CodeLang) => {
    setCodeLang(next);
    writeStoredCodeLang(next);
  };

  return (
    <section className="code-panel" aria-label={t.code.title} role={filename ? "region" : "tabpanel"} id="panel-code" aria-labelledby={filename ? undefined : "tab-code"}>
      <header className="code-panel__head">
        {filename ? <>
          <span className="claw-dots" aria-hidden="true"><i /><i /><i /></span>
          <strong className="claw-file">{filename}.{codeLang}</strong>
        </> : <>
          <span className="line-badge" aria-live="polite">
            {t.code.currentLine} <b>L{activeLine}</b>
          </span>
          <span className="code-panel__langname">{codeLang === 'cpp' ? 'C++17' : 'Python 3'}</span>
        </>}
        <div className="segmented segmented--sm code-lang" role="group" aria-label={t.code.toggle}>
          <button type="button" className={`segmented__btn ${codeLang === 'cpp' ? 'is-active' : ''}`} aria-pressed={codeLang === 'cpp'} onClick={() => chooseLanguage('cpp')}>
            {t.code.cpp}
          </button>
          <button type="button" className={`segmented__btn ${codeLang === 'py' ? 'is-active' : ''}`} aria-pressed={codeLang === 'py'} onClick={() => chooseLanguage('py')}>
            {t.code.py}
          </button>
        </div>
        {action}
      </header>

      <div
        className="code-body"
        ref={bodyRef}
        tabIndex={0}
        role="region"
        aria-label={`${t.code.title} · ${langName}`}
      >
        <pre className="code-pre" style={filename ? { '--code-rows': lines.length } as CSSProperties : undefined}>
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
                    {tokens.length === 0
                      ? '\u00A0'
                      : tokens.map((token, tokenIndex) =>
                          token.cls === 'plain' ? (
                            <span key={tokenIndex}>{token.text}</span>
                          ) : (
                            <span key={tokenIndex} className={`tok-${token.cls}`}>
                              {token.text}
                            </span>
                          ),
                        )}
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      </div>
      {!filename && <p className="code-panel__foot">
        {lang === 'zh' ? `高亮行随步骤自动同步 · 第 ${activeLine} 行` : `Highlight follows the current step · line ${activeLine}`}
      </p>}
    </section>
  );
}
