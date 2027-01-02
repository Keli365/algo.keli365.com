import { useEffect, useRef, useState } from 'react';
import {
  DROP_HEIGHT,
  FLIGHT_BUMP_MS,
  FlightBump,
  SQUASH_MS,
  STAGGER_DROP_MS,
  normalizeSpringConfig,
  resolveSpring,
  springSettled,
  squashWaveform,
  staggerDelay,
  stepSpring,
  type SpringConfig,
  type SpringPreset,
  type SpringState,
} from '../engine/spring';
import { prefersReducedMotion } from '../lib/storage';

/* ------------------------------------------------------------------ */
/*  共享调度器：所有弹簧共用一个 rAF 循环，避免每个柱块各开一个定时器。  */
/* ------------------------------------------------------------------ */

type Stepper = (dt: number) => boolean;

const activeSteppers = new Set<Stepper>();
let frameHandle = 0;
let lastTime = 0;

function tick(now: number): void {
  const dt = lastTime ? (now - lastTime) / 1000 : 0;
  lastTime = now;
  for (const stepper of [...activeSteppers]) {
    if (!stepper(dt)) activeSteppers.delete(stepper);
  }
  frameHandle = activeSteppers.size > 0 ? requestAnimationFrame(tick) : 0;
  if (frameHandle === 0) lastTime = 0;
}

function schedule(stepper: Stepper): () => void {
  activeSteppers.add(stepper);
  if (frameHandle === 0 && typeof requestAnimationFrame === 'function') {
    lastTime = 0;
    frameHandle = requestAnimationFrame(tick);
  }
  return () => {
    activeSteppers.delete(stepper);
  };
}

/** 清空调度器（测试 / 热更新时使用）。 */
export function resetSpringScheduler(): void {
  activeSteppers.clear();
  if (frameHandle !== 0 && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(frameHandle);
  }
  frameHandle = 0;
  lastTime = 0;
}

/** 当前仍在动画中的弹簧数量（调试 / 测试用）。 */
export function activeSpringCount(): number {
  return activeSteppers.size;
}

/* ------------------------------------------------------------------ */
/*  向量弹簧：一次 render 更新一组数值（柱块的 x / y / z / w / d / h）  */
/* ------------------------------------------------------------------ */

export interface SpringVectorOptions {
  config?: Partial<SpringConfig> | SpringPreset;
  /** 为 true 时关闭弹簧，直接跟随目标（用于纯装饰元素）。 */
  disabled?: boolean;
}

function snapAll(targets: readonly number[]): number[] {
  return targets.map((value) => (Number.isFinite(value) ? value : 0));
}

function settledStates(targets: readonly number[]): SpringState[] {
  return targets.map((value) => ({ value: Number.isFinite(value) ? value : 0, velocity: 0 }));
}

/**
 * 多数值弹簧：目标数组变化时，以当前位移与速度为起点平滑转向新目标。
 * 共享一个 rAF 循环，每帧只触发一次 React 更新。
 */
export function useSpringVector(
  targets: readonly number[],
  options: SpringVectorOptions = {},
): number[] {
  const { config, disabled = false } = options;
  const resolved = resolveSpring(config);
  const [display, setDisplay] = useState<number[]>(() => snapAll(targets));
  const stateRef = useRef<SpringState[]>(settledStates(targets));
  const signature = targets.join('|');

  useEffect(() => {
    const previous = stateRef.current;
    const next = snapAll(targets);

    if (disabled || prefersReducedMotion()) {
      stateRef.current = settledStates(next);
      setDisplay(next);
      return undefined;
    }

    // 连续切步：保留当前位移与速度，只更换目标 → 平滑转向而非重新起跳。
    const states: SpringState[] = next.map((value, index) => {
      const existing = previous[index];
      return existing && Number.isFinite(existing.value) && Number.isFinite(existing.velocity)
        ? { value: existing.value, velocity: existing.velocity }
        : { value, velocity: 0 };
    });
    stateRef.current = states;

    if (states.every((state, index) => springSettled(state, next[index]))) {
      stateRef.current = settledStates(next);
      setDisplay(next);
      return undefined;
    }

    let cancelled = false;
    const stepper = (dt: number) => {
      if (cancelled) return false;
      let allSettled = true;
      for (let index = 0; index < states.length; index += 1) {
        const target = next[index];
        if (springSettled(states[index], target)) {
          states[index] = { value: target, velocity: 0 };
          continue;
        }
        states[index] = stepSpring(states[index], target, resolved, dt);
        if (!springSettled(states[index], target)) allSettled = false;
        else states[index] = { value: target, velocity: 0 };
      }
      stateRef.current = states;
      setDisplay(states.map((state) => state.value));
      return !allSettled;
    };
    const unschedule = schedule(stepper);
    return () => {
      cancelled = true;
      unschedule();
    };
    // signature 已完整表达 targets 内容；resolved 三个字段作为原始值依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, disabled, resolved.stiffness, resolved.damping, resolved.mass]);

  return display;
}

/** 单数值弹簧（useSpringVector 的便捷封装）。 */
export function useSpringValue(
  target: number,
  config?: Partial<SpringConfig> | SpringPreset,
): number {
  return useSpringVector([target], { config })[0] ?? target;
}

/* ------------------------------------------------------------------ */
/*  飞行弧线 bump：交换 / 搬移时叠加一个 0 → 1 → 0 的正弦抬升         */
/* ------------------------------------------------------------------ */

/**
 * 当 key 变化为新的非空值时，在 durationMs 内返回 sin(π·p)（起点与终点都为 0）。
 * 用于让交换的两根柱子在弹簧横移期间额外划出一道优雅的弧线；
 * 若上一次飞行尚未结束，则从当前相位继续，不会出现跳变。
 *
 * 相位与 key 记录都在纯逻辑类 `FlightBump` 中：被打断的飞行（含 React StrictMode
 * 开发模式下的 setup → cleanup → setup）会忘记 key，因此同一 key 也能稳定重新起飞；
 * 正常跑完后同一 key 不会重复触发。
 */
export function useFlightBump(key: string | null, durationMs = FLIGHT_BUMP_MS): number {
  const [bump, setBump] = useState(0);
  const [flight] = useState(() => new FlightBump());

  useEffect(() => {
    if (!key) {
      flight.reset();
      setBump(0);
      return undefined;
    }
    // 系统要求减少动态效果时关闭动画：直接记为已完成，不调度任何帧。
    if (!flight.begin(key, prefersReducedMotion() ? 0 : durationMs)) {
      setBump(0);
      return undefined;
    }

    let cancelled = false;
    const stepper = (dt: number) => {
      if (cancelled) return false;
      const value = flight.step(dt, durationMs);
      setBump(value);
      return !flight.settled;
    };
    const unschedule = schedule(stepper);
    return () => {
      cancelled = true;
      unschedule();
      flight.interrupt();
    };
  }, [key, durationMs, flight]);

  return bump;
}

export { normalizeSpringConfig, resolveSpring };

/* ------------------------------------------------------------------ */
/*  物理微反馈：错峰入场坠落（Staggered Drop-In）                       */
/* ------------------------------------------------------------------ */

export interface StaggerDropOptions {
  /** 起始高度（世界单位，默认 DROP_HEIGHT = 1.1）。 */
  height?: number;
  /** 相邻方砖的错峰延迟（毫秒，默认 45ms）。 */
  staggerMs?: number;
  /** 弹簧配置（默认 gentle：轻盈落地、极克制回弹）。 */
  config?: Partial<SpringConfig> | SpringPreset;
}

/**
 * 错峰入场坠落：active 为 true 时，返回一个由纯弹簧驱动、逐渐归零的 z 偏移（世界单位）。
 * 第 index 颗方砖会延迟 index * 45ms 起跳，从 height 轻盈落到 0；随后偏移保持 0。
 * 尊重 prefers-reduced-motion：直接返回 0，不调度任何帧。
 */
export function useStaggerDrop(
  active: boolean,
  index: number,
  options: StaggerDropOptions = {},
): number {
  const height = Number.isFinite(options.height) && (options.height as number) > 0 ? (options.height as number) : DROP_HEIGHT;
  const staggerMs = options.staggerMs ?? STAGGER_DROP_MS;
  const resolved = resolveSpring(options.config ?? 'gentle');
  const [offset, setOffset] = useState(() => (active && !prefersReducedMotion() ? height : 0));

  useEffect(() => {
    if (!active || prefersReducedMotion()) {
      setOffset(0);
      return undefined;
    }
    setOffset(height);
    let cancelled = false;
    let unschedule: (() => void) | null = null;
    let state: SpringState = { value: height, velocity: 0 };

    const start = () => {
      if (cancelled) return;
      unschedule = schedule((dt) => {
        if (cancelled) return false;
        state = stepSpring(state, 0, resolved, dt);
        if (springSettled(state, 0)) {
          setOffset(0);
          return false;
        }
        setOffset(state.value);
        return true;
      });
    };

    const delay = staggerDelay(index, staggerMs);
    const timer: ReturnType<typeof setTimeout> | null =
      delay > 0 && typeof setTimeout === 'function' ? setTimeout(start, delay) : (start(), null);

    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      unschedule?.();
    };
    // resolved 三个字段作为原始值依赖，避免对象引用变化导致重跑。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, index, height, staggerMs, resolved.stiffness, resolved.damping, resolved.mass]);

  return offset;
}

/* ------------------------------------------------------------------ */
/*  物理微反馈：落地微压扁回弹（Landing Squash）                        */
/* ------------------------------------------------------------------ */

export interface LandingSquashOptions {
  /** 触发后延迟多少毫秒才开始压扁（例如等飞行动画到达尾段）。 */
  delayMs?: number;
  /** 波形总时长（默认 SQUASH_MS = 180ms）。 */
  durationMs?: number;
}

/**
 * 落地微压扁：trigger 变为新的非空值时，返回 1.0 → 0.90 → 1.03 → 1.0 的垂直缩放波形，
 * 约 180ms 后回到 1。尊重 prefers-reduced-motion：恒为 1。
 */
export function useLandingSquash(
  trigger: string | null,
  options: LandingSquashOptions = {},
): number {
  const delayMs = Number.isFinite(options.delayMs) && (options.delayMs as number) > 0 ? (options.delayMs as number) : 0;
  const durationMs = Number.isFinite(options.durationMs) && (options.durationMs as number) > 0 ? (options.durationMs as number) : SQUASH_MS;
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!trigger || prefersReducedMotion()) {
      setScale(1);
      return undefined;
    }
    // 新的触发（或延迟期间）先复位到 1：绝不把上一次尚未播完的压扁值冻结在延迟里。
    setScale(1);
    let cancelled = false;
    let elapsed = 0;
    let unschedule: (() => void) | null = null;

    const start = () => {
      if (cancelled) return;
      unschedule = schedule((dt) => {
        if (cancelled) return false;
        elapsed += dt * 1000;
        if (elapsed >= durationMs) {
          setScale(1);
          return false;
        }
        setScale(squashWaveform(elapsed / durationMs));
        return true;
      });
    };

    const timer: ReturnType<typeof setTimeout> | null =
      delayMs > 0 && typeof setTimeout === 'function' ? setTimeout(start, delayMs) : (start(), null);

    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      unschedule?.();
    };
  }, [trigger, delayMs, durationMs]);

  return scale;
}
