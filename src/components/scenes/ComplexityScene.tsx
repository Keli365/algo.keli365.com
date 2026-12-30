import { StageDefs } from '../iso/StageDefs';
import { IsoBlock } from '../iso/IsoBlock';
import { IsoChip } from '../iso/IsoChip';
import { isoProject } from '../../engine/iso';
import { formatNumber } from '../../lib/format';
import { L, pickLangText } from '../../data/helpers';
import { workloadOps } from '../../lib/complexityInspector';
import { getUI, pickText } from '../../data/ui';
import type { Lang } from '../../types/content';
import type {
  BinarySceneState,
  ComplexityKey,
  ComplexitySceneState,
  LookupSceneState,
  WorkloadSceneState,
} from '../../types/scene';
import { StageBadge, StageCaption, StageTop } from './StageChrome';

const VIEWBOX = '0 0 920 540';

interface BarDef {
  key: ComplexityKey;
  label: string;
  tone: 'ok' | 'info' | 'warn' | 'accent';
}

const BAR_DEFS: BarDef[] = [
  { key: 'constant', label: 'O(1)', tone: 'ok' },
  { key: 'log', label: 'O(log n)', tone: 'info' },
  { key: 'linear', label: 'O(n)', tone: 'warn' },
  { key: 'quadratic', label: 'O(n²)', tone: 'accent' },
];

function opsFor(key: ComplexityKey, n: number): number {
  return workloadOps(n)[key];
}

function WorkloadStage({
  state,
  n,
  lang,
}: {
  state: WorkloadSceneState;
  n: number;
  lang: Lang;
}) {
  const t = getUI(lang);
  const safeN = Math.max(2, Math.round(n));
  const ops = BAR_DEFS.map((def) => opsFor(def.key, safeN));
  const maxOps = Math.max(...ops, 1);
  const active = new Set(state.active);
  const scale = 80;
  const spacing = 1.5;
  const barW = 1.05;

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.sceneComplexity}, n = ${safeN}`}
      >
        <StageDefs />
        <g transform="translate(330 150)">
          <IsoBlock
            x={-0.4}
            y={-0.45}
            z={-0.16}
            h={0.16}
            w={6.3}
            d={1.95}
            scale={scale}
            tone="base"
            shadow={false}
          />
          {BAR_DEFS.map((def, index) => {
            const isActive = active.has(def.key);
            const height = 0.45 + 3.25 * (ops[index] / maxOps);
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
                tone={isActive ? def.tone : 'muted'}
                opacity={isActive ? 1 : 0.26}
                topLabel={formatNumber(ops[index])}
                frontLabel={def.label}
              />
            );
          })}
        </g>
      </svg>
      <StageTop
        left={<StageBadge tone="accent">{t.stage.sceneComplexity}</StageBadge>}
        right={<StageBadge tone="ink">{`n = ${safeN}`}</StageBadge>}
      />
      <StageCaption
        text={pickLangText(
          L(
            `n = ${safeN}：O(1)=1 · O(log n)=${ops[1]}（⌊log₂ n⌋+1）· O(n)=${ops[2]} · O(n²)=${ops[3]}`,
            `n = ${safeN}: O(1)=1 · O(log n)=${ops[1]} (⌊log₂ n⌋+1) · O(n)=${ops[2]} · O(n²)=${ops[3]}`,
          ),
          lang,
        )}
      />
    </>
  );
}

function LookupStage({ state, lang }: { state: LookupSceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 64;
  const spacing = 1.08;
  const barW = 0.9;
  const barH = 0.62;
  const count = state.items.length;
  const platformW = (count - 1) * spacing + barW + 0.6;
  const scanned = new Set(state.scanned);

  let pointer: { x: number; y: number; label: string; tone: 'ok' | 'accent' } | null = null;
  if (state.activeIndex !== null) {
    const i = state.activeIndex;
    const top = isoProject(i * spacing + 0.45, 0.45, 0.2 + barH, scale);
    pointer = {
      x: top.x,
      y: top.y - 24,
      label: state.found ? t.stage.found : 'i',
      tone: state.found ? 'ok' : 'accent',
    };
  }

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${state.variant === 'direct' ? t.stage.direct : t.stage.linear}, target ${state.target}`}
      >
        <StageDefs />
        <g transform="translate(250 132)">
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
          />
          {state.items.map((value, index) => {
            const isActive = state.activeIndex === index;
            const isFound = isActive && state.found;
            const isScanned = scanned.has(index);
            const tone = isFound ? 'ok' : isActive ? 'accent' : isScanned ? 'info' : 'muted';
            const opacity = isActive || isScanned ? 1 : 0.68;
            return (
              <IsoBlock
                key={index}
                x={index * spacing}
                y={0}
                z={isActive ? 0.2 : 0.02}
                w={barW}
                d={barW}
                h={barH}
                scale={scale}
                tone={tone}
                opacity={opacity}
                topLabel={value}
                frontLabel={`A[${index}]`}
              />
            );
          })}
          {pointer ? (
            <>
              <line
                className={`pointer-stem stem-${pointer.tone}`}
                x1={pointer.x}
                y1={pointer.y + 11}
                x2={pointer.x}
                y2={pointer.y + 27}
              />
              <IsoChip x={pointer.x} y={pointer.y} label={pointer.label} tone={pointer.tone} />
            </>
          ) : null}
        </g>
      </svg>
      <StageTop
        left={
          <StageBadge tone={state.variant === 'direct' ? 'ok' : 'info'}>
            {state.variant === 'direct' ? t.stage.direct : t.stage.linear}
          </StageBadge>
        }
        right={<StageBadge tone="accent">{`${t.stage.target} = ${state.target}`}</StageBadge>}
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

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

  const pointerDefs: Array<{ label: string; index: number; tone: 'info' | 'accent' | 'ok' | 'warn' }> = [
    { label: t.stage.low, index: state.low, tone: 'info' },
  ];
  if (state.mid !== null) {
    pointerDefs.push({
      label: t.stage.mid,
      index: state.mid,
      tone: state.found ? 'ok' : 'accent',
    });
  }
  pointerDefs.push({ label: t.stage.high, index: state.high, tone: 'warn' });

  const slots = new Map<number, number>();

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: binary search for ${state.target}, range [${state.low}, ${state.high}]`}
      >
        <StageDefs />
        <g transform="translate(230 112)">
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
          />
          {/* 当前候选区间底板 */}
          <IsoBlock
            x={state.low * spacing - 0.08}
            y={-0.08}
            z={0}
            h={0.055}
            w={rangeW}
            d={1.06}
            scale={scale}
            tone="info"
            opacity={0.62}
            shadow={false}
          />
          {state.items.map((value, index) => {
            const isMid = state.mid === index;
            const isOut = discarded.has(index);
            const tone = isMid ? (state.found ? 'ok' : 'accent') : isOut ? 'muted' : 'ink';
            return (
              <IsoBlock
                key={index}
                x={index * spacing}
                y={0}
                z={isMid ? 0.18 : 0.06}
                w={barW}
                d={barW}
                h={barH}
                scale={scale}
                tone={tone}
                opacity={isOut ? 0.26 : 1}
                topLabel={value}
                frontLabel={String(index)}
              />
            );
          })}
          {pointerDefs.map((pointer) => {
            const slot = slots.get(pointer.index) ?? 0;
            slots.set(pointer.index, slot + 1);
            const base = isoProject(pointer.index * spacing + 0.45, 0.45, 0.06, scale);
            const chipY = base.y + 46 + slot * 22;
            return (
              <g key={`${pointer.label}-${pointer.index}`}>
                <line
                  className={`pointer-stem stem-${pointer.tone}`}
                  x1={base.x}
                  y1={base.y + 30}
                  x2={base.x}
                  y2={chipY - 11}
                />
                <IsoChip x={base.x} y={chipY} label={pointer.label} tone={pointer.tone} />
              </g>
            );
          })}
        </g>
      </svg>
      <StageTop
        left={<StageBadge tone="accent">{`${t.stage.target} = ${state.target}`}</StageBadge>}
        right={
          <>
            <StageBadge tone="info">{`[${state.low}, ${state.high}]`}</StageBadge>
            <StageBadge tone="ink">
              {`${t.stage.candidates} = ${state.high - state.low + 1}`}
            </StageBadge>
          </>
        }
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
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
