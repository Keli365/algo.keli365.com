import { StageDefs } from '../iso/StageDefs';
import { IsoBlock } from '../iso/IsoBlock';
import { IsoChip } from '../iso/IsoChip';
import { isoArcPath, isoCurvePoint, isoProject, type IsoPoint } from '../../engine/iso';
import { getUI, pickText } from '../../data/ui';
import type { IsoTone, Lang } from '../../types/content';
import type { SortGroup, SortingSceneState } from '../../types/scene';
import { StageBadge, StageCaption, StageTop, type BadgeTone } from './StageChrome';

const VIEWBOX = '0 0 920 540';
const SCALE = 72;
const SPACING = 1.22;
const BAR_W = 1.0;
const BAR_D = 1.0;
const BAR_Z = 0.14;
const PLATFORM_X = -0.45;
const PLATFORM_Y = -0.45;
const PLATFORM_D = 2.0;
const GHOST_H = 0.5;

function barHeight(value: number, maxValue: number): number {
  return 0.5 + (value / Math.max(maxValue, 1)) * 3.0;
}

function samePair(a: [number, number] | null | undefined, b: [number, number] | null | undefined): boolean {
  if (!a || !b) return false;
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

export interface SortingSceneProps {
  state: SortingSceneState;
  lang: Lang;
}

export function SortingScene({ state, lang }: SortingSceneProps) {
  const t = getUI(lang);
  const values = state.values;
  const n = values.length;
  const maxValue = Math.max(...values, 1);
  const holeIndex = state.holeIndex ?? null;
  const settled = new Set(state.settled ?? []);
  const ordered = new Set(state.ordered ?? []);
  const pivot = state.pivot ?? null;
  const swap = state.swap ?? null;
  const compare = state.compare ?? null;

  const platformW = (n - 1) * SPACING + BAR_W + 0.9;
  const platformFront = isoProject(PLATFORM_X + platformW, PLATFORM_Y + PLATFORM_D, 0, SCALE);
  const platformLeft = isoProject(PLATFORM_X, PLATFORM_Y + PLATFORM_D, 0, SCALE);
  const platformRight = isoProject(PLATFORM_X + platformW, PLATFORM_Y, 0, SCALE);
  const platformBack = isoProject(PLATFORM_X, PLATFORM_Y, 0, SCALE);
  const maxBarTop = isoProject(
    (n - 1) * SPACING + BAR_W / 2,
    BAR_D / 2,
    BAR_Z + barHeight(maxValue, maxValue),
    SCALE,
  );
  const contentTop = Math.min(platformBack.y, maxBarTop.y) - 70;
  const contentBottom = platformFront.y;
  const tx = 460 - (platformLeft.x + platformRight.x) / 2;
  const ty = 270 - (contentTop + contentBottom) / 2;

  const topCenter = (index: number): IsoPoint => {
    const height = holeIndex === index ? GHOST_H : barHeight(values[index] ?? 0, maxValue);
    return isoProject(index * SPACING + BAR_W / 2, BAR_D / 2, BAR_Z + height + 0.04, SCALE);
  };

  const pointerEntries = (state.pointers ?? []).map((pointer, order) => ({ pointer, order }));
  const pointerSlots = new Map<number, number>();
  const renderedPointers = pointerEntries.map(({ pointer, order }) => {
    const slot = pointerSlots.get(pointer.index) ?? 0;
    pointerSlots.set(pointer.index, slot + 1);
    const top = topCenter(pointer.index);
    return {
      key: `${pointer.label}-${pointer.index}-${order}`,
      label: pointer.label,
      tone: pointer.tone ?? 'info',
      x: top.x,
      y: top.y - 24 - slot * 24,
      topY: top.y,
    };
  });

  const groupToneToText: Record<NonNullable<SortGroup['tone']>, string> = {
    accent: 'var(--accent)',
    info: 'var(--info)',
    ok: 'var(--ok)',
    warn: 'var(--warn)',
    muted: 'var(--ink-muted)',
  };

  // 比较 / 交换弧线
  const arcs: Array<{
    key: string;
    from: IsoPoint;
    to: IsoPoint;
    lift: number;
    bend: number;
    tone: 'info' | 'accent';
    width: number;
  }> = [];
  const pairEqual = samePair(compare, swap);
  if (compare && compare[0] !== compare[1] && !pairEqual) {
    arcs.push({
      key: 'compare',
      from: topCenter(compare[0]),
      to: topCenter(compare[1]),
      lift: 58,
      bend: -0.08,
      tone: 'info',
      width: 2.2,
    });
  }
  if (swap && swap[0] !== swap[1]) {
    arcs.push({
      key: 'swap',
      from: topCenter(swap[0]),
      to: topCenter(swap[1]),
      lift: pairEqual ? 54 : 36,
      bend: -0.1,
      tone: 'accent',
      width: 2.6,
    });
  }

  // 插入排序：手中暂存的 key 柱块
  let keyNode = null;
  if (state.keyValue !== null && state.keyValue !== undefined && holeIndex !== null) {
    const keyW = 0.8;
    const keyD = 0.8;
    const keyH = 0.62;
    const keyX = holeIndex * SPACING + (BAR_W - keyW) / 2;
    const keyY = (BAR_D - keyD) / 2;
    const keyZ = BAR_Z + barHeight(state.keyValue, maxValue) + 0.42;
    const keyTop = isoProject(keyX + keyW / 2, keyY + keyD / 2, keyZ + keyH, SCALE);
    const keyBottom = isoProject(keyX + keyW / 2, keyY + keyD / 2, keyZ, SCALE);
    const holeTop = isoProject(
      holeIndex * SPACING + BAR_W / 2,
      BAR_D / 2,
      BAR_Z + GHOST_H,
      SCALE,
    );
    keyNode = (
      <g>
        <path
          d={isoArcPath(keyBottom, holeTop, { lift: 0 })}
          className="iso-curve-path curve-accent"
          strokeWidth={2}
          strokeDasharray="4 4"
          fill="none"
          markerEnd="url(#arrow-accent)"
        />
        <IsoBlock
          x={keyX}
          y={keyY}
          z={keyZ}
          w={keyW}
          d={keyD}
          h={keyH}
          scale={SCALE}
          tone="accent"
          shadow={false}
          topLabel={state.keyValue}
          className="iso-enter"
        />
        <line
          className="pointer-stem stem-accent"
          x1={keyTop.x}
          y1={keyTop.y - 24}
          x2={keyTop.x}
          y2={keyTop.y - 6}
        />
        <IsoChip x={keyTop.x} y={keyTop.y - 34} label={t.stage.keyHeld} tone="accent" />
      </g>
    );
  }

  const pivotBadgeTone: BadgeTone = 'warn';

  return (
    <>
      <svg
        viewBox={VIEWBOX}
        className="iso-svg"
        role="img"
        aria-label={`${t.stage.aria}: ${t.stage.sceneSorting}, [${values.join(', ')}]`}
      >
        <StageDefs />
        <g transform={`translate(${tx} ${ty})`}>
          <IsoBlock
            x={PLATFORM_X}
            y={PLATFORM_Y}
            z={-0.16}
            h={0.16}
            w={platformW}
            d={PLATFORM_D}
            scale={SCALE}
            tone="base"
            shadow={false}
          />

          {/* 当前区间底板 */}
          {state.range ? (
            <IsoBlock
              x={state.range[0] * SPACING - 0.1}
              y={-0.1}
              z={0}
              h={0.03}
              w={(state.range[1] - state.range[0]) * SPACING + BAR_W + 0.2}
              d={1.2}
              scale={SCALE}
              tone="info"
              opacity={0.42}
              shadow={false}
            />
          ) : null}

          {/* 分组底板 */}
          {(state.groups ?? []).map((group) => (
            <IsoBlock
              key={`${group.start}-${group.end}-${group.tone ?? 'info'}`}
              x={group.start * SPACING - 0.08}
              y={-0.08}
              z={0.03}
              h={0.05}
              w={(group.end - group.start) * SPACING + BAR_W + 0.16}
              d={1.16}
              scale={SCALE}
              tone={group.tone ?? 'info'}
              opacity={0.82}
              shadow={false}
            />
          ))}

          {/* 局部有序底座（info）：前缀 / 已合并子段，不等于最终归位 */}
          {[...ordered].filter((index) => !settled.has(index) && index !== holeIndex).map((index) => (
            <IsoBlock
              key={`ordered-${index}`}
              x={index * SPACING - 0.04}
              y={-0.04}
              z={0.08}
              h={0.05}
              w={BAR_W + 0.08}
              d={BAR_D + 0.08}
              scale={SCALE}
              tone="info"
              opacity={0.72}
              shadow={false}
            />
          ))}

          {/* 最终已归位绿色底座 */}
          {[...settled].map((index) => (
            <IsoBlock
              key={`settled-${index}`}
              x={index * SPACING - 0.04}
              y={-0.04}
              z={0.08}
              h={0.06}
              w={BAR_W + 0.08}
              d={BAR_D + 0.08}
              scale={SCALE}
              tone="ok"
              opacity={0.95}
              shadow={false}
            />
          ))}

          {/* 柱阵 */}
          {values.map((value, index) => {
            const isHole = holeIndex === index;
            const isSwap = swap ? swap[0] === index || swap[1] === index : false;
            const isCompare = compare ? compare[0] === index || compare[1] === index : false;
            const isPivot = pivot === index;
            const isSettled = settled.has(index);

            if (isHole) {
              return (
                <IsoBlock
                  key={index}
                  x={index * SPACING}
                  y={0}
                  z={BAR_Z}
                  w={BAR_W}
                  d={BAR_D}
                  h={GHOST_H}
                  scale={SCALE}
                  tone="accent"
                  ghost
                  opacity={0.9}
                />
              );
            }

            let tone: IsoTone = 'ink';
            if (isSwap) tone = 'accent';
            else if (isCompare) tone = 'info';
            else if (isPivot) tone = 'warn';
            else if (isSettled) tone = 'ok';

            return (
              <IsoBlock
                key={index}
                x={index * SPACING}
                y={0}
                z={BAR_Z}
                w={BAR_W}
                d={BAR_D}
                h={barHeight(value, maxValue)}
                scale={SCALE}
                tone={tone}
                topLabel={value}
              />
            );
          })}

          {/* 分组标签 */}
          {(state.groups ?? []).map((group) => {
            if (!group.label) return null;
            const centerX = group.start * SPACING + ((group.end - group.start) * SPACING + BAR_W) / 2;
            const labelPos = isoProject(centerX, 1.3, 0.1, SCALE);
            return (
              <text
                key={`label-${group.start}-${group.end}-${group.label}`}
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                className="sort-group-label"
                style={{ fill: groupToneToText[group.tone ?? 'info'] }}
              >
                {group.label}
              </text>
            );
          })}

          {/* 比较 / 交换弧线 */}
          {arcs.map((arc) => {
            const mid = isoCurvePoint(arc.from, arc.to, 0.5, { lift: arc.lift, bend: arc.bend });
            return (
              <g key={arc.key} className={`sort-arc sort-arc--${arc.tone}`}>
                <path
                  d={isoArcPath(arc.from, arc.to, { lift: arc.lift, bend: arc.bend })}
                  className={`iso-curve-path curve-${arc.tone}`}
                  strokeWidth={arc.width}
                  fill="none"
                  markerStart={`url(#arrow-${arc.tone})`}
                  markerEnd={`url(#arrow-${arc.tone})`}
                />
                <circle cx={mid.x} cy={mid.y} r={3.2} className={`sort-arc-dot dot-${arc.tone}`} />
              </g>
            );
          })}

          {/* 指针标签 */}
          {renderedPointers.map((pointer) => (
            <line
              key={`stem-${pointer.key}`}
              className={`pointer-stem stem-${pointer.tone}`}
              x1={pointer.x}
              y1={pointer.y + 11}
              x2={pointer.x}
              y2={pointer.topY - 5}
            />
          ))}
          {renderedPointers.map((pointer) => (
            <IsoChip
              key={`chip-${pointer.key}`}
              x={pointer.x}
              y={pointer.y}
              label={pointer.label}
              tone={pointer.tone}
            />
          ))}

          {keyNode}
        </g>
      </svg>
      <StageTop
        left={
          <>
            <StageBadge tone="accent">{t.stage.sceneSorting}</StageBadge>
            {pivot !== null && values[pivot] !== undefined ? (
              <StageBadge tone={pivotBadgeTone}>{`pivot = ${values[pivot]}`}</StageBadge>
            ) : null}
          </>
        }
        right={
          state.statusBadge ? (
            <StageBadge tone={settled.size === n ? 'ok' : 'info'}>
              {pickText(state.statusBadge, lang)}
            </StageBadge>
          ) : (
            <StageBadge tone="ok">
              {t.stage.sortedCount
                .replace('{done}', String(settled.size))
                .replace('{total}', String(n))}
            </StageBadge>
          )
        }
      />
      <StageCaption text={pickText(state.caption, lang)} />
    </>
  );
}
