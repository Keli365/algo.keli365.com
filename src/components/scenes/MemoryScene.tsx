import { StageDefs } from '../iso/StageDefs';
import { IsoBlock } from '../iso/IsoBlock';
import { IsoChip } from '../iso/IsoChip';
import { isoArcPath, isoProject, type IsoPoint } from '../../engine/iso';
import { formatHexAddress, formatNumber, hexAddress, parseHexAddress } from '../../lib/format';
import { getUI, pickText } from '../../data/ui';
import type { IsoTone, Lang } from '../../types/content';
import type {
  ArraySceneState,
  CellTone,
  LinkedArrow,
  LinkedNode,
  LinkedSceneState,
  MemorySceneState,
  ResizeSceneState,
} from '../../types/scene';
import { StageBadge, StageCaption, StageTop } from './StageChrome';

const VIEWBOX = '0 0 920 540';

interface CellVisual {
  tone: IsoTone;
  ghost: boolean;
  z: number;
  opacity: number;
}

/** 仅在 copy 阶段绘制旧数组到新数组的迁移弧线；write 等阶段旧数组已释放。 */
export function shouldShowResizeArrows(
  phase: ResizeSceneState['phase'],
  copied = 0,
): boolean {
  return phase === 'copy' && copied > 0;
}

function cellVisual(state: CellTone | undefined, value: number | string | null): CellVisual {
  if (value === null || state === 'ghost' || state === 'removed') {
    return { tone: 'muted', ghost: true, z: 0.02, opacity: 0.9 };
  }
  switch (state) {
    case 'active':
      return { tone: 'accent', ghost: false, z: 0.2, opacity: 1 };
    case 'scanned':
      return { tone: 'info', ghost: false, z: 0.1, opacity: 1 };
    case 'new':
      return { tone: 'ok', ghost: false, z: 0.2, opacity: 1 };
    case 'moved':
      return { tone: 'warn', ghost: false, z: 0.13, opacity: 1 };
    case 'done':
      return { tone: 'ok', ghost: false, z: 0.02, opacity: 1 };
    default:
      return { tone: 'ink', ghost: false, z: 0.02, opacity: 1 };
  }
}

/* ------------------------------------------------------------------ */
/*  Array：连续内存、地址公式、插入 / 删除搬移                          */
/* ------------------------------------------------------------------ */

function ArrayStage({ state, lang }: { state: ArraySceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 66;
  const spacing = 1.12;
  const blockW = 0.95;
  const blockH = 0.64;
  const count = state.cells.length;
  const platformW = (count - 1) * spacing + blockW + 0.7;
  const base = state.baseAddress ?? '0x100';
  const cellSize = state.cellSize ?? 4;
  const formula = state.formula;

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.sceneMemory} — ${state.name ?? 'A'}`}
      >
        <StageDefs />
        <g transform="translate(300 146)">
          <IsoBlock
            x={-0.35}
            y={-0.35}
            z={-0.16}
            h={0.16}
            w={platformW}
            d={1.65}
            scale={scale}
            tone="base"
            shadow={false}
          />
          {state.cells.map((cell, index) => {
            const visual = cellVisual(cell.state, cell.value);
            return (
              <IsoBlock
                key={index}
                x={index * spacing}
                y={0}
                z={visual.z}
                w={blockW}
                d={blockW}
                h={blockH}
                scale={scale}
                tone={visual.tone}
                opacity={visual.opacity}
                ghost={visual.ghost}
                topLabel={cell.value === null ? '∅' : cell.value}
                frontLabel={hexAddress(base, index, cellSize)}
                frontLabelClass="iso-addr"
              />
            );
          })}
        </g>
      </svg>
      <StageTop
        left={
          <>
            <StageBadge tone="ink">{state.name ?? 'A'}</StageBadge>
            {formula ? (
              <StageBadge tone="accent">
                {`${t.stage.formulaLabel}: ${formula.base} + ${formula.index} × ${formula.size} = ${formula.address}`}
              </StageBadge>
            ) : null}
          </>
        }
        right={
          state.shiftDir ? (
            <StageBadge tone="warn">
              {state.shiftDir === 'right'
                ? `→ ${t.stage.shiftRight}`
                : `← ${t.stage.shiftLeft}`}
            </StageBadge>
          ) : null
        }
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Resize：动态数组倍增扩容                                            */
/* ------------------------------------------------------------------ */

function ResizeStage({ state, lang }: { state: ResizeSceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 54;
  const spacing = 1.04;
  const blockW = 0.9;
  const blockH = 0.62;
  const oldY = 0;
  const newY = 2.0;
  const oldCount = state.oldValues.length;
  const newCount = state.newValues.length;
  const oldPlatformW = (oldCount - 1) * spacing + blockW + 0.6;
  const newPlatformW = Math.max(newCount - 1, 0) * spacing + blockW + 0.6;
  const showNew = state.phase !== 'full' && newCount > 0;
  const showArrows = shouldShowResizeArrows(state.phase, state.copied);

  const oldChipTop = isoProject(blockW / 2, oldY + blockW / 2, 0.02 + blockH, scale);
  const newChipTop = isoProject(blockW / 2, newY + blockW / 2, 0.02 + blockH, scale);
  const incomingTop = isoProject(4 * spacing + blockW / 2, newY + blockW / 2, 0.02 + blockH, scale);

  const phaseLabel = {
    full: t.stage.full,
    allocate: t.stage.allocate,
    copy: t.stage.copyPhase,
    release: t.stage.releasePhase,
    write: t.stage.writePhase,
    done: t.stage.donePhase,
  }[state.phase];
  const phaseTone = {
    full: 'warn',
    allocate: 'info',
    copy: 'info',
    release: 'ok',
    write: 'accent',
    done: 'ok',
  }[state.phase] as 'warn' | 'info' | 'accent' | 'ok';

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.sceneMemory} — dynamic array resize, capacity ${oldCount} to ${newCount || oldCount * 2}`}
      >
        <StageDefs />
        <g transform="translate(384 122)">
          <IsoBlock
            x={-0.3}
            y={oldY - 0.3}
            z={-0.16}
            h={0.16}
            w={oldPlatformW}
            d={1.5}
            scale={scale}
            tone="base"
            shadow={false}
          />
          {showNew ? (
            <IsoBlock
              x={-0.3}
              y={newY - 0.3}
              z={-0.16}
              h={0.16}
              w={newPlatformW}
              d={1.5}
              scale={scale}
              tone="base"
              shadow={false}
            />
          ) : null}

          {/* 旧数组 */}
          {state.oldValues.map((value, index) => {
            const isFull = state.phase === 'full';
            const dim = state.phase === 'release' || state.phase === 'write' || state.phase === 'done';
            return (
              <IsoBlock
                key={`old-${index}`}
                x={index * spacing}
                y={oldY}
                z={0.02}
                w={blockW}
                d={blockW}
                h={blockH}
                scale={scale}
                tone={isFull ? 'accent' : 'muted'}
                opacity={dim ? 0.28 : isFull ? 1 : 0.72}
                topLabel={value ?? '∅'}
              />
            );
          })}

          {/* 新数组 */}
          {showNew
            ? state.newValues.map((value, index) => {
                const isEmpty = value === null;
                const isIncoming =
                  state.newValue !== null &&
                  state.newValue !== undefined &&
                  index === 4 &&
                  state.phase === 'write';
                const tone: IsoTone = isEmpty
                  ? 'muted'
                  : isIncoming
                    ? 'accent'
                    : state.phase === 'done'
                      ? 'ok'
                      : 'info';
                return (
                  <IsoBlock
                    key={`new-${index}`}
                    x={index * spacing}
                    y={newY}
                    z={isIncoming ? 0.18 : 0.02}
                    w={blockW}
                    d={blockW}
                    h={blockH}
                    scale={scale}
                    tone={tone}
                    opacity={isEmpty ? 0.9 : 1}
                    ghost={isEmpty}
                    topLabel={isEmpty ? '·' : value}
                  />
                );
              })
            : null}

          {/* 迁移弧线 */}
          {showArrows
            ? Array.from({ length: state.copied }, (_, index) => {
                const from = isoProject(
                  index * spacing + blockW / 2,
                  oldY + blockW / 2,
                  0.02 + blockH + 0.06,
                  scale,
                );
                const to = isoProject(
                  index * spacing + blockW / 2,
                  newY + blockW / 2,
                  0.02 + blockH + 0.06,
                  scale,
                );
                return (
                  <path
                    key={`move-${index}`}
                    d={isoArcPath(from, to, { lift: 16 + index * 3, bend: -0.12 })}
                    className="iso-curve-path curve-accent"
                    strokeWidth={2}
                    fill="none"
                    markerEnd="url(#arrow-accent)"
                  />
                );
              })
            : null}

          {/* 行标签 */}
          <IsoChip
            x={oldChipTop.x}
            y={oldChipTop.y - 26}
            label={`${t.stage.oldArray} · cap ${oldCount}`}
            tone="muted"
          />
          {showNew ? (
            <IsoChip
              x={newChipTop.x}
              y={newChipTop.y - 26}
              label={`${t.stage.newArray} · cap ${newCount}`}
              tone="info"
            />
          ) : null}
          {showNew && state.newValue !== null && state.newValue !== undefined && !['write', 'done'].includes(state.phase) ? (
            <IsoChip
              x={incomingTop.x}
              y={incomingTop.y - 26}
              label={t.stage.pushIncoming.replace('{v}', formatNumber(state.newValue))}
              tone="accent"
            />
          ) : null}
        </g>
      </svg>
      <StageTop
        left={<StageBadge tone={phaseTone}>{phaseLabel}</StageBadge>}
        right={
          <>
            <StageBadge tone="muted">{`${t.stage.copied} ${state.copied} / ${oldCount}`}</StageBadge>
            <StageBadge tone="info">{`${t.stage.newArray} cap ${newCount || oldCount * 2}`}</StageBadge>
          </>
        }
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Linked：离散节点与指针箭头                                          */
/* ------------------------------------------------------------------ */

const NODE_TONE: Record<NonNullable<LinkedNode['state']>, IsoTone> = {
  idle: 'ink',
  active: 'accent',
  new: 'ok',
  done: 'info',
  muted: 'muted',
};

interface ArrowStyle {
  tone: IsoTone;
  width: number;
  dashed: boolean;
  lift: number;
  bend: number;
}

function arrowStyle(arrow: LinkedArrow): ArrowStyle {
  if (arrow.to === null) {
    const isNew = arrow.kind === 'new';
    return {
      tone: isNew ? 'accent' : 'muted',
      width: 2,
      dashed: true,
      lift: arrow.lift ?? 14,
      bend: arrow.bend ?? 0.04,
    };
  }
  if (arrow.kind === 'new') {
    return {
      tone: 'accent',
      width: 2.6,
      dashed: false,
      lift: arrow.lift ?? 20,
      bend: arrow.bend ?? -0.16,
    };
  }
  if (arrow.kind === 'bypass') {
    return {
      tone: 'muted',
      width: 1.8,
      dashed: true,
      lift: arrow.lift ?? 30,
      bend: arrow.bend ?? -0.24,
    };
  }
  return {
    tone: 'info',
    width: 2.2,
    dashed: false,
    lift: arrow.lift ?? 20,
    bend: arrow.bend ?? -0.16,
  };
}

function LinkedStage({ state, lang }: { state: LinkedSceneState; lang: Lang }) {
  const t = getUI(lang);
  const scale = 56;
  const blockW = 0.9;
  const blockH = 0.86;
  const baseZ = 0.02;
  const topZ = baseZ + blockH;
  const nodeMap = new Map(state.nodes.map((node) => [node.id, node]));
  const sortedNodes = [...state.nodes].sort((a, b) => a.x + a.y - (b.x + b.y));
  const headPointer = state.pointers.find((pointer) => pointer.label === 'head');
  const headNode = headPointer ? nodeMap.get(headPointer.nodeId) : undefined;

  const pointerSlots = new Map<string, number>();
  const pointers = state.pointers.map((pointer) => {
    const node = nodeMap.get(pointer.nodeId);
    if (!node) return null;
    const slot = pointerSlots.get(pointer.nodeId) ?? 0;
    pointerSlots.set(pointer.nodeId, slot + 1);
    const top = isoProject(node.x + blockW / 2, node.y + blockW / 2, topZ, scale);
    return {
      ...pointer,
      x: top.x,
      y: top.y - 30 - slot * 24,
      stemTop: top.y - 30 - slot * 24 + 11,
      stemBottom: top.y - 10,
    };
  });

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.sceneMemory} — linked list with ${state.nodes.length} nodes`}
      >
        <StageDefs />
        <g transform="translate(470 150)">
          <IsoBlock
            x={-0.3}
            y={0.4}
            z={-0.16}
            h={0.16}
            w={4.7}
            d={3.5}
            scale={scale}
            tone="base"
            shadow={false}
          />

          {sortedNodes.map((node) => (
            <IsoBlock
              key={node.id}
              x={node.x}
              y={node.y}
              z={baseZ}
              w={blockW}
              d={blockW}
              h={blockH}
              scale={scale}
              tone={NODE_TONE[node.state ?? 'idle']}
              topLabel={node.value}
              frontLabel={node.address}
              frontLabelClass="iso-addr"
              className={node.state === 'new' ? 'iso-enter' : undefined}
            />
          ))}

          {/* 指针连线 */}
          {state.arrows.map((arrow) => {
            const fromNode = nodeMap.get(arrow.from);
            if (!fromNode) return null;
            const style = arrowStyle(arrow);
            const from = isoProject(
              fromNode.x + blockW - 0.06,
              fromNode.y + blockW / 2,
              topZ,
              scale,
            );
            let to: IsoPoint;
            if (arrow.to === null) {
              to = isoProject(
                fromNode.x + blockW + 1.55,
                fromNode.y + 1.35,
                0.38,
                scale,
              );
            } else {
              const toNode = nodeMap.get(arrow.to);
              if (!toNode) return null;
              to = isoProject(toNode.x + 0.06, toNode.y + blockW / 2, topZ, scale);
            }
            const path = isoArcPath(from, to, { lift: style.lift, bend: style.bend });
            return (
              <g key={`${arrow.from}-${arrow.to ?? 'null'}-${arrow.kind ?? 'next'}`}>
                <path
                  d={path}
                  className={`iso-curve-path curve-${style.tone}`}
                  strokeWidth={style.width}
                  strokeDasharray={style.dashed ? '6 5' : undefined}
                  fill="none"
                  markerEnd={`url(#arrow-${style.tone})`}
                />
                {arrow.to === null ? (
                  <text
                    x={to.x + 10}
                    y={to.y + 16}
                    className={`curve-label curve-${style.tone}`}
                    textAnchor="start"
                  >
                    {t.stage.nullLabel}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* 指针标签 */}
          {pointers.map((pointer) =>
            pointer ? (
              <g key={pointer.label}>
                <line
                  className={`pointer-stem stem-${pointer.tone ?? 'info'}`}
                  x1={pointer.x}
                  y1={pointer.stemTop}
                  x2={pointer.x}
                  y2={pointer.stemBottom}
                />
                <IsoChip x={pointer.x} y={pointer.y} label={pointer.label} tone={pointer.tone ?? 'info'} />
              </g>
            ) : null,
          )}
        </g>
      </svg>
      <StageTop
        left={
          <StageBadge tone="info">
            {headNode
              ? `head → ${formatHexAddress(parseHexAddress(headNode.address))}`
              : t.stage.sceneMemory}
          </StageBadge>
        }
        right={
          <>
            <StageBadge tone="muted">{`${t.stage.nodes} = ${state.nodes.length}`}</StageBadge>
            <StageBadge tone="accent">{t.stage.insertO1}</StageBadge>
          </>
        }
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}

export interface MemorySceneProps {
  state: MemorySceneState;
  lang: Lang;
}

export function MemoryScene({ state, lang }: MemorySceneProps) {
  if (state.mode === 'array') return <ArrayStage state={state} lang={lang} />;
  if (state.mode === 'resize') return <ResizeStage state={state} lang={lang} />;
  return <LinkedStage state={state} lang={lang} />;
}
