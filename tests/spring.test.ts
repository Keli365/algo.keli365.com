import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPRING,
  FlightBump,
  MAX_FRAME_DT,
  SPRING_PRESETS,
  criticalSpring,
  dampingRatio,
  normalizeSpringConfig,
  resolveSpring,
  simulateSpring,
  springSettled,
  squashWaveform,
  staggerDelay,
  stepSpring,
  type SpringState,
} from '../src/engine/spring';

describe('spring engine', () => {
  it('converges to the target from rest under the default config', () => {
    const final = simulateSpring({ value: 0, velocity: 0 }, 10, DEFAULT_SPRING);
    expect(final.value).toBeCloseTo(10, 2);
    expect(Math.abs(final.velocity)).toBeLessThan(0.2);
    expect(springSettled(final, 10)).toBe(true);
  });

  it('converges from arbitrary initial values and velocities', () => {
    for (const initial of [
      { value: -5, velocity: 0 },
      { value: 3, velocity: 40 },
      { value: 12, velocity: -25 },
    ] as SpringState[]) {
      const final = simulateSpring(initial, 4, DEFAULT_SPRING);
      expect(final.value).toBeCloseTo(4, 2);
    }
  });

  it('has a slightly under-damped default (visible but restrained bounce)', () => {
    const zeta = dampingRatio(DEFAULT_SPRING);
    expect(zeta).toBeGreaterThan(0.6);
    expect(zeta).toBeLessThan(1);
    expect(dampingRatio(SPRING_PRESETS.bouncy)).toBeLessThan(zeta);
    expect(dampingRatio(criticalSpring(0.4))).toBeCloseTo(1, 6);
  });

  it('overshoots once then settles (bouncy preset)', () => {
    let state: SpringState = { value: 0, velocity: 0 };
    let max = 0;
    for (let i = 0; i < 120; i += 1) {
      state = stepSpring(state, 1, SPRING_PRESETS.bouncy, 1 / 120);
      max = Math.max(max, state.value);
    }
    expect(max).toBeGreaterThan(1.02);
    expect(state.value).toBeCloseTo(1, 3);
  });

  it('clamps huge dt so background tabs never explode', () => {
    const next = stepSpring({ value: 0, velocity: 0 }, 100, DEFAULT_SPRING, 1000);
    expect(Number.isFinite(next.value)).toBe(true);
    expect(Number.isFinite(next.velocity)).toBe(true);
    // 1000s 被钳制为 MAX_FRAME_DT，不会瞬移到目标
    expect(next.value).toBeGreaterThan(0);
    expect(next.value).toBeLessThan(100);
    expect(next.value).toBe(stepSpring({ value: 0, velocity: 0 }, 100, DEFAULT_SPRING, MAX_FRAME_DT).value);
  });

  it('handles negative / NaN dt and non-finite states safely', () => {
    expect(stepSpring({ value: 2, velocity: 0 }, 5, DEFAULT_SPRING, -1).value).toBe(2);
    expect(stepSpring({ value: 2, velocity: 0 }, 5, DEFAULT_SPRING, Number.NaN).value).toBe(2);
    expect(stepSpring({ value: Number.NaN, velocity: 0 }, 5, DEFAULT_SPRING, 0.1)).toEqual({ value: 5, velocity: 0 });
    expect(stepSpring({ value: 1, velocity: 0 }, Number.NaN, DEFAULT_SPRING, 0.1)).toEqual({ value: Number.NaN, velocity: 0 });
  });

  it('is stable across every preset at 30fps and 144fps', () => {
    for (const config of Object.values(SPRING_PRESETS)) {
      for (const dt of [1 / 30, 1 / 144]) {
        let state: SpringState = { value: -3, velocity: 10 };
        for (let i = 0; i < 600; i += 1) state = stepSpring(state, 2, config, dt);
        expect(state.value).toBeCloseTo(2, 2);
      }
    }
  });

  it('normalizes invalid configs to defaults', () => {
    expect(normalizeSpringConfig(undefined)).toEqual(DEFAULT_SPRING);
    expect(normalizeSpringConfig({ stiffness: -1, damping: Number.NaN, mass: 0 })).toEqual(DEFAULT_SPRING);
    expect(normalizeSpringConfig({ stiffness: 100 })).toEqual({ stiffness: 100, damping: 24, mass: 1 });
  });

  it('resolves presets by name and falls back to default', () => {
    expect(resolveSpring('chip')).toEqual(SPRING_PRESETS.chip);
    expect(resolveSpring('nope' as never)).toEqual(DEFAULT_SPRING);
    expect(resolveSpring({ stiffness: 10, damping: 10, mass: 1 })).toEqual({ stiffness: 10, damping: 10, mass: 1 });
  });

  it('scales the settling threshold with the target magnitude', () => {
    expect(springSettled({ value: 1023.5, velocity: 0.1 }, 1024)).toBe(true);
    expect(springSettled({ value: 0.5, velocity: 0.1 }, 1)).toBe(false);
  });
});

describe('physical micro-feedback (drop stagger + landing squash)', () => {
  it('staggers tiles by 45ms per index and clamps invalid input', () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(1)).toBe(45);
    expect(staggerDelay(5)).toBe(225);
    expect(staggerDelay(-3)).toBe(0);
    expect(staggerDelay(Number.NaN)).toBe(0);
    expect(staggerDelay(2, 30)).toBe(60);
  });

  it('traces the 1.0 → 0.90 → 1.03 → 1.0 squash waveform and recovers to 1', () => {
    expect(squashWaveform(0)).toBeCloseTo(1, 6);
    expect(squashWaveform(0.35)).toBeCloseTo(0.9, 6);
    expect(squashWaveform(0.72)).toBeCloseTo(1.03, 6);
    expect(squashWaveform(1)).toBeCloseTo(1, 6);
    // 极值点之间保持单调过渡，且永远落在合理缩放区间
    let prev = squashWaveform(0);
    for (let p = 0.01; p <= 0.35; p += 0.01) {
      const value = squashWaveform(p);
      expect(value).toBeLessThanOrEqual(prev + 1e-9);
      expect(value).toBeGreaterThanOrEqual(0.9 - 1e-9);
      prev = value;
    }
    for (let p = 0; p <= 1; p += 0.02) {
      const value = squashWaveform(p);
      expect(value).toBeGreaterThanOrEqual(0.9 - 1e-6);
      expect(value).toBeLessThanOrEqual(1.03 + 1e-6);
    }
    // 越界 / 非法输入安全回退
    expect(squashWaveform(-1)).toBe(1);
    expect(squashWaveform(2)).toBe(1);
    expect(squashWaveform(Number.NaN)).toBe(1);
  });
});

describe('FlightBump (useFlightBump 的纯相位机)', () => {
  it('re-takes off for the same key after a StrictMode setup → cleanup → setup cycle', () => {
    const flight = new FlightBump();
    // 首次 setup：起飞
    expect(flight.begin('e1>2', 520)).toBe(true);
    // 飞到一半被 cleanup 打断（StrictMode 开发模式必现）
    flight.step(0.05, 520);
    flight.interrupt();
    expect(flight.currentKey).toBeNull();
    // 第二次 setup：同一 key 必须能重新起飞，而不是被“已处理”早退吞掉
    expect(flight.begin('e1>2', 520)).toBe(true);
    expect(flight.settled).toBe(false);
    // 正常跑完
    let value = 1;
    let frames = 0;
    while (!flight.settled && frames < 1000) {
      value = flight.step(1 / 60, 520);
      frames += 1;
    }
    expect(frames).toBeGreaterThan(10);
    expect(value).toBe(0);
    expect(flight.settled).toBe(true);
    // 跑完后的 cleanup 保留 key：同一 key 不重复触发
    flight.interrupt();
    expect(flight.currentKey).toBe('e1>2');
    expect(flight.begin('e1>2', 520)).toBe(false);
    // 新 key 正常起飞
    expect(flight.begin('e2>3', 520)).toBe(true);
  });

  it('traces a 0 → 1 → 0 sine arc and clamps huge dt', () => {
    const flight = new FlightBump();
    flight.begin('a', 1000);
    expect(flight.step(0, 1000)).toBe(0);
    // 巨大 dt 被钳制到 MAX_FRAME_DT，不会一帧飞完
    expect(flight.step(100, 1000)).toBeCloseTo(Math.sin(Math.PI * MAX_FRAME_DT), 12);
    // 1000ms 的飞行按 0.1s/帧推进约 9 帧到位，峰值恰为 1
    let peak = 0;
    let frames = 0;
    while (!flight.settled && frames < 100) {
      peak = Math.max(peak, flight.step(0.1, 1000));
      frames += 1;
    }
    expect(flight.settled).toBe(true);
    expect(frames).toBeGreaterThanOrEqual(9);
    expect(frames).toBeLessThanOrEqual(10);
    expect(peak).toBeCloseTo(1, 6);
    expect(flight.phase).toBe(0);
    expect(flight.step(0.1, 1000)).toBe(0); // 已完成后不再变化
  });

  it('resumes from the current height after an interruption (no visible jump)', () => {
    const flight = new FlightBump();
    flight.begin('a', 1000);
    flight.step(0.1, 1000);
    const height = flight.step(0.1, 1000);
    expect(height).toBeGreaterThan(0.5);
    flight.interrupt();
    expect(flight.begin('b', 1000)).toBe(true);
    expect(flight.step(0, 1000)).toBeCloseTo(height, 12);
  });

  it('disables the animation when durationMs is not positive and clears memory on reset()', () => {
    const flight = new FlightBump();
    expect(flight.begin('a', 0)).toBe(false);
    expect(flight.settled).toBe(true);
    expect(flight.step(0.1, 0)).toBe(0);
    flight.reset();
    expect(flight.currentKey).toBeNull();
    expect(flight.settled).toBe(false);
    expect(flight.begin('a', 520)).toBe(true);
  });
});
