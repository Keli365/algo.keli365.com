import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/storage';

/**
 * 平滑数值插值：目标值变化时用 requestAnimationFrame 做 ease-out cubic 过渡。
 * 用于等距柱块的位置（x / y / z）与高度（h），让每一步切换都是连续动画而非瞬移。
 */
export function useTweenedValue(target: number, duration = 420): number {
  const [display, setDisplay] = useState(target);
  const displayRef = useRef(target);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = displayRef.current;
    if (from === target || duration <= 0 || prefersReducedMotion()) {
      displayRef.current = target;
      setDisplay(target);
      return;
    }

    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = from + (target - from) * eased;
      displayRef.current = value;
      setDisplay(value);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        displayRef.current = target;
        setDisplay(target);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  return display;
}
