import { useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { SortEntityTracker } from '../../engine/sortEntities';
import { FLIGHT_BUMP_MS } from '../../engine/spring';
import {
  CARD_LIFT,
  CELL,
  CELL_RADIUS,
  INDEX_LABEL_DY,
  POINTER_CHIP_Y,
  POINTER_STACK_STEP,
  ROW_LABEL_GAP,
  ROW_TMP_Y,
  TRAY_POINTER_Y,
  VIEW_H,
  VIEW_W,
  badgeWidth,
  belowPointerEdgeY,
  bracketBox,
  bracketPath,
  bridgeGeometry,
  bridgePath,
  cardToneAt,
  cellCenterX,
  compareBridge,
  flightOffset,
  keyBridgeGeometry,
  keyBridgePath,
  keyCardTop,
  mergePointerIndex,
  mergeTraySlotX,
  pickArcGeometry,
  pointerPlacement,
  rangeGuide,
  rangeGuideLayout,
  rowTopFor,
  slotX,
  splitGapCenterX,
  trayCellCenterX,
  trayOrigin,
  traySizeOf,
  type BridgeGeometry,
  type CardTone,
  type CompareBridge,
  type RangeGuide,
  type RangeGuideLayout,
} from '../../engine/sortLayout';
import { useFlightBump, useLandingSquash, useSpringVector } from '../../hooks/useSpring';
import { getUI, pickText } from '../../data/ui';
import type { IsoTone, Lang } from '../../types/content';
import type { SortGroup, SortingSceneState } from '../../types/scene';
import type { StageMeta } from './ComplexityScene';

/** 舞台元信息：说明文字进左栏讲解区，右上角最多一行上下文提示。 */
export function sortingStageMeta(state: SortingSceneState, lang: Lang): StageMeta {
  return { caption: pickText(state.caption, lang), note: sortingStageNote(state, lang) };
}

/** 舞台右上角的单行上下文提示（最多一条）。 */
export function sortingStageNote(state: SortingSceneState, lang: Lang): string | null {
  const t = getUI(lang);
  const values = state.values;
  const pivot = state.pivot ?? null;
  if (pivot !== null && values[pivot] !== undefined) return `pivot = ${values[pivot]}`;
  if (state.statusBadge) return pickText(state.statusBadge, lang);
  const settled = new Set(state.settled ?? []).size;
  if (settled === values.length && values.length > 0) return t.stage.allSorted;
  return t.stage.sortedCount
    .replace('{done}', String(settled))
    .replace('{total}', String(values.length));
}

/* ------------------------------------------------------------------ */
/*  2D 卡片：数组实体（方格 / 悬浮 key）                                 */
/* ------------------------------------------------------------------ */

type EntityTone = CardTone | 'key';

interface SortCardProps {
  entityId: string;
  /** 目标左沿 x（弹簧驱动）。 */
  x: number;
  /** 目标顶边 y（弹簧驱动）。 */
  y: number;
  value: number;
  tone: EntityTone;
  /** key：插入排序手里悬浮的 key 卡片（带虚线引线与 key 标签）。 */
  variant?: 'tile' | 'key';
  /** 交换飞行偏移（px，向上为负），叠加在弹簧 y 之上。 */
  offsetY?: number;
  /** 落位压扁系数（1 = 无变形）。 */
  squash?: number;
  /** 错峰入场（回到第 0 步时触发）。 */
  entering: boolean;
  enterIndex: number;
  /** key 卡片虚线引线的终点（空位顶边 y）。 */
  tetherTo?: number;
}

function SortCard({
  entityId,
  x,
  y,
  value,
  tone,
  variant = 'tile',
  offsetY = 0,
  squash = 1,
  entering,
  enterIndex,
  tetherTo,
}: SortCardProps) {
  const [sx, sy] = useSpringVector([x, y], { config: 'default' });
  const isKey = variant === 'key';
  const ty = sy + offsetY;
  const squashTransform =
    squash !== 1
      ? `translate(${CELL / 2} ${CELL}) scale(1 ${squash.toFixed(4)}) translate(${-CELL / 2} ${-CELL})`
      : undefined;
  const style = { '--sort-i': enterIndex } as CSSProperties;

  // key 引线：从卡片底边中心垂直指向空位顶边（相对当前弹簧位置换算）。
  let tether: ReactNode = null;
  if (isKey && tetherTo !== undefined) {
    const endY = tetherTo - ty;
    tether = (
      <>
        <line className="sort-key-tether" x1={CELL / 2} y1={CELL + 3} x2={CELL / 2} y2={endY - 9} />
        <path
          className="sort-key-arrow"
          d={`M ${CELL / 2 - 5} ${endY - 11} L ${CELL / 2 + 5} ${endY - 11} L ${CELL / 2} ${endY - 1} Z`}
        />
      </>
    );
  }

  return (
    <g
      className={`sort-card sort-card--${tone}${isKey ? ' sort-card--key' : ''}`}
      data-entity={entityId}
      transform={`translate(${sx.toFixed(2)} ${ty.toFixed(2)})`}
      style={style}
    >
      {tether}
      <g
        className={entering ? 'sort-card-enter is-entering' : 'sort-card-enter'}
        transform={squashTransform}
      >
        <rect
          className="sort-card-shadow"
          x={2}
          y={5}
          width={CELL - 4}
          height={CELL - 2}
          rx={CELL_RADIUS}
          filter="url(#sort-card-shadow-soft)"
        />
        <rect className="sort-card-box" width={CELL} height={CELL} rx={CELL_RADIUS} />
        {tone === 'ordered' ? (
          <rect
            className="sort-card-ordered"
            x={14}
            y={5}
            width={CELL - 28}
            height={3}
            rx={1.5}
          />
        ) : null}
        <text
          className="sort-card-value"
          x={CELL / 2}
          y={CELL / 2}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {value}
        </text>
      </g>
      {isKey ? (
        <g className="sort-key-pill" transform={`translate(${CELL / 2} -22)`}>
          <rect x={-20} y={-11} width={40} height={22} rx={11} />
          <text x={0} y={0.5} textAnchor="middle" dominantBaseline="central">
            key
          </text>
        </g>
      ) : null}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  幽灵格：插入空位 / 归并已取走 / 空合并槽                             */
/* ------------------------------------------------------------------ */

interface GhostCardProps {
  x: number;
  y: number;
  tone: 'hole' | 'consumed' | 'tray-empty';
  value: number | null;
  animated?: boolean;
}

function GhostCard({ x, y, tone, value, animated = true }: GhostCardProps) {
  const [sx, sy] = useSpringVector([x, y], { config: 'default', disabled: !animated });
  return (
    <g className={`sort-card sort-card--${tone}`} transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}>
      <rect
        className="sort-card-box sort-card-box--ghost"
        width={CELL}
        height={CELL}
        rx={CELL_RADIUS}
      />
      {value !== null ? (
        <text
          className="sort-card-value sort-card-value--ghost"
          x={CELL / 2}
          y={CELL / 2}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {value}
        </text>
      ) : null}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  tmp[] 合并槽里的实体卡片：落入时轻弹出现                              */
/* ------------------------------------------------------------------ */

interface TrayCardProps {
  x: number;
  y: number;
  value: number;
  active: boolean;
}

function TrayCard({ x, y, value, active }: TrayCardProps) {
  return (
    <g
      className={`sort-card sort-card--tray${active ? ' is-active' : ''}`}
      transform={`translate(${x} ${y})`}
    >
      <g className="sort-tray-pop">
        <rect
          className="sort-card-shadow"
          x={2}
          y={5}
          width={CELL - 4}
          height={CELL - 2}
          rx={CELL_RADIUS}
          filter="url(#sort-card-shadow-soft)"
        />
        <rect className="sort-card-box" width={CELL} height={CELL} rx={CELL_RADIUS} />
        <text
          className="sort-card-value"
          x={CELL / 2}
          y={CELL / 2}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {value}
        </text>
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  指针标签：圆角胶囊 + 垂直短箭头，整体由弹簧水平滑行                   */
/* ------------------------------------------------------------------ */

interface PointerChipProps {
  x: number;
  /** 指向的格子边缘 y（above = 格子顶边，below = 格子底边）。 */
  edgeY: number;
  label: string;
  tone: IsoTone;
  stack?: number;
  side?: 'above' | 'below';
}

function PointerChip({ x, edgeY, label, tone, stack = 0, side = 'above' }: PointerChipProps) {
  const [sx, sy] = useSpringVector([x, edgeY], { config: 'chip' });
  const width = Math.max(26, label.length * 8 + 16);
  const halfH = 11;
  const above = side === 'above';
  const dir = above ? -1 : 1;
  const reach = (above ? POINTER_CHIP_Y : TRAY_POINTER_Y) + stack * POINTER_STACK_STEP;
  const chipCy = sy + dir * reach;
  const stemStart = chipCy - dir * (halfH + 1);
  const triBase = sy + dir * 9;
  const tip = sy + dir * 1;
  return (
    <g className={`sort-pointer pointer-tone-${tone}`} aria-hidden="true">
      <line className="sort-pointer-stem" x1={sx} y1={stemStart} x2={sx} y2={triBase} />
      <path
        className="sort-pointer-arrow"
        d={`M ${(sx - 4.5).toFixed(2)} ${triBase.toFixed(2)} L ${(sx + 4.5).toFixed(2)} ${triBase.toFixed(2)} L ${sx.toFixed(2)} ${tip.toFixed(2)} Z`}
      />
      <rect
        className="sort-pointer-chip"
        x={sx - width / 2}
        y={chipCy - halfH}
        width={width}
        height={halfH * 2}
        rx={halfH}
      />
      <text
        className="sort-pointer-text"
        x={sx}
        y={chipCy}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {label}
      </text>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  行首标签 a[] / tmp[]                                                */
/* ------------------------------------------------------------------ */

function RowLabel({ x, y, text, tone }: { x: number; y: number; text: string; tone: 'a' | 'tmp' }) {
  const [sx, sy] = useSpringVector([x, y], { config: 'default' });
  return (
    <text
      className={`sort-row-label sort-row-label--${tone}`}
      x={0}
      y={0}
      textAnchor="end"
      dominantBaseline="central"
      transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}
    >
      {text}
    </text>
  );
}

/* ------------------------------------------------------------------ */
/*  比较拱桥：横跨两格上方的 2D 方括号 + 中央比较徽标                     */
/* ------------------------------------------------------------------ */

interface CompareBridgeViewProps {
  bridge: CompareBridge;
  n: number;
  groups: readonly SortGroup[] | null;
  rowTop: number;
}

function CompareBridgeView({ bridge, n, groups, rowTop }: CompareBridgeViewProps) {
  const standard = bridgeGeometry(bridge.leftIndex, bridge.rightIndex, n, groups, rowTop);
  const [x1, x2, yTop] = useSpringVector([standard.x1, standard.x2, standard.yTop], { config: 'default' });
  const live: BridgeGeometry = { x1, x2, yTop, badgeX: (x1 + x2) / 2, badgeY: yTop };
  const keyGeo = bridge.kind === 'key' ? keyBridgeGeometry(bridge, n, groups, rowTop) : null;
  const badgeX = keyGeo?.badgeX ?? live.badgeX;
  const badgeY = keyGeo?.badgeY ?? live.badgeY;
  const width = badgeWidth(bridge.text);
  const sig = `${bridge.kind}|${bridge.leftIndex}-${bridge.rightIndex}|${bridge.text}`;
  return (
    <g className="sort-bridge" aria-hidden="true">
      <path
        key={`path-${sig}`}
        className="sort-bridge-path"
        d={keyGeo ? keyBridgePath(keyGeo) : bridgePath(live, rowTop)}
        pathLength={1}
      />
      <g transform={`translate(${badgeX.toFixed(2)} ${badgeY.toFixed(2)})`}>
        <g key={`badge-${sig}`} className="sort-bridge-pop">
          <rect className="sort-bridge-badge" x={-width / 2} y={-11} width={width} height={22} rx={11} />
          <text
            className="sort-bridge-text"
            x={0}
            y={0.5}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {bridge.text}
          </text>
        </g>
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  归并挑珠入槽：a[pickFrom] 底边 → tmp[k] 顶边的 2D 弧线箭头            */
/* ------------------------------------------------------------------ */

interface PickArcViewProps {
  from: number;
  to: number;
  n: number;
  groups: readonly SortGroup[] | null;
  traySize: number;
  rowTop: number;
}

function PickArcView({ from, to, n, groups, traySize, rowTop }: PickArcViewProps) {
  const [x1, x2] = useSpringVector(
    [cellCenterX(from, n, groups), trayCellCenterX(to, traySize)],
    { config: 'default' },
  );
  const y1 = rowTop + CELL;
  const y2 = ROW_TMP_Y;
  const direction = x2 >= x1 ? 1 : -1;
  const arc = pickArcGeometry(x1, y1, x2, y2, direction);
  const sig = `${from}>${to}`;
  return (
    <g className="sort-pick" aria-hidden="true">
      <path key={`path-${sig}`} className="sort-pick-path" d={arc.path} pathLength={1} />
      <circle className="sort-pick-dot" cx={arc.start.x} cy={arc.start.y} r={3.5} />
      <path
        className="sort-pick-arrow"
        d={`M ${(x2 - 5.5).toFixed(2)} ${y2 - 10} L ${(x2 + 5.5).toFixed(2)} ${y2 - 10} L ${x2.toFixed(2)} ${y2 - 1} Z`}
      />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  区间标尺：2D 托括号 + L / mid / R + 左半 / 右半 / 分段标签           */
/* ------------------------------------------------------------------ */

interface RangeGuideViewProps {
  guide: RangeGuide;
  layout: RangeGuideLayout;
  n: number;
  groups: readonly SortGroup[] | null;
  rowTop: number;
  zh: boolean;
}

function RangeGuideView({ guide, layout, n, groups, rowTop, zh }: RangeGuideViewProps) {
  const y = layout.bracketY;
  const labelY = layout.labelY;
  const toneClass = (tone?: SortGroup['tone']): string => `sort-guide--${tone ?? 'info'}`;
  const nodes: ReactNode[] = [];

  if (guide.split && guide.mid !== null) {
    const mid = guide.mid;
    const left = bracketBox(guide.l, mid, n, groups, rowTop);
    const right = bracketBox(mid + 1, guide.r, n, groups, rowTop);
    const gx = splitGapCenterX(mid, n, groups);
    nodes.push(
      <line
        key="split"
        className="sort-guide-split"
        x1={gx}
        y1={layout.aboveArray ? y - 10 : rowTop + 4}
        x2={gx}
        y2={layout.aboveArray ? y : y + 2}
      />,
    );
    nodes.push(
      <path
        key="left-bracket"
        className={`sort-guide-bracket ${toneClass(guide.leftTone)}`}
        d={bracketPath(left.x1, left.x2, y)}
      />,
    );
    nodes.push(
      <path
        key="right-bracket"
        className={`sort-guide-bracket ${toneClass(guide.rightTone)}`}
        d={bracketPath(right.x1, right.x2, y)}
      />,
    );
    nodes.push(
      <text
        key="left-caption"
        className="sort-guide-caption"
        x={(left.x1 + left.x2) / 2}
        y={labelY}
        textAnchor="middle"
      >
        {zh ? `左半 [${guide.l}..${mid}]` : `Left [${guide.l}..${mid}]`}
      </text>,
    );
    nodes.push(
      <text
        key="right-caption"
        className="sort-guide-caption"
        x={(right.x1 + right.x2) / 2}
        y={labelY}
        textAnchor="middle"
      >
        {zh ? `右半 [${mid + 1}..${guide.r}]` : `Right [${mid + 1}..${guide.r}]`}
      </text>,
    );
    nodes.push(
      <text key="mid" className="sort-guide-mid" x={gx} y={labelY} textAnchor="middle">
        {`mid = ${mid}`}
      </text>,
    );
  } else if (guide.segments.length > 0) {
    for (const segment of guide.segments) {
      const box = bracketBox(segment.start, segment.end, n, groups, rowTop);
      nodes.push(
        <path
          key={`bracket-${segment.start}-${segment.end}`}
          className={`sort-guide-bracket ${toneClass(segment.tone)}`}
          d={bracketPath(box.x1, box.x2, y)}
        />,
      );
      if (segment.label) {
        nodes.push(
          <text
            key={`caption-${segment.start}-${segment.end}`}
            className={`sort-guide-caption ${toneClass(segment.tone)}`}
            x={(box.x1 + box.x2) / 2}
            y={labelY}
            textAnchor="middle"
          >
            {segment.label}
          </text>,
        );
      }
    }
  } else {
    const box = bracketBox(guide.l, guide.r, n, groups, rowTop);
    nodes.push(
      <path key="bracket" className="sort-guide-bracket sort-guide--muted" d={bracketPath(box.x1, box.x2, y)} />,
    );
  }

  if (guide.showEnds) {
    const lx = slotX(guide.l, n, groups);
    const rx = slotX(guide.r, n, groups) + CELL;
    nodes.push(
      <text key="end-l" className="sort-guide-end" x={lx} y={labelY} textAnchor="middle">
        L
      </text>,
    );
    nodes.push(
      <text key="end-r" className="sort-guide-end" x={rx} y={labelY} textAnchor="middle">
        R
      </text>,
    );
  }

  return <g className="sort-guide">{nodes}</g>;
}

/* ------------------------------------------------------------------ */
/*  主场景：纯 2D 教学白板                                               */
/* ------------------------------------------------------------------ */

export interface SortingSceneProps {
  state: SortingSceneState;
  lang: Lang;
  /** 当前步骤序号：回到第 0 步（初始步）时触发卡片错峰淡入。 */
  stepIndex?: number;
}

export function SortingScene({ state, lang, stepIndex = 0 }: SortingSceneProps) {
  const t = getUI(lang);
  const zh = lang === 'zh';
  const values = state.values;
  const n = values.length;
  const groups = state.groups ?? null;
  const holeIndex = state.holeIndex ?? null;
  const tray = state.mergeTray ?? [];
  const traySize = traySizeOf(state);
  const showTray = traySize > 0;
  const rowTop = rowTopFor(traySize);
  const rowBottom = rowTop + CELL;
  const entering = stepIndex === 0;

  // 稳定实体追踪：每张卡片拥有跨步骤不变的 id，React 按 id 复用节点 → 弹簧滑行。
  const tracker = useMemo(() => new SortEntityTracker(), []);
  const tracked = useMemo(() => tracker.track(state), [tracker, state]);
  const flightKey = tracked.moves.length
    ? tracked.moves.map((move) => `${move.id}>${move.to}`).join(',')
    : null;
  const bump = useFlightBump(flightKey);
  // 落地微压扁：飞行动画尾段（~520ms 后）触发 180ms 轻弹；归位 / key 落位瞬间同样触发。
  const flightSquash = useLandingSquash(flightKey, { delayMs: FLIGHT_BUMP_MS });
  const settledKey =
    (state.settled?.length ?? 0) > 0 ? [...(state.settled ?? [])].sort((a, b) => a - b).join(',') : null;
  const settleSquash = useLandingSquash(settledKey, { delayMs: 0 });
  const keyLandedKey = tracked.keyLanded ? `${tracked.keyLanded}:${values.join(',')}` : null;
  const keyLandedSquash = useLandingSquash(keyLandedKey, { delayMs: 0 });

  const swapRightId = tracked.swapped ? tracked.swapped[0] : null;
  const swapLeftId = tracked.swapped ? tracked.swapped[1] : null;
  const movedIds = new Set(tracked.moves.map((move) => move.id));

  const keyFloating =
    state.keyValue !== null && state.keyValue !== undefined && holeIndex !== null;
  const guide = rangeGuide(state);
  const guideLayout = guide ? rangeGuideLayout(state, rowTop) : null;
  const bridge = compareBridge(state);
  const guideSig = guide
    ? JSON.stringify([
        guide.l,
        guide.r,
        guide.mid,
        guide.showEnds,
        guide.split,
        guide.leftTone ?? '',
        guide.rightTone ?? '',
        guide.segments,
        rowTop,
        guideLayout?.bracketY,
        zh,
      ])
    : null;
  const pick =
    state.pickFrom !== undefined && state.pickFrom !== null && tray.length > 0
      ? { from: state.pickFrom, to: tray.length - 1 }
      : null;
  const kIndex = showTray ? mergePointerIndex(tray.length, traySize) : null;

  /* ---------------- a[] 行卡片 ---------------- */
  const rowCards: ReactNode[] = [];
  values.forEach((value, index) => {
    const tone = cardToneAt(index, state);
    const x = slotX(index, n, groups);
    if (tone === 'hole') {
      rowCards.push(<GhostCard key="hole" x={x} y={rowTop} tone="hole" value={null} />);
      return;
    }
    if (tone === 'consumed') {
      rowCards.push(<GhostCard key={`consumed-${index}`} x={x} y={rowTop} tone="consumed" value={value} />);
      return;
    }
    const id = tracked.ids[index];
    let offsetY = 0;
    if (bump > 0) {
      if (id === swapRightId) offsetY = flightOffset('swap-right', bump);
      else if (id === swapLeftId) offsetY = flightOffset('swap-left', bump);
    }
    let squash = 1;
    if (movedIds.has(id)) squash = flightSquash;
    else if (tracked.keyLanded && id === tracked.keyLanded) squash = keyLandedSquash;
    else if (tone === 'settled') squash = settleSquash;
    rowCards.push(
      <SortCard
        key={id}
        entityId={id}
        x={x}
        y={rowTop + (tone === 'compare' ? -CARD_LIFT : 0)}
        value={value}
        tone={tone}
        offsetY={offsetY}
        squash={squash}
        entering={entering}
        enterIndex={index}
      />,
    );
  });
  if (keyFloating && holeIndex !== null) {
    const keyId = tracked.keyId ?? 'key';
    rowCards.push(
      <SortCard
        key={keyId}
        entityId={keyId}
        x={slotX(holeIndex, n, groups)}
        y={keyCardTop(rowTop)}
        value={state.keyValue as number}
        tone="key"
        variant="key"
        tetherTo={rowTop}
        entering={false}
        enterIndex={holeIndex}
      />,
    );
  }

  /* ---------------- 上方指针（同一格多个指针纵向堆叠） ---------------- */
  const pointerStacks = new Map<number, number>();
  const pointers = (state.pointers ?? []).map((pointer) => {
    const stack = pointerStacks.get(pointer.index) ?? 0;
    pointerStacks.set(pointer.index, stack + 1);
    const placement = pointerPlacement(state, pointer);
    return (
      <PointerChip
        key={pointer.label}
        x={cellCenterX(pointer.index, n, groups)}
        edgeY={placement.edgeY}
        label={pointer.label}
        tone={pointer.tone ?? 'info'}
        stack={stack}
        side={placement.side}
      />
    );
  });

  /* ---------------- tmp[] 合并槽 ---------------- */
  const trayNodes: ReactNode[] = [];
  if (showTray) {
    for (let slot = 0; slot < traySize; slot += 1) {
      const x = mergeTraySlotX(slot, traySize);
      const item = tray[slot];
      if (!item) {
        trayNodes.push(
          <GhostCard
            key={`tray-empty-${slot}`}
            x={x}
            y={ROW_TMP_Y}
            tone="tray-empty"
            value={null}
            animated={false}
          />,
        );
      } else {
        trayNodes.push(
          <TrayCard key={`tray-${slot}`} x={x} y={ROW_TMP_Y} value={item.value} active={!!item.active} />,
        );
      }
    }
  }

  const ariaLabel = `${t.stage.sortBoard}: [${values.join(', ')}]`;

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="iso-svg sort-board" role="img" aria-label={ariaLabel}>
      <defs>
        <filter id="sort-card-shadow-soft" x="-30%" y="-30%" width="160%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3" />
        </filter>
      </defs>

      {/* 1. 归并挑珠入槽弧线（画在最底层，区间标签带描边光晕压在弧线之上） */}
      {pick ? (
        <PickArcView
          from={pick.from}
          to={pick.to}
          n={n}
          groups={groups}
          traySize={traySize}
          rowTop={rowTop}
        />
      ) : null}

      {/* 2. 区间标尺：2D 托括号 + L / mid / R */}
      {guide && guideSig ? (
        <g key={guideSig} className="sort-guide-enter">
          <RangeGuideView
            guide={guide}
            layout={guideLayout ?? rangeGuideLayout(state, rowTop)}
            n={n}
            groups={groups}
            rowTop={rowTop}
            zh={zh}
          />
        </g>
      ) : null}

      {/* 3. 比较拱桥（在卡片之下，竖脚落在两格外侧，不遮挡格顶指针） */}
      {bridge ? (
        <CompareBridgeView bridge={bridge} n={n} groups={groups} rowTop={rowTop} />
      ) : null}

      {/* 4. 行首标签 */}
      {n > 0 ? (
        <RowLabel x={slotX(0, n, groups) - ROW_LABEL_GAP} y={rowTop + CELL / 2} text="a[]" tone="a" />
      ) : null}
      {showTray ? (
        <RowLabel
          x={trayOrigin(traySize) - ROW_LABEL_GAP}
          y={ROW_TMP_Y + CELL / 2}
          text="tmp[]"
          tone="tmp"
        />
      ) : null}

      {/* 5. a[] 行卡片（含悬浮 key） */}
      {rowCards}

      {/* 6. a[] 行下标 */}
      {values.map((_, index) => (
        <text
          key={`index-${index}`}
          className="sort-index"
          x={cellCenterX(index, n, groups)}
          y={rowBottom + INDEX_LABEL_DY}
          textAnchor="middle"
        >
          {index}
        </text>
      ))}

      {/* 7. tmp[] 合并槽、下标与下方 k 指针 */}
      {trayNodes}
      {showTray
        ? Array.from({ length: traySize }, (_, slot) => (
            <text
              key={`tmp-index-${slot}`}
              className="sort-index sort-index--tmp"
              x={trayCellCenterX(slot, traySize)}
              y={ROW_TMP_Y + CELL + INDEX_LABEL_DY}
              textAnchor="middle"
            >
              {slot}
            </text>
          ))
        : null}
      {showTray && kIndex !== null ? (
        <PointerChip
          key="pointer-k"
          x={trayCellCenterX(kIndex, traySize)}
          edgeY={belowPointerEdgeY(ROW_TMP_Y + CELL)}
          label="k"
          tone="accent"
          side="below"
        />
      ) : null}

      {/* 8. 上方指针胶囊（最上层，弹簧水平滑行） */}
      {pointers}
    </svg>
  );
}
