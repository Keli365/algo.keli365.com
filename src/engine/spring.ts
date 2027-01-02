/**
 * 阻尼弹簧引擎（纯数学，无任何第三方依赖）。
 *
 * 基于阻尼谐振方程：
 *   a = (-k · (x - target) - c · v) / m
 * 使用半隐式欧拉（Semi-implicit Euler）并以固定子步推进，
 * 目标值变化时保留当前位移与速度，因此连续快速切步只会平滑转向而不会跳帧。
 */

export interface SpringConfig {
  /** 刚度 k（越大越“硬”，默认 220）。 */
  stiffness: number;
  /** 阻尼系数 c（默认 24，对应阻尼比约 0.81，带一点克制的回弹）。 */
  damping: number;
  /** 质量 m（默认 1）。 */
  mass: number;
}

export interface SpringState {
  value: number;
  velocity: number;
}

export type SpringPreset = 'default' | 'gentle' | 'snappy' | 'chip' | 'platform' | 'bouncy';

export const SPRING_PRESETS: Record<SpringPreset, SpringConfig> = {
  default: { stiffness: 220, damping: 24, mass: 1 },
  gentle: { stiffness: 140, damping: 20, mass: 1 },
  snappy: { stiffness: 340, damping: 30, mass: 1 },
  chip: { stiffness: 260, damping: 26, mass: 1 },
  platform: { stiffness: 180, damping: 26, mass: 1 },
  /** 阻尼比约 0.69：可见的弹性回弹，用于工作量柱阵等需要“生长感”的场合。 */
  bouncy: { stiffness: 170, damping: 18, mass: 1 },
};

export const DEFAULT_SPRING: SpringConfig = SPRING_PRESETS.default;

/** 单帧最多推进的物理时间（秒）：后台标签页恢复时 dt 可能很大，直接钳制防止“飞出”。 */
export const MAX_FRAME_DT = 1 / 10;
/** 固定物理子步（秒），保证任意帧率下积分稳定。 */
export const SUBSTEP_DT = 1 / 120;

/** 阻尼比 ζ = c / (2√(km))；1 为临界阻尼，< 1 会有回弹。 */
export function dampingRatio(config: SpringConfig): number {
  const safe = normalizeSpringConfig(config);
  return safe.damping / (2 * Math.sqrt(safe.stiffness * safe.mass));
}

/** 规范化配置：非法 / 非有限 / 非正数一律回退默认值，杜绝 NaN 传播。 */
export function normalizeSpringConfig(config?: Partial<SpringConfig> | null): SpringConfig {
  const pick = (value: number | undefined, fallback: number): number =>
    Number.isFinite(value) && (value as number) > 0 ? (value as number) : fallback;
  return {
    stiffness: pick(config?.stiffness, DEFAULT_SPRING.stiffness),
    damping: pick(config?.damping, DEFAULT_SPRING.damping),
    mass: pick(config?.mass, DEFAULT_SPRING.mass),
  };
}

export function resolveSpring(
  config?: Partial<SpringConfig> | SpringPreset | null,
): SpringConfig {
  if (typeof config === 'string') return SPRING_PRESETS[config] ?? DEFAULT_SPRING;
  return normalizeSpringConfig(config);
}

/** 临界阻尼弹簧：在约 settleSeconds 秒内稳定到位（用于把旧 duration 语义映射到弹簧）。 */
export function criticalSpring(settleSeconds: number): SpringConfig {
  const safe = Number.isFinite(settleSeconds) && settleSeconds > 0 ? settleSeconds : 0.42;
  const omega = 4 / safe;
  return { stiffness: omega * omega, damping: 2 * omega, mass: 1 };
}

export function springAcceleration(
  state: SpringState,
  target: number,
  config: SpringConfig,
): number {
  const safe = normalizeSpringConfig(config);
  return (-safe.stiffness * (state.value - target) - safe.damping * state.velocity) / safe.mass;
}

/** 判定是否已经“足够接近”目标：阈值随目标量级缩放，避免大数值（如 1024）永远不稳定。 */
export function springSettled(
  state: SpringState,
  target: number,
  positionEpsilon = 1e-3,
  velocityEpsilon = 1e-2,
): boolean {
  const scale = Math.max(1, Math.abs(target));
  return (
    Math.abs(state.value - target) <= positionEpsilon * scale &&
    Math.abs(state.velocity) <= velocityEpsilon * scale
  );
}

/**
 * 推进 dt 秒：钳制 dt ∈ [0, MAX_FRAME_DT]，再按固定子步 SUBSTEP_DT 做半隐式欧拉积分。
 * 返回新状态（不修改入参）；非有限输入一律回退到目标值，保证结果永远有限。
 */
export function stepSpring(
  state: SpringState,
  target: number,
  config: SpringConfig,
  dt: number,
): SpringState {
  const safe = normalizeSpringConfig(config);
  if (!Number.isFinite(state.value) || !Number.isFinite(state.velocity) || !Number.isFinite(target)) {
    return { value: target, velocity: 0 };
  }
  const total = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), MAX_FRAME_DT) : 0;
  const steps = Math.max(1, Math.ceil(total / SUBSTEP_DT));
  const h = total / steps;
  let value = state.value;
  let velocity = state.velocity;
  for (let i = 0; i < steps; i += 1) {
    const acceleration = (-safe.stiffness * (value - target) - safe.damping * velocity) / safe.mass;
    velocity += acceleration * h;
    value += velocity * h;
  }
  if (!Number.isFinite(value) || !Number.isFinite(velocity)) {
    return { value: target, velocity: 0 };
  }
  return { value, velocity };
}

/**
 * 纯函数式模拟：从 initial 出发，以固定 60fps 推进 maxSeconds，返回最终值。
 * 用于单元测试与无 DOM 环境验证收敛性。
 */
export function simulateSpring(
  initial: SpringState,
  target: number,
  config: SpringConfig,
  maxSeconds = 3,
  frameDt = 1 / 60,
): SpringState {
  let state = initial;
  const frames = Math.ceil(maxSeconds / frameDt);
  for (let i = 0; i < frames && !springSettled(state, target); i += 1) {
    state = stepSpring(state, target, config, frameDt);
  }
  return state;
}

/* ------------------------------------------------------------------ */
/*  物理微反馈：错峰入场坠落 + 落地压扁波形                            */
/* ------------------------------------------------------------------ */

/** 错峰入场：相邻方砖的起落延迟（毫秒）。 */
export const STAGGER_DROP_MS = 45;
/** 错峰入场：方砖从轨道上方多高（世界单位）开始坠落。 */
export const DROP_HEIGHT = 1.1;
/** 落地微压扁波形总时长（毫秒）。 */
export const SQUASH_MS = 180;

/** 错峰延迟：第 index 颗方砖的延迟毫秒数（index * 45ms）。 */
export function staggerDelay(index: number, staggerMs = STAGGER_DROP_MS): number {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const safeStagger = Number.isFinite(staggerMs) && staggerMs >= 0 ? staggerMs : STAGGER_DROP_MS;
  return safeIndex * safeStagger;
}

/** 压扁波形关键帧：[进度, 缩放系数]，1.0 → 0.90 → 1.03 → 1.0。 */
const SQUASH_KEYS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [0.35, 0.9],
  [0.72, 1.03],
  [1, 1],
];

/**
 * 落地微压扁波形（纯函数）：输入 progress ∈ [0, 1]，
 * 返回垂直缩放系数 1.0 → 0.90 → 1.03 → 1.0（平滑插值），赋予方砖“实体重量感”。
 * 非法输入回退为 1（无变形）。
 */
export function squashWaveform(progress: number): number {
  if (!Number.isFinite(progress)) return 1;
  const p = Math.min(Math.max(progress, 0), 1);
  for (let i = 1; i < SQUASH_KEYS.length; i += 1) {
    const [t0, v0] = SQUASH_KEYS[i - 1];
    const [t1, v1] = SQUASH_KEYS[i];
    if (p <= t1) {
      const u = t1 > t0 ? (p - t0) / (t1 - t0) : 1;
      const eased = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * eased;
    }
  }
  return 1;
}

/* ------------------------------------------------------------------ */
/*  飞行弧线相位机：交换 / 搬移时的 0 → 1 → 0 正弦抬升               */
/* ------------------------------------------------------------------ */

/** 默认飞行时长（毫秒）。 */
export const FLIGHT_BUMP_MS = 520;

/**
 * `useFlightBump` 的纯逻辑内核（无 DOM、无 React），便于单测。
 *
 * 记录“最近一次起飞的 key”：只有**跑完整段**才保留；被打断（依赖变化、卸载，
 * 或 React StrictMode 开发模式下的 setup → cleanup → setup）就清空，
 * 因此同一 key 在 StrictMode 下会稳定重新起飞，而正常跑完后不会重复触发。
 * 被打断时保留当前相位，下一次飞行从同一高度继续，不出现跳变。
 */
export class FlightBump {
  private progress = 0;
  private key: string | null = null;
  private done = false;

  /** 最近一次已起飞且（已跑完或正在飞行中）的 key。 */
  get currentKey(): string | null {
    return this.key;
  }

  /** 当前飞行是否已到达终点。 */
  get settled(): boolean {
    return this.done;
  }

  /** 当前弧线高度 sin(π·p) ∈ [0, 1]。 */
  get phase(): number {
    return this.progress >= 1 ? 0 : Math.sin(Math.PI * this.progress);
  }

  /** 清空记忆（key 变为 null 时调用）。 */
  reset(): void {
    this.progress = 0;
    this.key = null;
    this.done = false;
  }

  /**
   * 请求为 key 起飞。返回 true 表示需要调度动画；
   * 同一 key 已跑完 / 正在飞行中，或 durationMs ≤ 0（关闭动画）时返回 false。
   */
  begin(key: string, durationMs: number): boolean {
    if (key === this.key) return false;
    this.key = key;
    if (!(durationMs > 0)) {
      this.progress = 0;
      this.done = true;
      return false;
    }
    this.done = false;
    return true;
  }

  /** 推进 dt 秒（钳制到 [0, MAX_FRAME_DT]），返回当前弧线高度；到达终点时返回 0。 */
  step(dt: number, durationMs: number): number {
    if (this.done) return 0;
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), MAX_FRAME_DT) : 0;
    this.progress = Math.min(1, this.progress + (safeDt * 1000) / Math.max(durationMs, 1));
    if (this.progress >= 1) {
      this.progress = 0;
      this.done = true;
      return 0;
    }
    return Math.sin(Math.PI * this.progress);
  }

  /** 调度被取消：若尚未跑完则忘记该 key，使同一 key 下次能重新起飞；已跑完则保留。 */
  interrupt(): void {
    if (!this.done) this.key = null;
  }
}
