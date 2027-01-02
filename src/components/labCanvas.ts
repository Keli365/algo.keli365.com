import { at, port, type Cell, type LabArm, type LabFrame, type Slot } from '../engine/claw/lab';
import type { Tone } from '../engine/claw/timeline';
import { stage, type Palette } from './clawCanvas';

export function labTone(f: LabFrame, i: number, row: Slot['row'] = 'a'): Tone | undefined {
  if (f.arms.some(a => a.x === i && a.row === row)) return f.tone;
  if (row === 'a' && f.marked.includes(i)) return f.layout === 'scan' ? 'cyan' : 'green';
  if (row === 'aux' && f.layout === 'scan' && i === 0 && f.counts[0]) return 'green';
  if (row === 'aux' && f.layout === 'resize' && f.aux[i] !== null) return 'green';
  if (row === 'aux' && f.layout === 'brackets' && i <= Number(f.vars.i)) return 'green';
  return undefined;
}

export function rowName(f: LabFrame) {
  switch (f.layout) {
    case 'queue': case 'ring': return 'q[]';
    case 'stack': case 'brackets': return 'st';
    case 'calls': return 'frames';
    case 'list': return 'nodes';
    case 'growth': return 'ops';
    default: return 'a[]';
  }
}

// Positions use physical slots, not element values. The top row of the resize
// scene occupies the right half, leaving a clear descent to buf[0..3].
function position(f: LabFrame, { row, x: i }: Slot): [number, number] {
  if (row === 'port') {
    if (f.layout === 'stack' || f.layout === 'calls') return [155, 284];
    if (f.layout === 'brackets') return [682, 300];
    if (f.layout === 'list') return [686, 184];
    return [687, 214];
  }
  const aux = row === 'aux';
  switch (f.layout) {
    case 'growth': return [164 + 156 * i, aux ? 348 : 203];
    case 'scan': return [134 + 80 * i, aux ? 354 : 203];
    case 'binary': return [74 + 68 * i, 258];
    case 'pairs': return [93 + 82 * i, 245];
    case 'address': return [88 + 122 * i, 265];
    case 'shift': return [78 + 102 * i, 279];
    case 'resize': return aux || f.a.length === 8 ? [130 + 80 * i, 353] : [450 + 80 * i, 212];
    case 'list': return [80 + 180 * i, 284];
    case 'stack': return [404, 370 - i * 80];
    case 'calls': return [404, 383 - i * 67];
    case 'brackets': return aux ? [70 + i * 83, 298] : [492, 370 - i * 80];
    case 'queue': case 'ring': return [86 + 102 * i, 220];
  }
}

function pose(f: LabFrame, arm: LabArm) {
  const [x, center] = position(f, arm);
  const y = arm.height === 'tile' ? center : arm.height === 'carry' ? 111 : 119;
  return { x, y, grip: +arm.closed };
}

export function drawLab(canvas: HTMLCanvasElement, c: Palette, prev: LabFrame, f: LabFrame, progress: number) {
  const { ctx, line, box, text, t, mix, track, motor, jaws, pointer } = stage(canvas, c, 440, 38, progress);
  const { layout, vars } = f;
  const stack = layout === 'stack' || layout === 'calls' || layout === 'brackets';
  const queue = layout === 'queue' || layout === 'ring';
  const size = layout === 'binary' ? 49 : layout === 'calls' ? 50 : layout === 'list' ? 70 : 60;
  const span = layout === 'growth' ? 118 : layout === 'calls' || layout === 'list' ? 106 : size;
  const tone = c[f.tone];
  const xAt = (i: number) => position(f, at(i))[0];
  const yAt = (i: number) => position(f, at(i))[1];

  function arrow(x: number, y: number, end: number, color: string) {
    const dir = Math.sign(end - x);
    line(x, y, end, y, color, 3);
    for (const dy of [-5, 5]) line(end, y, end - dir * 7, y + dy, color, 3);
  }

  function tile(x: number, y: number, value: Cell, color: string, active: boolean) {
    if (value === null) {
      ctx.setLineDash([5, 6]);
      box(x, y, span, size, 10, c.bg, active ? color : c.metal, active ? 3 : 1.5);
      ctx.setLineDash([]);
      return;
    }
    box(x, y, span, size, 10, c.base, color, active ? 3 : 2);
    ctx.save();
    ctx.globalAlpha *= active ? 0.2 : 0.05;
    box(x, y, span - 3, size - 3, 9, color);
    ctx.restore();
    text(value, x, y + 1, active ? color : c.ink, layout === 'calls' ? 22 : size < 55 ? 27 : 32);
  }

  function slot(row: Slot['row'], i: number, color = c.cyan) {
    const [x, y] = position(f, at(i, row));
    const state = labTone(f, i, row);
    tile(x, y, f[row][i], state ? c[state] : color, !!state);
  }

  function marker(i: number, keys: string[], y: number) {
    const names = keys.filter(key => vars[key] === i);
    if (names.length) pointer(names.join('·'), xAt(i), y, names.includes('mid') ? c.gold : c.cyan);
  }

  track();
  const arms = f.arms.map((arm, i) => {
    const target = pose(f, arm);
    const old = prev.arms[i] && prev.layout === layout ? pose(prev, prev.arms[i]) : target;
    return { x: mix(old.x, target.x), y: mix(old.y, target.y), grip: mix(old.grip, target.grip), value: arm.value };
  });
  for (const arm of arms) motor(arm, size);

  if (layout === 'growth') {
    const labels = ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'];
    text(`n=${vars.n ?? 16}`, 59, 203, c.cyan, 22);
    labels.forEach((label, i) => {
      slot('a', i);
      text(label, xAt(i), 263, c.ink, 23);
    });
    if (f.aux.length) {
      text('n=16', 59, 348, c.muted, 22);
      f.aux.forEach((_, i) => slot('aux', i, c.metal));
    } else {
      text('1', xAt(0), 347, c.muted, 24);
      text('⌊log₂ n⌋+1', xAt(1), 347, c.muted, 21);
      text('n', xAt(2), 347, c.muted, 24);
      text('n × n', xAt(3), 347, c.muted, 24);
    }
  } else if (layout === 'scan') {
    if (vars.target) text('O(n)', 55, 203, c.cyan, 23);
    text('O(1)', 55, 354, c.green, 23);
    f.a.forEach((_, i) => {
      if (vars.target) {
        slot('a', i);
        text(i, xAt(i), 257, c.muted, 21);
      }
      slot('aux', i, c.metal);
      text(i, xAt(i), 408, c.muted, 21);
    });
  } else if (layout === 'list') {
    const addresses = ['0x200', '0x240', '0x2C0', '0x280'];
    f.a.forEach((v, i) => {
      const x = xAt(i), y = yAt(i);
      if (v === null && i === 2 && f.port[0] == null && !arms[0].value) return;
      slot('a', i);
      text(addresses[i], x, y + 60, c.muted, 19);
      if (v === null) return;
      const next = f.links[i];
      const changed = prev.links[i] !== next;
      const color = changed || next === 2 || i === 2 ? c.green : c.cyan;
      if (changed) ctx.globalAlpha = 0.3 + 0.7 * t;
      const from = x + span / 2 + 6;
      if (next === null) {
        arrow(from, y, from + 15, c.muted);
        text('∅', from + 37, y, c.muted, 25);
      } else if (next === i + 1) {
        arrow(from, y, xAt(next) - span / 2 - 8, color);
      } else {
        const end = xAt(next) - 80;
        line(from, y, from + 20, y, color, 3);
        line(from + 20, y, from + 20, 401, color, 3);
        line(from + 20, 401, end, 401, color, 3);
        line(end, 401, end, y + 21, color, 3);
        arrow(end, y + 21, end + 20, color);
      }
      ctx.globalAlpha = 1;
      const labels = [i === 0 && 'head', vars.prev === v && 'prev', vars.node === v && 'node', vars.p === v && 'p'].filter(Boolean);
      if (labels.length) pointer(labels.join('·'), x, 380, c.gold);
    });
  } else if (stack) {
    const x = xAt(0), base = yAt(0) + size / 2 + 9;
    const side = span / 2 + 26;
    for (const dx of [-side, side]) line(x + dx, yAt(f.a.length - 1) - 30, x + dx, base, c.metal, 4);
    line(x - side, base, x + side, base, c.metal, 4);
    f.a.forEach((v, i) => {
      if (v !== null) slot('a', i);
      text(i, x - side - 22, yAt(i), c.muted, 20);
    });
    const top = Number(vars.top);
    const y = top < 0 ? base : yAt(top);
    arrow(x + side + 40, y, x + side + 10, c.gold);
    text('top', x + side + 70, y, c.gold, 21);
    if (layout === 'brackets') {
      f.aux.forEach((_, i) => {
        slot('aux', i, c.metal);
        const [tx, ty] = position(f, at(i, 'aux'));
        text(i, tx, ty + 54, c.muted, 19);
        if (i === vars.i) pointer('i', tx, ty + 87, c.gold);
      });
      text('s[]', 196, 410, c.cyan, 23);
    } else {
      text(layout === 'calls' ? 'fact(n)' : 'LIFO', 155, 373, c.cyan, 24);
    }
  } else if (layout === 'resize') {
    const switched = f.a.length === 8;
    if (!switched) text('a[]', 52, 212, c.cyan, 23);
    if (switched || f.aux.length) text(switched ? 'a[]' : 'buf[]', 52, 353, c.gold, 21);
    for (const row of ['a', 'aux'] as const) {
      f[row].forEach((_, i) => {
        const [x, y] = position(f, at(i, row));
        slot(row, i, row === 'aux' || switched ? c.gold : c.cyan);
        text(i, x, y + 54, c.muted, 20);
      });
    }
  } else {
    const left = Number(vars.L ?? 0), right = Number(vars.R ?? f.a.length - 1);
    f.a.forEach((_, i) => {
      const x = xAt(i), y = yAt(i);
      ctx.save();
      if (i < left || i > right) ctx.globalAlpha = 0.39;
      slot('a', i);
      text(i, x, y + 54, c.muted, 20);
      ctx.restore();
      if (layout === 'binary') marker(i, ['L', 'mid', 'R'], 353);
      if (layout === 'pairs') marker(i, ['i', 'j'], 335);
      if (layout === 'shift') marker(i, ['i', 'pos'], 370);
      if (layout === 'address') {
        text('0x' + (256 + i * 4).toString(16).toUpperCase(), x, 355, i === vars.i ? c.gold : c.muted, 23);
        marker(i, ['i', 'j'], 396);
      }
    });
    if (layout === 'binary') {
      const x1 = xAt(left) - 25, x2 = xAt(right) + 25;
      line(x1, 389, x2, 389, c.cyan, 3);
      for (const x of [x1, x2]) line(x, 380, x, 389, c.cyan, 3);
    }
    if (layout === 'pairs') {
      for (let i = 0; i < 28; ++i) box(83 + i * 22, 395, 16, 12, 3, i < f.counts[0] ? c.cyan : c.border);
    }
    if (queue) {
      const ring = layout === 'ring';
      const wraps = (key: 'head' | 'tail') => ring && prev.vars[key] === 5 && vars[key] === 0;
      const wrap = wraps('head') || wraps('tail');
      if (ring) {
        for (let i = 0; i < 5; ++i) arrow(xAt(i) + 39, 220, xAt(i + 1) - 39, c.metal);
        const color = wrap ? c.gold : c.cyan;
        for (const [i, offset] of [[0, -50], [5, 50]]) {
          const x = xAt(i) + offset;
          line(x, 249, x, 398, color, 3);
          line(x, 249, xAt(i) + offset * 0.74, 249, color, 3);
        }
        arrow(xAt(5) + 50, 398, xAt(0) - 50, color);
        if (!wrap || t === 1) {
          box(341, 398, 256, 34, 9, c.panel, color);
          text('(5 + 1) % 6 = 0', 341, 399, color, 21);
        }
      } else {
        line(xAt(6) - 51, 265, xAt(6) - 51, 364, c.pink, 3);
        text('cap', xAt(6), 280, c.pink, 20);
        for (let i = 0; i < Number(vars.head); i++) {
          line(xAt(i) - 17, 237, xAt(i) + 17, 203, c.pink, 3);
        }
      }
      for (const key of ['head', 'tail'] as const) {
        const y = key === 'head' ? 310 : 350;
        // Use the return lane for 5 → 0 instead of sliding across live slots.
        const travel = wraps(key) ? Math.max(0, Math.min(1, (t - 0.2) / 0.6)) : t;
        const drop = wraps(key) ? Math.min(1, 5 * t, 5 * (1 - t)) : 0;
        const start = xAt(Number(prev.vars[key])), end = xAt(Number(vars[key]));
        pointer(key, start + (end - start) * travel, y + (398 - y) * drop, key === 'head' ? c.cyan : c.gold);
      }
    }
  }

  if (f.port[0] != null) {
    const [x, y] = position(f, port);
    const color = f.arms[0].row === 'port' ? tone : c.gold;
    tile(x, y, f.port[0], color, true);
    line(x - span / 2, y + size / 2 + 6, x + span / 2, y + size / 2 + 6, color, 3);
  }
  for (const arm of arms) {
    if (arm.value != null) tile(arm.x, arm.y, arm.value, tone, true);
    jaws(arm, size, tone, span);
  }
}
