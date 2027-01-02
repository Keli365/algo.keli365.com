import type { Frame, Height, Tone } from '../engine/claw/timeline';
import type { SortId } from '../engine/claw/programs';

export function readPalette(canvas: HTMLCanvasElement) {
  const css = getComputedStyle(canvas);
  const get = (name: string) => css.getPropertyValue('--' + name).trim();
  return {
    bg: get('bg'), panel: get('surface'), base: get('surface-2'), border: get('border'),
    ink: get('ink'), muted: get('ink-2'), metal: get('ink-3'),
    cyan: get('cyan'), gold: get('gold'), pink: get('pink'), green: get('green'),
  };
}

export type Palette = ReturnType<typeof readPalette>;
type Pose = { x: number; y: number; grip: number };

// One logical stage, rail, motor, cable and gripper for every lesson.
// Draw cables behind the data and jaws in front of the carried value.
export function stage(canvas: HTMLCanvasElement, c: Palette, H: number, rail: number, progress: number) {
  const ctx = canvas.getContext('2d')!;
  const W = 760;
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const t = progress * progress * (3 - 2 * progress);
  const mix = (a: number, b: number) => a + (b - a) * t;
  function line(x: number, y: number, x2: number, y2: number, color: string, width = 2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function box(x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, width = 2) {
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function text(value: number | string, x: number, y: number, color: string, size = 19) {
    ctx.font = `bold ${size}px Consolas, monospace`;
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, y);
  }

  function track() {
    const metal = ctx.createLinearGradient(0, rail - 7, 0, rail + 7);
    metal.addColorStop(0, c.muted);
    metal.addColorStop(0.4, c.metal);
    metal.addColorStop(1, c.border);
    ctx.fillStyle = metal;
    ctx.fillRect(46, rail - 6, 668, 12);
    line(46, rail + 2, 714, rail + 2, c.panel);
    for (let x = 62; x < 708; x += 14) line(x, rail - 5, x, rail - 2, c.base, 1);
    for (const x of [46, 714]) {
      box(x, rail, 13, 36, 4, c.base, c.muted);
      box(x, rail, 5, 14, 2, c.metal);
    }
  }

  function motor(a: Pose, size: number, motorX = a.x) {
    const bottom = a.y - size / 2 - 12;
    line(motorX, rail + 10, a.x, bottom, c.metal, 5);
    line(motorX - 1, rail + 10, a.x - 1, bottom, c.muted, 1.5);
    box(motorX, rail, 56, 34, 8, c.bg, c.cyan);
    box(motorX, rail, 44, 22, 5, c.base);
    for (const dx of [-17, -12, 12, 17]) line(motorX + dx, rail - 5, motorX + dx, rail + 5, c.metal);
    ctx.save();
    ctx.shadowColor = '#ffd54f';
    ctx.shadowBlur = 10;
    box(motorX, rail, 11, 11, 6, '#ffd54f');
    ctx.restore();
  }

  function jaws(a: Pose, size: number, tone: string, span = size) {
    const top = a.y - size / 2 - 10;
    const color = a.grip > 0.5 ? tone : c.muted;
    box(a.x, top, 44, 11, 5, c.base, color);
    for (const dir of [-1, 1]) {
      const joint = a.x + dir * 19;
      const edge = a.x + dir * (span / 2 + 4 + (1 - a.grip) * 7);
      line(joint, top, edge, top + 12, color, 5);
      line(edge, top + 12, edge, top + 33, color, 5);
      line(edge, top + 33, edge - dir * 4, top + 33, color, 5);
      box(joint, top, 6, 6, 3, c.metal);
    }
  }

  function pointer(label: string, x: number, y: number, color: string) {
    box(x, y, Math.max(30, label.length * 11 + 12), 25, 7, c.panel, color, 1.5);
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 12);
    ctx.lineTo(x, y - 18);
    ctx.lineTo(x + 5, y - 12);
    ctx.fillStyle = color;
    ctx.fill();
    text(label, x, y + 1, color, 17);
  }

  return { ctx, line, box, text, t, mix, track, motor, jaws, pointer };
}

export function drawClaws(canvas: HTMLCanvasElement, c: ReturnType<typeof readPalette>,
  id: SortId, prev: Frame, f: Frame, progress: number) {
  const merge = id === 'sorting-3';
  const quick = id === 'sorting-4';
  const rail = merge || quick ? 76 : 44;
  const { ctx, line, box, text, t, mix, track, motor, jaws, pointer } = stage(canvas, c, merge ? 522 : 466, rail, progress);
  const pitch = merge ? 86 : 108;
  const xAt = (i: number) => 410 + (i - 2.5) * pitch;
  const size = merge ? 66 : 72;
  const heights: Record<Height, number> = merge
    ? { rest: 152, high: 158, low: 158, a: 248, tmp: 412 }
    : quick ? { rest: 150, high: 158, low: 249, a: 345, tmp: 412 }
    : id === 'sorting-2' ? { rest: 116, high: 160, low: 257, a: 354, tmp: 412 }
    : { rest: 124, high: 134, low: 231, a: 332, tmp: 412 };
  const { L, mid, R, i, j, k } = f.vars;
  const inside = (x: number) => L == null || R == null || (x >= L && x <= R);

  // When a[k] is still occupied, the top row briefly opens a shaft for
  // the payload. Move its labels and pointers with the tile, never the data.
  function offset(frame: Frame, index: number) {
    if (!merge) return 0;
    const { mid, L, R } = frame.vars;
    if (mid != null && (frame.phase === 'split' || (frame.phase === 'advance' && frame.vars.k == null))) {
      return index <= mid ? -14 : 14;
    }
    const claw = frame.arms[0];
    if (L == null || R == null || !claw) return 0;
    const passing = claw.y === 'tmp' || (frame.phase === 'carry' && claw.value != null);
    if (!passing || frame.a[claw.x] == null) return 0;
    return index < claw.x ? -pitch : pitch;
  }
  // Close the shaft only after the open jaws have cleared the upper row.
  const opening = f.phase === 'retract' && prev.arms[0]?.y === 'tmp'
    ? Math.max(0, (t - 0.84) / 0.16) : t;
  const slot = (index: number) => xAt(index) + offset(prev, index) * (1 - opening) + offset(f, index) * opening;
  const tone = c[f.tone];
  function tile(x: number, y: number, value: number, color: string, active: boolean) {
    box(x, y, size, size, 12, c.base, color, active ? 3 : 2);
    ctx.save();
    ctx.globalAlpha *= active ? 0.2 : 0.05;
    box(x, y, size - 3, size - 3, 10, color);
    ctx.restore();
    text(value, x, y + 1, active ? color : c.ink, 34);
  }

  // Range brackets have their own lane, above the motors or below pointers.
  if (L != null && R != null) {
    const y = 35;
    const x1 = slot(L), x2 = slot(R);
    line(x1 - 32, y, x2 + 32, y, c.cyan);
    for (const x of [x1 - 32, x2 + 32]) line(x, y, x, y - 9, c.cyan);
    const labels = new Map<number, string[]>();
    for (const [name, pos] of [['L', L], ['mid', mid], ['R', R]] as const) {
      if (pos != null) labels.set(pos, [...(labels.get(pos) ?? []), name]);
    }
    labels.forEach((names, pos) => text(names.join('·'), slot(pos), y - 17, c.cyan, 18));
    if (mid != null) {
      const split = (slot(mid) + slot(mid + 1)) / 2;
      ctx.setLineDash([5, 6]);
      line(split, y - 18, split, y + 10, c.gold);
      line(split, heights.a - 45, split, heights.a + 52, c.gold);
      ctx.setLineDash([]);
    }
  }
  track();

  const arms = f.arms.map((target, index) => {
    // Keep the winning arm on its own track when a two-head comparison
    // becomes a single pickup, including a right-side win.
    const old = (prev.arms.length > f.arms.length ? prev.arms.find(a => a.x === target.x) : null)
      ?? prev.arms[index] ?? target;
    return {
      x: xAt(mix(old.x, target.x)), y: mix(heights[old.y], heights[target.y]),
      grip: mix(+old.closed, +target.closed), value: target.value,
    };
  });
  const spread = arms.length === 2 ? Math.max(0, (66 - Math.abs(arms[0].x - arms[1].x)) / 2) : 0;
  const order = arms.length === 2 && arms[0].x > arms[1].x ? -1 : 1;
  const motors = arms.map((a, n) => a.x + (n ? 1 : -1) * spread * order);
  arms.forEach((a, n) => {
    motor(a, size, motors[n]);
  });

  for (const row of (merge ? ['a', 'tmp'] : ['a']) as ('a' | 'tmp')[]) {
    const main = row === 'a', y = heights[row];
    text(row + '[]', 40, y, main ? c.cyan : c.gold, 21);
    f[row].forEach((value, index) => {
      const x = main ? slot(index) : xAt(index);
      const settled = main && f.sorted.includes(index);
      const active = main ? f.focus.includes(index) : index === k;
      const color = active && f.phase === 'output' ? c.gold : settled ? c.green : active ? tone : main ? c.cyan : c.gold;
      ctx.save();
      if (!inside(index) && !settled) ctx.globalAlpha = 0.46;
      if (value === null) {
        ctx.setLineDash([5, 6]);
        box(x, y, size, size, 12, c.bg, active ? color : c.metal, active ? 2.5 : 1.5);
        ctx.setLineDash([]);
      } else tile(x, y, value, color, active || settled || !main);
      if (settled || (main && index < f.ordered)) {
        line(x - 27, y + size / 2 + 6, x + 27, y + size / 2 + 6, settled ? c.green : c.cyan, 4);
      }
      // Keep labels out of the vertical transfer path, including copy back.
      const transit = merge && main && arms.some(a => a.y + size / 2 >= y + 40 && Math.abs(a.x - x) < 40);
      const labelX = transit ? x + (mid != null && index === mid + 1 ? 44 : -44) : x;
      text(index, labelX, y + 55, active ? c.ink : c.muted, 19);
      const labels: string[] = [];
      if (main) {
        if (index === i && id !== 'sorting-1' && (!merge || mid == null || i <= mid)) labels.push('i');
        if (index === j && (!merge || R == null || j <= R)) labels.push('j');
        if (index === f.pivotAt) labels.push('pivot');
        if (index === k && f.phase === 'output') labels.push('k');
      } else if (index === k && R != null && index <= R) labels.push('k');
      if (labels.length) pointer(labels.join('·'), labelX, y + 84, labels.includes('pivot') || !main ? c.gold : c.cyan);
      ctx.restore();
    });
  }
  if (f.dock) {
    const x = xAt(f.dock.x);
    tile(x, heights.high, f.dock.value, c.gold, true);
    line(x - 35, heights.high + 42, x + 35, heights.high + 42, c.gold, 3);
    box(x + 58, heights.high, 37, 26, 6, c.base);
    text('key', x + 58, heights.high + 1, c.gold, 17);
  }

  // Cables sit behind the numbers. Two staggered lift heights keep the
  // blocks readable even at the exact midpoint of a swap.
  arms.forEach(a => {
    if (a.value != null) tile(a.x, a.y, a.value, tone, true);
    jaws(a, size, tone);
  });
}

export function cellTone(frame: Frame, index: number): Tone | undefined {
  if (frame.phase === 'output' && frame.focus.includes(index)) return 'gold';
  if (frame.sorted.includes(index)) return 'green';
  if (frame.focus.includes(index)) return frame.tone;
  return index < frame.ordered ? 'cyan' : undefined;
}
