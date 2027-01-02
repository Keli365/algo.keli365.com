import { describe, expect, it } from 'vitest';
import { complexityStageMeta, workloadCaption } from '../src/components/scenes/ComplexityScene';
import { chapters } from '../src/data/chapters';
import { pickText } from '../src/data/ui';
import { deriveComplexityInspectorValues, workloadOps } from '../src/lib/complexityInspector';
import type { ComplexitySceneState, WorkloadSceneState } from '../src/types/scene';

/** ch01 第一节课的第一步：工作量场景，内置 n = 16 且 caption 写死了 n = 16。 */
const workloadStep = chapters
  .flatMap((chapter) => (chapter.status === 'ready' ? chapter.lessons : []))
  .flatMap((lesson) => lesson.steps)
  .find((step) => step.scene.mode === 'workload');
const workloadScene = workloadStep?.scene as WorkloadSceneState | undefined;

describe('workloadCaption', () => {
  it('derives every number from workloadOps so the caption always matches the bars', () => {
    for (const n of [2, 8, 16, 31, 32]) {
      const ops = workloadOps(n);
      const zh = workloadCaption(n, 'zh');
      expect(zh).toContain(`n = ${n}：`);
      expect(zh).toContain(`O(log n)=${ops.log}`);
      expect(zh).toContain(`O(n)=${ops.linear} `);
      expect(zh).toContain(`O(n²)=${ops.quadratic}`);
      expect(workloadCaption(n, 'en')).toBe(
        `n = ${n}: O(1)=1 · O(log n)=${ops.log} (⌊log₂ n⌋+1) · O(n)=${ops.linear} · O(n²)=${ops.quadratic}`,
      );
    }
    expect(workloadCaption(8, 'zh')).toBe('n = 8：O(1)=1 · O(log n)=4（⌊log₂ n⌋+1）· O(n)=8 · O(n²)=64');
  });

  it('clamps and rounds n exactly like the slider (min 2, integers only)', () => {
    expect(workloadCaption(0, 'en')).toContain('n = 2:');
    expect(workloadCaption(-5, 'en')).toContain('n = 2:');
    expect(workloadCaption(7.6, 'en')).toContain('n = 8:');
  });
});

describe('complexityStageMeta · workload caption follows the slider', () => {
  it('uses a real ch01 workload step with a hard-coded n = 16 caption', () => {
    expect(workloadScene).toBeDefined();
    expect(workloadScene?.n).toBe(16);
    expect(pickText(workloadScene?.caption, 'zh')).toContain('n = 16');
  });

  it('keeps the lesson caption while the slider sits on the built-in n', () => {
    if (!workloadScene?.caption) throw new Error('fixture missing');
    for (const lang of ['zh', 'en'] as const) {
      const meta = complexityStageMeta(workloadScene, lang, workloadScene.n);
      expect(meta.caption).toBe(pickText(workloadScene.caption, lang));
      expect(meta.note).toBeNull();
    }
  });

  it('switches to the live caption as soon as the slider drifts away (n = 8)', () => {
    if (!workloadScene?.caption) throw new Error('fixture missing');
    for (const lang of ['zh', 'en'] as const) {
      const meta = complexityStageMeta(workloadScene, lang, 8);
      expect(meta.caption).toBe(workloadCaption(8, lang));
      expect(meta.caption).not.toBe(pickText(workloadScene.caption, lang));
      expect(meta.caption).toContain('n = 8');
    }
  });

  it('restores the lesson caption when the slider returns to the built-in n', () => {
    if (!workloadScene?.caption) throw new Error('fixture missing');
    complexityStageMeta(workloadScene, 'zh', 8);
    expect(complexityStageMeta(workloadScene, 'zh', workloadScene.n).caption).toBe(
      pickText(workloadScene.caption, 'zh'),
    );
  });

  it('keeps chart, StateGrid and caption on the same n and operation counts', () => {
    if (!workloadStep || !workloadScene) throw new Error('fixture missing');
    const n = 8;
    const ops = workloadOps(n);
    const caption = complexityStageMeta(workloadScene, 'en', n).caption;
    const grid = deriveComplexityInspectorValues(workloadScene, n, workloadStep.vars, workloadStep.metrics);
    expect(grid.liveValues.n).toBe(String(n));
    expect(grid.liveValues['O(n)']).toBe(String(ops.linear));
    expect(grid.liveValues['O(n²)']).toBe(String(ops.quadratic));
    expect(caption).toContain(`O(n)=${grid.liveValues['O(n)']} `);
    expect(caption).toContain(`O(n²)=${grid.liveValues['O(n²)']}`);
  });

  it('falls back to the live caption when a step has no caption at all', () => {
    const bare: WorkloadSceneState = { mode: 'workload', n: 16, active: ['linear'] };
    expect(complexityStageMeta(bare, 'zh', 16).caption).toBe(workloadCaption(16, 'zh'));
  });

  it('leaves non-workload scenes untouched', () => {
    const other = chapters
      .flatMap((chapter) => (chapter.status === 'ready' ? chapter.lessons : []))
      .flatMap((lesson) => lesson.steps)
      .map((step) => step.scene as ComplexitySceneState)
      .find((scene) => scene.mode !== 'workload' && scene.caption);
    if (!other?.caption) throw new Error('fixture missing');
    expect(complexityStageMeta(other, 'zh', 8).caption).toBe(pickText(other.caption, 'zh'));
    expect(complexityStageMeta(other, 'zh', 32).caption).toBe(pickText(other.caption, 'zh'));
  });
});
