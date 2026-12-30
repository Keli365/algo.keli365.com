import type { LText, StepMetrics, StateVar } from '../types/content';
import type { ComplexityKey, WorkloadSceneState } from '../types/scene';

export type InspectorValue = string | number | LText;

export interface DerivedComplexityInspectorValues {
  liveValues: Record<string, InspectorValue>;
  metrics: StepMetrics;
}

/** Same operation counts used by the workload chart and its caption. */
export function workloadOps(n: number): Record<ComplexityKey, number> {
  const safeN = Math.max(2, Math.round(n));
  return {
    constant: 1,
    log: Math.floor(Math.log2(safeN)) + 1,
    linear: safeN,
    quadratic: safeN * safeN,
  };
}

/** Re-derive workload-related inspector values from the live slider value. */
export function deriveComplexityInspectorValues(
  scene: WorkloadSceneState,
  liveN: number,
  stepVars: StateVar[],
  metrics: StepMetrics,
): DerivedComplexityInspectorValues {
  const safeN = Math.max(2, Math.round(liveN));
  const ops = workloadOps(safeN);
  const originalOps = workloadOps(scene.n);
  const active = scene.active;
  // Choose the largest matching active complexity when several share the same step value (e.g. ops=32).
  const matchedKey = [...active]
    .reverse()
    .find((key) => originalOps[key] === metrics.ops);
  const metricKey =
    active.length === 1
      ? active[0]
      : matchedKey ?? (active.includes('quadratic') ? 'quadratic' : active[0]);
  const liveMetrics: StepMetrics = {
    ...metrics,
    ops: ops[metricKey],
  };
  const liveValues: Record<string, InspectorValue> = {
    n: String(safeN),
    ops: liveMetrics.ops,
    'O(1)': String(ops.constant),
    'O(log n)': String(ops.log),
    'O(log n) ops': String(ops.log),
    '⌊log₂ n⌋+1': String(ops.log),
    'O(n)': String(ops.linear),
    'O(n) ops': String(ops.linear),
    'O(n²)': String(ops.quadratic),
    'n²': String(ops.quadratic),
    'O(n log n)': String(safeN * ops.log),
    outer: String(safeN),
    inner: String(safeN),
  };

  const pairCount = (safeN * (safeN - 1)) / 2;
  if (stepVars.some(({ label }) => label === 'pairs' || label === 'comparisons') || metrics.comparisons !== undefined) {
    liveValues.pairs = String(pairCount);
    liveValues.comparisons = String(pairCount);
    liveMetrics.comparisons = pairCount;
  }
  if (stepVars.some(({ label }) => label === 'ratio')) liveValues.ratio = `${safeN}×`;
  if (stepVars.some(({ label }) => label === 'growth')) {
    // Anchor to the step's own baseline growth (e.g. '2×' at n=32, '4×' at n=16),
    // then scale by the active complexity order so linear steps never inherit n² growth.
    const staticGrowth = stepVars.find(({ label }) => label === 'growth')?.value;
    const parsedBase = typeof staticGrowth === 'string' ? Number(staticGrowth.replace(/×\s*$/, '')) : Number.NaN;
    const baseGrowth = Number.isFinite(parsedBase) && parsedBase > 0 ? parsedBase : scene.n / 8;
    const exponent = active.includes('quadratic') ? 2 : active.includes('linear') ? 1 : 0;
    const ratio = baseGrowth * (safeN / scene.n) ** exponent;
    liveValues.growth = `${Number(ratio.toFixed(2))}×`;
  }

  return { liveValues, metrics: liveMetrics };
}

