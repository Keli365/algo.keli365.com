import { StageDefs } from '../iso/StageDefs';
import { IsoBlock } from '../iso/IsoBlock';
import { IsoChip } from '../iso/IsoChip';
import { ISO_COS, ISO_SIN, isoProject } from '../../engine/iso';
import { getUI, pickText } from '../../data/ui';
import type { IsoTone, Lang } from '../../types/content';
import type {
  QueueSceneState,
  StackQueueSceneState,
  StackSceneState,
} from '../../types/scene';
import { StageBadge, StageCaption, StageTop, type BadgeTone } from './StageChrome';

const VIEWBOX = '0 0 920 540';

/* ------------------------------------------------------------------ */
/*  Stack：三维叠层、括号匹配、调用栈帧                                 */
/* ------------------------------------------------------------------ */

const STACK_SCALE = 74;
const STACK_TX = 410;
const STACK_TY = 430;
const SLAB_H = 0.56;
const SLAB_STEP = 0.7;
const SLAB_BASE_Z = 0.08;

function stackDims(variant: NonNullable<StackSceneState['variant']>): { w: number; d: number } {
  if (variant === 'calls') return { w: 1.75, d: 0.95 };
  if (variant === 'brackets') return { w: 1.05, d: 0.92 };
  return { w: 1.15, d: 0.92 };
}

function StackStage({ state, lang }: { state: StackSceneState; lang: Lang }) {
  const t = getUI(lang);
  const variant = state.variant ?? 'plain';
  const { w, d } = stackDims(variant);
  const halfWidth = ((w + d) / 2) * ISO_COS * STACK_SCALE;
  const showPointer = state.pointer !== false;
  const ghostZ = SLAB_BASE_Z + state.items.length * SLAB_STEP + 0.55;

  const stackPlatform = (
    <IsoBlock
      x={-0.28}
      y={-0.28}
      z={-0.18}
      h={0.18}
      w={w + 0.56}
      d={d + 0.56}
      scale={STACK_SCALE}
      tone="base"
      shadow={false}
    />
  );

  const slabs = state.items.map((item, index) => {
    const isHighlighted = state.highlightIndex === index;
    let tone: IsoTone = 'ink';
    if (item.state === 'active') tone = 'accent';
    else if (item.state === 'new' || item.state === 'match') tone = 'ok';
    else if (item.state === 'mismatch') tone = 'warn';
    else if (isHighlighted) tone = 'accent';
    return (
      <IsoBlock
        key={`${index}-${item.label}`}
        x={0}
        y={0}
        z={SLAB_BASE_Z + index * SLAB_STEP}
        w={w}
        d={d}
        h={SLAB_H}
        scale={STACK_SCALE}
        tone={tone}
        topLabel={item.label}
        topLabelClass={item.label.length > 4 ? 'iso-top-label--sm' : undefined}
      />
    );
  });

  let ghostNode = null;
  if (state.ghost) {
    const ghostTop = isoProject(w / 2, d / 2, ghostZ + SLAB_H, STACK_SCALE);
    ghostNode = (
      <g className={`stack-ghost stack-ghost--${state.ghost.kind}`}>
        <IsoBlock
          x={0}
          y={0}
          z={ghostZ}
          w={w}
          d={d}
          h={SLAB_H}
          scale={STACK_SCALE}
          tone="accent"
          ghost
          topLabel={state.ghost.label}
          topLabelClass={state.ghost.label.length > 4 ? 'iso-top-label--sm' : undefined}
        />
        <IsoChip
          x={ghostTop.x + halfWidth + 34}
          y={ghostTop.y + 2}
          label={state.ghost.kind === 'push' ? t.stage.push : t.stage.pop}
          tone="accent"
        />
      </g>
    );
  }

  let topPointerNode = null;
  if (showPointer) {
    if (state.items.length > 0) {
      const topIndex = state.items.length - 1;
      const topTop = isoProject(
        w / 2,
        d / 2,
        SLAB_BASE_Z + topIndex * SLAB_STEP + SLAB_H,
        STACK_SCALE,
      );
      const chipX = topTop.x + halfWidth + 42;
      const chipY = topTop.y + 2;
      topPointerNode = (
        <g>
          <line
            className="pointer-stem stem-accent"
            x1={chipX - 20}
            y1={chipY}
            x2={topTop.x + halfWidth + 5}
            y2={topTop.y + 4}
            markerEnd="url(#arrow-accent)"
          />
          <IsoChip x={chipX} y={chipY} label={t.stage.stackTop} tone="accent" />
        </g>
      );
    } else {
      const baseTop = isoProject(w / 2, d / 2, SLAB_BASE_Z, STACK_SCALE);
      topPointerNode = (
        <IsoChip
          x={baseTop.x + halfWidth + 96}
          y={baseTop.y - 8}
          label={t.stage.stackEmpty}
          tone="muted"
        />
      );
    }
  }

  // 括号输入队列（4 个等距小方块，从左下到右上排列，阅读顺序从左到右）。
  let tokensNode = null;
  if (variant === 'brackets' && state.tokens && state.tokens.length > 0) {
    const tokenSpacing = 0.86;
    const tokenX = -1.55;
    const tokenW = 0.72;
    const tokenH = 0.36;
    const tokenBaseZ = 0.06;
    const topY = 2.65;
    tokensNode = (
      <g>
        <IsoBlock
          x={-1.85}
          y={-0.15}
          z={-0.18}
          h={0.18}
          w={0.97}
          d={3.6}
          scale={STACK_SCALE}
          tone="base"
          shadow={false}
        />
        {state.tokens.map((token, index) => {
          const active = token.state === 'active';
          const tone: IsoTone =
            token.state === 'active'
              ? 'accent'
              : token.state === 'ok'
                ? 'ok'
                : token.state === 'error'
                  ? 'warn'
                  : 'muted';
          const z = active ? 0.16 : tokenBaseZ;
          return (
            <IsoBlock
              key={`${index}-${token.text}`}
              x={tokenX}
              y={topY - index * tokenSpacing}
              z={z}
              w={tokenW}
              d={tokenW}
              h={tokenH}
              scale={STACK_SCALE}
              tone={tone}
              opacity={token.state === 'pending' ? 0.68 : 1}
              topLabel={token.text}
            />
          );
        })}
        {state.cursor !== null && state.cursor !== undefined && state.tokens[state.cursor] ? (
          (() => {
            const index = state.cursor;
            const top = isoProject(
              tokenX + tokenW / 2,
              topY - index * tokenSpacing + tokenW / 2,
              0.16 + tokenH,
              STACK_SCALE,
            );
            return (
              <g>
                <line
                  className="pointer-stem stem-accent"
                  x1={top.x}
                  y1={top.y - 24}
                  x2={top.x}
                  y2={top.y - 6}
                />
                <IsoChip x={top.x} y={top.y - 34} label="i" tone="accent" />
              </g>
            );
          })()
        ) : null}
      </g>
    );
  }

  let variantBadge = t.stage.lifo;
  let variantTone: BadgeTone = 'info';
  let statusBadge: string = `${t.stage.size} = ${state.items.length}`;
  let statusTone: BadgeTone = 'muted';
  if (variant === 'brackets') {
    variantBadge = t.stage.brackets;
    variantTone = 'info';
    if (state.status === 'ok') {
      statusBadge = t.stage.valid;
      statusTone = 'ok';
    } else if (state.status === 'error') {
      statusBadge = t.stage.invalid;
      statusTone = 'warn';
    } else {
      statusBadge = t.stage.matching;
      statusTone = 'info';
    }
  } else if (variant === 'calls') {
    variantBadge = t.stage.callStack;
    variantTone = 'accent';
    statusBadge = `${t.stage.depth} = ${state.items.length} ${t.stage.frames}`;
    statusTone = 'muted';
  }

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${variantBadge}, ${state.items.length} items`}
      >
        <StageDefs />
        <g transform={`translate(${STACK_TX} ${STACK_TY})`}>
          {tokensNode}
          {stackPlatform}
          {slabs}
          {ghostNode}
          {topPointerNode}
        </g>
      </svg>
      <StageTop
        left={<StageBadge tone={variantTone}>{variantBadge}</StageBadge>}
        right={<StageBadge tone={statusTone}>{statusBadge}</StageBadge>}
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Queue：线性队列与循环队列                                           */
/* ------------------------------------------------------------------ */

function queueStatus(state: QueueSceneState, t: ReturnType<typeof getUI>): { label: string; tone: BadgeTone } {
  switch (state.highlight) {
    case 'overflow':
      return { label: t.stage.falseOverflow, tone: 'warn' };
    case 'full':
      return { label: t.stage.queueFull, tone: 'warn' };
    case 'enqueue':
      return { label: t.stage.enqueue, tone: 'accent' };
    case 'dequeue':
      return { label: t.stage.dequeue, tone: 'info' };
    case 'both':
      return { label: t.stage.wrap, tone: 'info' };
    default:
      return { label: t.stage.fifo, tone: 'muted' };
  }
}

function slotTone(value: string | null, active: boolean): { tone: IsoTone; ghost: boolean; opacity: number } {
  if (value === null) {
    return {
      tone: active ? 'warn' : 'muted',
      ghost: true,
      opacity: active ? 0.95 : 0.8,
    };
  }
  return { tone: active ? 'accent' : 'ink', ghost: false, opacity: 1 };
}

function LinearQueueStage({ state, lang }: { state: QueueSceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 58;
  const spacing = 1.15;
  const blockW = 1.0;
  const blockH = 0.62;
  const baseZ = 0.02;
  const cap = state.capacity;
  const platformW = (cap - 1) * spacing + blockW + 0.6;
  const virtualIndex = cap;
  const showVirtual = state.incoming !== null && state.incoming !== undefined;
  const status = queueStatus(state, t);

  const pointerDefs: Array<{ label: string; index: number; tone: 'info' | 'accent' }> = [
    { label: t.stage.head, index: state.head, tone: 'info' },
    { label: t.stage.tail, index: state.tail, tone: 'accent' },
  ];
  const slotsUsed = new Map<number, number>();

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.linearQueue}, head ${state.head}, tail ${state.tail}`}
      >
        <StageDefs />
        <g transform="translate(302 157)">
          <IsoBlock
            x={-0.3}
            y={-0.3}
            z={-0.16}
            h={0.16}
            w={platformW}
            d={1.6}
            scale={scale}
            tone="base"
            shadow={false}
          />
          {state.slots.map((value, index) => {
            const isActive = state.activeSlot === index;
            const visual = slotTone(value, isActive);
            return (
              <IsoBlock
                key={index}
                x={index * spacing}
                y={0}
                z={isActive ? 0.18 : baseZ}
                w={blockW}
                d={blockW}
                h={blockH}
                scale={scale}
                tone={visual.tone}
                opacity={visual.opacity}
                ghost={visual.ghost}
                topLabel={value ?? '·'}
              />
            );
          })}
          {showVirtual ? (
            <IsoBlock
              x={virtualIndex * spacing}
              y={0}
              z={baseZ}
              w={blockW}
              d={blockW}
              h={blockH}
              scale={scale}
              tone="warn"
              ghost
              opacity={0.95}
              topLabel={state.incoming ?? '·'}
              className="iso-enter"
            />
          ) : null}

          {pointerDefs.map((pointer) => {
            const slot = slotsUsed.get(pointer.index) ?? 0;
            slotsUsed.set(pointer.index, slot + 1);
            const base = isoProject(pointer.index * spacing + blockW / 2, blockW / 2, baseZ, scale);
            const chipY = base.y + 46 + slot * 24;
            return (
              <g key={pointer.label}>
                <line
                  className={`pointer-stem stem-${pointer.tone}`}
                  x1={base.x}
                  y1={base.y + 28}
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
        left={
          <>
            <StageBadge tone="info">{`${t.stage.linearQueue} · ${t.stage.capShort.replace('{n}', String(cap))}`}</StageBadge>
            <StageBadge tone={status.tone}>{status.label}</StageBadge>
          </>
        }
        right={<StageBadge tone="ink">{`head ${state.head} · tail ${state.tail}`}</StageBadge>}
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

function CircularQueueStage({ state, lang }: { state: QueueSceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 62;
  const cap = state.capacity;
  const cx = 2.6;
  const cy = 2.6;
  const radius = 2.3;
  const blockW = 0.86;
  const blockH = 0.6;
  const baseZ = 0.02;
  const ringCenter = isoProject(cx, cy, 0, scale);
  const trackRx = radius * ISO_COS * scale;
  const trackRy = radius * ISO_SIN * scale;
  const status = queueStatus(state, t);

  const slots = Array.from({ length: cap }, (_, index) => {
    const theta = -Math.PI / 2 + (index * 2 * Math.PI) / cap;
    const px = cx + radius * Math.cos(theta);
    const py = cy + radius * Math.sin(theta);
    return { index, px, py };
  });
  const drawOrder = [...slots].sort((a, b) => a.px + a.py - (b.px + b.py));

  const pointerDefs: Array<{ label: string; index: number; tone: 'info' | 'accent' }> = [
    { label: t.stage.head, index: state.head, tone: 'info' },
    { label: t.stage.tail, index: state.tail, tone: 'accent' },
  ];
  const slotsUsed = new Map<number, number>();

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.circularQueue}, head ${state.head}, tail ${state.tail}`}
      >
        <StageDefs />
        <g transform="translate(460 160)">
          <IsoBlock
            x={cx - 3.15}
            y={cy - 3.15}
            z={-0.16}
            h={0.16}
            w={6.3}
            d={6.3}
            scale={scale}
            tone="base"
            shadow={false}
          />
          <ellipse
            cx={ringCenter.x}
            cy={ringCenter.y}
            rx={trackRx}
            ry={trackRy}
            className="queue-ring-track"
          />
          {drawOrder.map(({ index, px, py }) => {
            const value = state.slots[index] ?? null;
            const isActive = state.activeSlot === index;
            const visual = slotTone(value, isActive);
            return (
              <IsoBlock
                key={index}
                x={px - blockW / 2}
                y={py - blockW / 2}
                z={isActive ? 0.18 : baseZ}
                w={blockW}
                d={blockW}
                h={blockH}
                scale={scale}
                tone={visual.tone}
                opacity={visual.opacity}
                ghost={visual.ghost}
                topLabel={value ?? '·'}
              />
            );
          })}

          {pointerDefs.map((pointer) => {
            const slot = slotsUsed.get(pointer.index) ?? 0;
            slotsUsed.set(pointer.index, slot + 1);
            const theta = -Math.PI / 2 + (pointer.index * 2 * Math.PI) / cap;
            const px = cx + radius * Math.cos(theta);
            const py = cy + radius * Math.sin(theta);
            const base = isoProject(px, py, baseZ, scale);
            const vx = base.x - ringCenter.x;
            const vy = base.y - ringCenter.y;
            const len = Math.hypot(vx, vy) || 1;
            const ux = vx / len;
            const uy = vy / len;
            const dist = len + 44 + slot * 24;
            const chipX = ringCenter.x + ux * dist;
            const chipY = ringCenter.y + uy * dist;
            const top = isoProject(px, py, baseZ + blockH, scale);
            const startX = top.x + ux * 38;
            const startY = top.y + uy * 38;
            return (
              <g key={pointer.label}>
                <line
                  className={`pointer-stem stem-${pointer.tone}`}
                  x1={startX}
                  y1={startY}
                  x2={chipX - ux * 11}
                  y2={chipY - uy * 11}
                />
                <IsoChip x={chipX} y={chipY} label={pointer.label} tone={pointer.tone} />
              </g>
            );
          })}
        </g>
      </svg>
      <StageTop
        left={
          <>
            <StageBadge tone="info">{`${t.stage.circularQueue} · ${t.stage.capShort.replace('{n}', String(cap))}`}</StageBadge>
            <StageBadge tone={status.tone}>{status.label}</StageBadge>
          </>
        }
        right={
          <StageBadge tone="accent">
            {t.stage.queueFormula.replace('{n}', String(cap))}
          </StageBadge>
        }
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

export interface StackQueueSceneProps {
  state: StackQueueSceneState;
  lang: Lang;
}

export function StackQueueScene({ state, lang }: StackQueueSceneProps) {
  if (state.mode === 'stack') return <StackStage state={state} lang={lang} />;
  if (state.circular) return <CircularQueueStage state={state} lang={lang} />;
  return <LinearQueueStage state={state} lang={lang} />;
}
