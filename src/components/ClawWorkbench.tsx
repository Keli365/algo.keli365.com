import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { buildScript } from '../engine/claw';
import { advance, nextStep, prevStep, replay, seek, type Cursor } from '../engine/claw/timeline';
import { formatRouteHash } from '../lib/router';
import { prefersReducedMotion } from '../lib/storage';
import type { LessonWorkbenchProps } from './LessonWorkbench';
import { CodePanel } from './CodePanel';
import { QuizCard } from './QuizCard';
import { IconChevronLeft, IconChevronRight, IconPause, IconPlay, IconReset } from './Icons';
import { cellTone, drawClaws, readPalette } from './clawCanvas';
import { drawLab, labTone, rowName } from './labCanvas';

const speeds = [0.5, 1, 1.5, 2, 3];

export default function ClawWorkbench(props: LessonWorkbenchProps & { catalogOpen: boolean }) {
  const { lesson, lang, t, completed, onComplete, prev, next, onNavigate, catalogOpen } = props;
  const script = useMemo(() => buildScript(lesson.id), [lesson.id]);
  const { frames, id } = script;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [quiz, setQuiz] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef(replay());
  const draw = useRef<() => void>(() => {});
  const frame = frames[index];
  const last = frames.length - 1;
  const writes = id === 'sorting-2' || id === 'sorting-3';
  const metrics = 'metrics' in script
    ? script.metrics.map((label, i) => [label[lang], script.frames[index].counts[i]])
    : [[t.claw.compare, script.frames[index].comparisons], [writes ? t.claw.write : t.claw.swap, script.frames[index].changes]];
  const title = lesson.title[lang].split(/[：:]/)[0];

  // Canvas follows sub-frame time. React updates only on instruction boundaries.
  const show = useCallback((value: Cursor) => {
    const changed = cursor.current.index !== value.index;
    cursor.current = value;
    if (changed) setIndex(value.index);
    draw.current();
  }, []);
  const restart = useCallback(() => {
    setQuiz(false);
    show(replay());
    setPlaying(true);
  }, [show]);
  const toggle = useCallback(() => {
    if (cursor.current.index === last && cursor.current.progress === 1) restart();
    else {
      setQuiz(false);
      setPlaying(v => !v);
    }
  }, [last, restart]);
  const step = useCallback((direction: number) => {
    setPlaying(false);
    setQuiz(false);
    show((direction < 0 ? prevStep : nextStep)(frames, cursor.current));
  }, [frames, show]);

  useLayoutEffect(() => {
    const el = canvas.current!;
    let palette = readPalette(el);
    draw.current = () => {
      const { index: n, progress } = cursor.current;
      const prior = Math.max(0, n - 1);
      if ('metrics' in script) drawLab(el, palette, script.frames[prior], script.frames[n], progress);
      else drawClaws(el, palette, script.id, script.frames[prior], script.frames[n], progress);
    };
    const resize = () => {
      const { width, height } = el.getBoundingClientRect();
      el.width = Math.round(width * devicePixelRatio);
      el.height = Math.round(height * devicePixelRatio);
      draw.current();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    const theme = new MutationObserver(() => {
      palette = readPalette(el);
      draw.current();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', resize);
    resize();
    return () => {
      observer.disconnect();
      theme.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [script]);

  useEffect(() => {
    if (!playing || catalogOpen) return;
    let previous = performance.now();
    const reduced = prefersReducedMotion();
    let handle: number;
    const tick = (now: number) => {
      const value = advance(frames, cursor.current, Math.min(80, now - previous) * speed, reduced);
      previous = now;
      show(value);
      if (value.index === last && value.progress === 1) setPlaying(false);
      else handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [catalogOpen, frames, last, playing, show, speed]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (catalogOpen || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      if (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable], .quiz-card')) return;
      if (event.key === ' ') toggle();
      else if (event.key.toLowerCase() === 'r') restart();
      else if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === 'ArrowRight') step(1);
      else if (/^[1-5]$/.test(event.key)) setSpeed(speeds[+event.key - 1]);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [catalogOpen, restart, step, toggle]);

  const quizButton = <button className="claw-quiz-toggle" aria-pressed={quiz} onClick={() => {
    setPlaying(false);
    setQuiz(!quiz);
  }}>{quiz ? t.tabs.code : completed ? t.tabs.quizDone : t.tabs.quiz}</button>;

  return (
    <article className="claw" data-phase={frame.phase} aria-label={lesson.title[lang]}>
      <section className="claw-code claw-panel">
        {quiz ? <>
          <header className="claw-quiz-head"><strong>{title}</strong>{quizButton}</header>
          <div className="claw-quiz"><QuizCard {...{ lesson, lang, t, completed, onComplete }} /></div>
        </> : <CodePanel filename={script.name} code={script.code} lang={lang} t={t} step={{ code: frame.line }} action={quizButton} />}
      </section>
      <section className="claw-lab" aria-label={t.stage.title}>
        <div className="claw-metrics">
          {metrics.map(([name, value]) =>
            <div key={name} className="claw-panel"><span>{name}</span><b key={value}>{value}</b></div>)}
        </div>
        <div className="claw-panel claw-stage">
          <h1 data-tone={frame.tone}>{frame.status[lang]}</h1>
          <div><canvas ref={canvas} role="img" aria-label={`${title} · ${frame.status[lang]}`} /></div>
        </div>
        <div className="claw-panel claw-status">
          <div><strong>{frame.label[lang]}</strong>
            <code>{Object.entries(frame.vars).map(([name, value]) => <span key={name}>{name} = {String(value)}</span>)}</code>
          </div>
          <div className="claw-values"><b>{'layout' in frame ? rowName(frame) : 'a[]'}</b>{frame.a.map((v, x) =>
            <span key={x} data-tone={'layout' in frame ? labTone(frame, x) : cellTone(frame, x)}>{v ?? '·'}</span>)}</div>
        </div>
      </section>
      <footer className="claw-footer">
        <p>{frame.caption[lang]}</p>
        <div className="claw-controls">
          <div className="claw-buttons">
            <button className="claw-play" onClick={toggle} aria-keyshortcuts="Space">
              {playing ? <IconPause /> : <IconPlay />}{playing ? t.controls.pause : t.controls.play}
            </button>
            <button onClick={restart} aria-keyshortcuts="R"><IconReset />{t.claw.replay}</button>
            <button onClick={() => step(-1)} disabled={index === 0} aria-keyshortcuts="ArrowLeft"><IconChevronLeft />{t.controls.prev}</button>
            <button onClick={() => step(1)} disabled={index === last} aria-keyshortcuts="ArrowRight">{t.controls.next}<IconChevronRight /></button>
          </div>
          <div className="claw-speeds" role="group" aria-label={t.controls.speed}>
            {speeds.map((v, n) => <button key={v} aria-pressed={speed === v} aria-keyshortcuts={String(n + 1)}
              onClick={() => setSpeed(v)}>{v}×</button>)}
          </div>
          <label className="claw-scrub">
            <input type="range" min={0} max={last} value={index} aria-label={t.controls.scrubberAria}
              onChange={e => { setPlaying(false); setQuiz(false); show(seek(frames, e.target.valueAsNumber)); }} />
            <span>{index + 1}/{frames.length}</span>
          </label>
          <nav>
            {prev && <a href={formatRouteHash(prev.route)} onClick={onNavigate} title={prev.lesson.title[lang]}>← {t.lessonNav.prev}</a>}
            {next && <a href={formatRouteHash(next.route)} onClick={onNavigate} title={next.lesson.title[lang]}>{t.lessonNav.next} →</a>}
          </nav>
        </div>
        <small>{t.claw.keys}</small>
      </footer>
    </article>
  );
}
