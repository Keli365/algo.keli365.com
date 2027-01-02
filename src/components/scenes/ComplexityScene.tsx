import { StageDefs } from '../iso/StageDefs';
import { IsoBlock } from '../iso/IsoBlock';
import { IsoGrid } from '../iso/IsoGrid';
import { IsoPointer } from '../iso/IsoPointer';
import { isoProject } from '../../engine/iso';
import { formatNumber } from '../../lib/format';
import { workloadOps } from '../../lib/complexityInspector';
import { formatTemplate, getUI, pickText } from '../../data/ui';
import type { IsoTone, Lang } from '../../types/content';
import type {
  BinarySceneState,
  ComplexityKey,
  ComplexitySceneState,
  LookupSceneState,
  WorkloadSceneState,
} from '../../types/scene';

const VIEWBOX = '0 0 920 540';

/** 舞台元信息：说明文字放到左栏讲解区，右上角只保留一行上下文提示。 */
export interface StageMeta {
  caption: string;
  note: string | null;
}

interface BarDef {
  key: ComplexityKey;
  label: string;
  tone: IsoTone;
}

const BAR_DEFS: BarDef[] = [
  { key: 'constant', label: 'O(1)', tone: 'ok' },
  { key: 'log', label: 'O(log n)', tone: 'accent' },
  { key: 'linear', label: 'O(n)', tone: 'info' },
  { key: 'quadratic', label: 'O(n²)', tone: 'warn' },
];

function opsFor(key: ComplexityKey, n: number): number {
  return workloadOps(n)[key];
}

/** 工作量模式的生效 n：最小 2、取整；柱阵图与说明文字共用，保证三处一致。 */
function safeWorkloadN(n: number): number {
  return Math.max(2, Math.round(n));
}

/** 按实时 n 生成的工作量说明文字（拖动滑块时与柱阵、StateGrid 同步）。 */
export function workloadCaption(n: number, lang: Lang): string {
  const safeN = safeWorkloadN(n);
  const ops = BAR_DEFS.map((def) => opsFor(def.key, safeN));
  return lang === 'zh'
    ? `n = ${safeN}：O(1)=1 · O(log n)=${ops[1]}（⌊log₂ n⌋+1）· O(n)=${ops[2]} · O(n²)=${ops[3]}`
    : `n = ${safeN}: O(1)=1 · O(log n)=${ops[1]} (⌊log₂ n⌋+1) · O(n)=${ops[2]} · O(n²)=${ops[3]}`;
}

export function complexityStageMeta(state: ComplexitySceneState, lang: Lang, n: number): StageMeta {
  const t = getUI(lang);
  if (state.mode === 'workload') {
    // 课程内置 caption 写死了 n = 16：用户拖动滑块偏离默认值时，图表与 StateGrid 已变，
    // 说明文字必须同步改为实时 n，否则左栏会与舞台不一致。
    const drifted = safeWorkloadN(n) !== state.n;
    const caption = drifted || !state.caption ? workloadCaption(n, lang) : pickText(state.caption, lang);
    return { caption, note: null };
  }
  if (state.mode === 'lookup') {
    return {
      caption: pickText(state.caption, lang),
      note: formatTemplate(t.stage.targetValue, { value: state.target }),
    };
  }
  return {
    caption: pickText(state.caption, lang),
    note: `${formatTemplate(t.stage.targetValue, { value: state.target})} · ${formatTemplate(t.stage.rangeNote, {
      low: state.low,
      high: state.high,
    })}`,
  };
}

/* ------------------------------------------------------------------ */
/*  工作量柱阵：拖动 n 时四根柱子弹跳生长                              */
/* ------------------------------------------------------------------ */

function WorkloadStage({ state, n, lang }: { state: WorkloadSceneState; n: number; lang: Lang }) {
  const t = getUI(lang);
  const safeN = safeWorkloadN(n);
  const ops = BAR_DEFS.map((def) => opsFor(def.key, safeN));
  const maxOps = Math.max(...ops, 1);
  const active = new Set(state.active);
  const scale = 80;
  const spacing = 1.5;
  const barW = 1.05;
  const platformW = 6.3;

  return (
    <svg
      viewBox={VIEWBOX}
      className="iso-svg"
      role="img"
      aria-label={`${t.stage.aria}: ${t.stage.sceneComplexity}, n = ${safeN}`}
    >
      <StageDefs />
      <g transform="translate(330 150)">
        <IsoGrid x={-0.4} y={-0.45} w={platformW} d={1.95} scale={scale} step={0.75} />
        <IsoBlock
          x={-0.4}
          y={-0.45}
          z={-0.16}
          h={0.16}
          w={platformW}
          d={1.95}
          scale={scale}
          tone="base"
          shadow={false}
          animated={false}
        />
        {BAR_DEFS.map((def, index) => {
          const isActive = active.has(def.key);
          const height = 0.4 + 3.2 * (ops[index] / maxOps);
          return (
            <IsoBlock
              key={def.key}
              x={0.2 + index * spacing}
              y={0}
              z={0.02}
              w={barW}
              d={barW}
              h={height}
              scale={scale}
              spring="bouncy"
              tone={isActive ? def.tone : 'muted'}
              opacity={isActive ? 1 : 0.3}
              glow={isActive}
              topLabel={formatNumber(ops[index])}
              projectTopLabel
              frontLabel={def.label}
              frontLabelClass={isActive ? 'is-on' : undefined}
            />
          );
        })}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  顺序 / 直接寻址                                                     */
/* ------------------------------------------------------------------ */

function LookupStage({ state, lang }: { state: LookupSceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 64;
  const spacing = 1.08;
  const barW = 0.9;
  const barH = 0.62;
  const count = state.items.length;
  const platformW = (count - 1) * spacing + barW + 0.6;
  const scanned = new Set(state.scanned);
  const lift = 0.2;

  const pointer = state.activeIndex !== null
    ? {
        x: isoProject(state.activeIndex * spacing + barW / 2, barW / 2, lift + barH, scale).x,
        y: isoProject(state.activeIndex * spacing + barW / 2, barW / 2, lift + barH, scale).y,
        label: state.found ? t.stage.found : 'i',
        tone: (state.found ? 'ok' : 'accent') as IsoTone,
      }
    : null;

  return (
    <svg
      viewBox={VIEWBOX}
      className="iso-svg"
      role="img"
      aria-label={`${t.stage.aria}: ${state.variant === 'direct' ? t.stage.direct : t.stage.linear}, target ${state.target}`}
    >
      <StageDefs />
      <g transform="translate(250 150)">
        <IsoBlock
          x={-0.3}
          y={-0.3}
          z={-0.16}
          h={0.16}
          w={platformW}
          d={1.5}
          scale={scale}
          tone="base"
          shadow={false}
          animated={false}
        />
        {state.items.map((value, index) => {
          const isActive = state.activeIndex === index;
          const isFound = isActive && state.found;
          const isScanned = scanned.has(index);
          const tone: IsoTone = isFound ? 'ok' : isActive ? 'accent' : isScanned ? 'info' : 'ink';
          return (
            <IsoBlock
              key={index}
              x={index * spacing}
              y={0}
              z={isActive ? lift : 0.02}
              w={barW}
              d={barW}
              h={barH}
              scale={scale}
              tone={tone}
              opacity={isActive || isScanned ? 1 : 0.85}
              glow={isActive}
              bob={isActive}
              topLabel={value}
              projectTopLabel
              frontLabel={`A[${index}]`}
            />
          );
        })}
        {pointer ? <IsoPointer key="probe" x={pointer.x} y={pointer.y} label={pointer.label} tone={pointer.tone} /> : null}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  二分查找：发光地毯随 [low, high] 伸缩，被丢弃的块下沉                  */
/* ------------------------------------------------------------------ */

function BinaryStage({ state, lang }: { state: BinarySceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 58;
  const spacing = 1.02;
  const barW = 0.9;
  const barH = 0.62;
  const count = state.items.length;
  const platformW = (count - 1) * spacing + barW + 0.6;
  const discarded = new Set(state.discarded);
  const rangeW = (state.high - state.low) * spacing + barW + 0.16;
  const midLift = 0.28;

  const pointerDefs: Array<{ label: string; index: number; tone: IsoTone }> = [
    { label: t.stage.low, index: state.low, tone: 'info' },
  ];
  if (state.mid !== null) {
    pointerDefs.push({ label: t.stage.mid, index: state.mid, tone: state.found ? 'ok' : 'accent' });
  }
  pointerDefs.push({ label: t.stage.high, index: state.high, tone: 'warn' });

  const slots = new Map<number, number>();

  return (
    <svg
      viewBox={VIEWBOX}
      className="iso-svg"
      role="img"
      aria-label={`${t.stage.aria}: binary search for ${state.target}, range [${state.low}, ${state.high}]`}
    >
      <StageDefs />
      <g transform="translate(230 118)">
        <IsoBlock
          x={-0.3}
          y={-0.3}
          z={-0.16}
          h={0.16}
          w={platformW}
          d={1.5}
          scale={scale}
          tone="base"
          shadow={false}
          animated={false}
        />
        {/* 候选区间发光地毯：x / w 均经弹簧插值，随 [low, high] 平滑伸缩 */}
        <IsoBlock
          x={state.low * spacing - 0.08}
          y={-0.08}
          z={0}
          h={0.035}
          w={rangeW}
          d={1.06}
          scale={scale}
          tone="accent"
          opacity={0.42}
          glow
          shadow={false}
          className="binary-carpet"
        />
        {state.items.map((value, index) => {
          const isMid = state.mid === index;
          const isOut = discarded.has(index);
          const tone: IsoTone = isMid ? (state.found ? 'ok' : 'accent') : isOut ? 'muted' : 'ink';
          return (
            <IsoBlock
              key={index}
              x={index * spacing}
              y={0}
              z={isMid ? midLift : isOut ? -0.08 : 0.04}
              w={barW}
              d={barW}
              h={isOut ? barH * 0.7 : barH}
              scale={scale}
              tone={tone}
              opacity={isOut ? 0.22 : 1}
              glow={isMid}
              bob={isMid}
              topLabel={value}
              projectTopLabel
              frontLabel={String(index)}
            />
          );
        })}
        {pointerDefs.map((pointer) => {
          const slot = slots.get(pointer.index) ?? 0;
          slots.set(pointer.index, slot + 1);
          const anchor = isoProject(pointer.index * spacing + barW / 2, barW / 2, 0, scale);
          return (
            <IsoPointer
              key={pointer.label}
              x={anchor.x}
              y={anchor.y + 12}
              label={pointer.label}
              tone={pointer.tone}
              side="below"
              stack={slot}
            />
          );
        })}
      </g>
    </svg>
  );
}

export interface ComplexitySceneProps {
  state: ComplexitySceneState;
  lang: Lang;
  /** 工作量模式下由滑动条控制的实时 n。 */
  n: number;
}

export function ComplexityScene({ state, lang, n }: ComplexitySceneProps) {
  if (state.mode === 'workload') return <WorkloadStage state={state} n={n} lang={lang} />;
  if (state.mode === 'lookup') return <LookupStage state={state} lang={lang} />;
  return <BinaryStage state={state} lang={lang} />;
}
