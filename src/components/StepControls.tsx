import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { formatTemplate, type UIStrings } from '../data/ui';
import { seekIndexFromKey } from '../lib/stepNavigation';
import {
  IconChevronLeft,
  IconChevronRight,
  IconPause,
  IconPlay,
  IconReset,
} from './Icons';

export const PLAYBACK_SPEEDS = [0.75, 1, 1.5, 2] as const;

/** 根据指针横坐标计算目标步骤；对零宽度 / 非法矩形做防御，杜绝除零 NaN。 */
export function seekIndexFromClientX(
  clientX: number,
  rect: Pick<DOMRect, 'left' | 'width'>,
  maxIndex: number,
): number {
  if (maxIndex <= 0) return 0;
  if (!Number.isFinite(rect.width) || rect.width <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  return Math.round(ratio * maxIndex);
}

export interface StepControlsProps {
  stepIndex: number;
  total: number;
  playing: boolean;
  speed: number;
  t: UIStrings;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onReset: () => void;
  onSeek: (index: number) => void;
  onSpeedChange: (speed: number) => void;
}

export function StepControls({
  stepIndex,
  total,
  playing,
  speed,
  t,
  onPrev,
  onNext,
  onTogglePlay,
  onReset,
  onSeek,
  onSpeedChange,
}: StepControlsProps) {
  const draggingRef = useRef(false);
  const maxIndex = Math.max(0, total - 1);
  const progress = maxIndex > 0 ? (stepIndex / maxIndex) * 100 : 0;
  const stepText = formatTemplate(t.controls.stepOf, { current: stepIndex + 1, total });

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    onSeek(seekIndexFromClientX(event.clientX, rect, maxIndex));
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onSeek(seekIndexFromClientX(event.clientX, rect, maxIndex));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className="step-controls">
      <div
        className="scrubber"
        role="slider"
        tabIndex={0}
        aria-label={t.controls.scrubberAria}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={stepIndex + 1}
        aria-valuetext={stepText}
        onKeyDown={(event) => {
          const nextIndex = seekIndexFromKey(event.key, stepIndex, maxIndex);
          if (nextIndex === null) return;
          event.preventDefault();
          onSeek(nextIndex);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="scrubber__rail">
          <span className="scrubber__fill" style={{ width: `${progress}%` }} />
        </div>
        {Array.from({ length: total }, (_, index) => {
          const percent = maxIndex > 0 ? (index / maxIndex) * 100 : 0;
          const stateClass =
            index === stepIndex ? 'is-current' : index < stepIndex ? 'is-done' : '';
          return (
            <button
              key={index}
              type="button"
              className={`scrubber__dot ${stateClass}`}
              style={{ left: `${percent}%` }}
              onClick={(event) => {
                event.stopPropagation();
                onSeek(index);
              }}
              aria-label={formatTemplate(t.controls.jumpTo, { n: index + 1 })}
              aria-current={index === stepIndex ? 'step' : undefined}
            >
              <span aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="controls-row">
        <div className="controls-row__transport">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onPrev}
            disabled={stepIndex === 0}
            aria-label={t.controls.prev}
            title={`${t.controls.prev} (←)`}
          >
            <IconChevronLeft size={17} />
            <span className="btn__label">{t.controls.prev}</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={onTogglePlay}
            aria-label={playing ? t.controls.pause : t.controls.play}
            title={`${playing ? t.controls.pause : t.controls.play} (Space)`}
          >
            {playing ? <IconPause size={17} /> : <IconPlay size={17} />}
            <span className="btn__label">{playing ? t.controls.pause : t.controls.play}</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onNext}
            disabled={stepIndex >= maxIndex}
            aria-label={t.controls.next}
            title={`${t.controls.next} (→)`}
          >
            <span className="btn__label">{t.controls.next}</span>
            <IconChevronRight size={17} />
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--reset"
            onClick={onReset}
            aria-label={t.controls.reset}
            title={`${t.controls.reset} (R)`}
          >
            <IconReset size={16} />
            <span className="btn__label">{t.controls.reset}</span>
          </button>
        </div>

        <div className="controls-row__meta">
          <div className="speed-group" role="group" aria-label={t.controls.speed}>
            {PLAYBACK_SPEEDS.map((option) => (
              <button
                key={option}
                type="button"
                className={`speed-btn ${speed === option ? 'is-active' : ''}`}
                onClick={() => onSpeedChange(option)}
                aria-pressed={speed === option}
                aria-label={`${option}x`}
              >
                {option}x
              </button>
            ))}
          </div>
          <span className="step-count" aria-live="polite">
            {stepText}
          </span>
        </div>
      </div>

      <div className="key-hints" aria-hidden="true">
        <span>
          <kbd>←</kbd> {t.controls.prev}
        </span>
        <span>
          <kbd>→</kbd> {t.controls.next}
        </span>
        <span>
          <kbd>Space</kbd> {t.controls.play} / {t.controls.pause}
        </span>
        <span>
          <kbd>R</kbd> {t.controls.reset}
        </span>
      </div>
    </div>
  );
}
