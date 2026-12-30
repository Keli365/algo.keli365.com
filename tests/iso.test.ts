import { describe, expect, it } from 'vitest';
import {
  ISO_COS,
  ISO_SIN,
  getBounds,
  isoArcPath,
  isoArrow,
  isoBox,
  isoCurvePoint,
  isoProject,
  polygonPoints,
  roundTo,
} from '../src/engine/iso';

function parsePolygon(points: string): Array<[number, number]> {
  return points.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return [x, y];
  });
}

describe('isoProject', () => {
  it('projects the origin to the screen origin', () => {
    expect(isoProject(0, 0)).toEqual({ x: 0, y: 0 });
    expect(isoProject(0, 0, 5)).toEqual({ x: 0, y: -5 });
  });

  it('moves +x to the lower-right, +y to the lower-left, +z straight up', () => {
    const o = isoProject(0, 0, 0, 10);
    const px = isoProject(1, 0, 0, 10);
    const py = isoProject(0, 1, 0, 10);
    const pz = isoProject(0, 0, 1, 10);

    expect(px.x).toBeGreaterThan(o.x);
    expect(px.y).toBeGreaterThan(o.y);
    expect(py.x).toBeLessThan(o.x);
    expect(py.y).toBeGreaterThan(o.y);
    expect(pz.x).toBeCloseTo(o.x, 10);
    expect(pz.y).toBeLessThan(o.y);
    expect(px.x).toBeCloseTo(10 * ISO_COS, 10);
    expect(px.y).toBeCloseTo(10 * ISO_SIN, 10);
  });

  it('is monotonic along each axis', () => {
    let prev = isoProject(0, 2, 0, 12);
    for (let x = 1; x <= 8; x += 1) {
      const next = isoProject(x, 2, 0, 12);
      expect(next.x).toBeGreaterThan(prev.x);
      expect(next.y).toBeGreaterThan(prev.y);
      prev = next;
    }

    prev = isoProject(2, 0, 0, 12);
    for (let y = 1; y <= 8; y += 1) {
      const next = isoProject(2, y, 0, 12);
      expect(next.x).toBeLessThan(prev.x);
      expect(next.y).toBeGreaterThan(prev.y);
      prev = next;
    }

    prev = isoProject(2, 3, 0, 12);
    for (let z = 1; z <= 8; z += 1) {
      const next = isoProject(2, 3, z, 12);
      expect(next.x).toBeCloseTo(prev.x, 10);
      expect(next.y).toBeLessThan(prev.y);
      prev = next;
    }
  });

  it('scales linearly and stays finite for fractional coordinates', () => {
    const a = isoProject(1.25, -0.5, 2.75, 1);
    const b = isoProject(1.25, -0.5, 2.75, 3);
    expect(b.x).toBeCloseTo(a.x * 3, 10);
    expect(b.y).toBeCloseTo(a.y * 3, 10);
    for (const value of [a.x, a.y, b.x, b.y]) expect(Number.isFinite(value)).toBe(true);
  });
});

describe('isoBox', () => {
  const boxes = [
    { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, scale: 60 },
    { x: 2.5, y: -1.2, z: 0.4, w: 1.35, d: 0.9, h: 3.7, scale: 72 },
    { x: -3, y: 4.25, z: -0.2, w: 0.5, d: 2.1, h: 0.05, scale: 48 },
  ];

  it.each(boxes)('produces finite faces, vertices, shadow and bounds (%o)', (box) => {
    const geo = isoBox(box.x, box.y, box.z, box.w, box.d, box.h, box.scale);
    expect(geo.top).toHaveLength(4);
    expect(geo.left).toHaveLength(4);
    expect(geo.right).toHaveLength(4);
    expect(geo.shadow).toHaveLength(4);
    expect(geo.vertices.length).toBeGreaterThanOrEqual(8);

    for (const point of [...geo.vertices, ...geo.shadow, geo.centerTop, geo.centerBase, geo.anchor]) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.y)).toBe(true);
    }

    for (const poly of [geo.topPoints, geo.leftPoints, geo.rightPoints, geo.shadowPoints]) {
      const parsed = parsePolygon(poly);
      expect(parsed).toHaveLength(4);
      for (const [px, py] of parsed) {
        expect(Number.isFinite(px)).toBe(true);
        expect(Number.isFinite(py)).toBe(true);
      }
    }

    expect(Number.isNaN(Number(geo.topPoints.split(',')[0]))).toBe(false);
    expect(geo.bounds.minX).toBeLessThanOrEqual(geo.bounds.maxX);
    expect(geo.bounds.minY).toBeLessThanOrEqual(geo.bounds.maxY);

    for (const vertex of geo.vertices) {
      expect(vertex.x).toBeGreaterThanOrEqual(geo.bounds.minX - 1e-9);
      expect(vertex.x).toBeLessThanOrEqual(geo.bounds.maxX + 1e-9);
      expect(vertex.y).toBeGreaterThanOrEqual(geo.bounds.minY - 1e-9);
      expect(vertex.y).toBeLessThanOrEqual(geo.bounds.maxY + 1e-9);
    }
  });

  it('places the top face above the base and centers labels consistently', () => {
    const geo = isoBox(1, 2, 0.5, 1.2, 0.8, 2.5, 64);
    const expectedTop = isoProject(1 + 0.6, 2 + 0.4, 0.5 + 2.5, 64);
    expect(geo.centerTop.x).toBeCloseTo(expectedTop.x, 10);
    expect(geo.centerTop.y).toBeCloseTo(expectedTop.y, 10);
    expect(geo.centerBase.y).toBeGreaterThan(geo.centerTop.y);
    expect(geo.centerBase.y - geo.centerTop.y).toBeCloseTo(2.5 * 64, 10);
    expect(geo.anchor).toEqual(geo.centerTop);
  });

  it('keeps the shadow on the ground plane regardless of block elevation', () => {
    const low = isoBox(0, 0, 0, 1, 1, 1, 50);
    const high = isoBox(0, 0, 4, 1, 1, 1, 50);
    expect(high.shadowPoints).toBe(low.shadowPoints);
    expect(high.topPoints).not.toBe(low.topPoints);
  });

  it('rounds polygon coordinates to two decimals without producing NaN', () => {
    const geo = isoBox(0.333, 0.777, 1.111, 0.9, 0.9, 2.222, 63.5);
    const numbers = geo.topPoints.match(/-?\d+(\.\d+)?/g) ?? [];
    expect(numbers.length).toBe(8);
    for (const n of numbers) {
      expect(Number.isFinite(Number(n))).toBe(true);
      expect(n).not.toContain('NaN');
      expect(n.split('.')[1]?.length ?? 0).toBeLessThanOrEqual(2);
    }
    expect(roundTo(1.005, 2)).toBeTypeOf('number');
    expect(polygonPoints([])).toBe('');
    expect(getBounds([])).toEqual({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
  });
});

describe('isoArcPath / isoCurvePoint / isoArrow', () => {
  const from = { x: -120, y: 40 };
  const to = { x: 150, y: 90 };

  it('builds a cubic Bézier path with finite control values', () => {
    const path = isoArcPath(from, to, { lift: 40, bend: -0.2 });
    expect(path.startsWith('M ')).toBe(true);
    expect(path).toContain(' C ');
    const numbers = path.match(/-?\d+(\.\d+)?/g) ?? [];
    expect(numbers.length).toBe(8);
    for (const n of numbers) expect(Number.isFinite(Number(n))).toBe(true);
  });

  it('evaluates curve points between endpoints and lifts the midpoint', () => {
    const start = isoCurvePoint(from, to, 0, { lift: 30 });
    const mid = isoCurvePoint(from, to, 0.5, { lift: 30 });
    const end = isoCurvePoint(from, to, 1, { lift: 30 });
    expect(start.x).toBeCloseTo(from.x, 10);
    expect(start.y).toBeCloseTo(from.y, 10);
    expect(end.x).toBeCloseTo(to.x, 10);
    expect(end.y).toBeCloseTo(to.y, 10);
    expect(mid.x).toBeGreaterThan(from.x);
    expect(mid.x).toBeLessThan(to.x);
    expect(mid.y).toBeLessThan(Math.max(from.y, to.y));
    for (const p of [start, mid, end]) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  it('handles zero-length and vertical segments without NaN', () => {
    const same = isoArcPath(from, from, { lift: 20 });
    expect(same).not.toContain('NaN');
    const vertical = isoArrow({ x: 10, y: 100 }, { x: 10, y: 20 }, { trimEnd: 6, lift: 0 });
    expect(vertical.path).not.toContain('NaN');
    expect(vertical.from.y).toBe(100);
    // 终点沿弦向起点内缩 6px：从 (10, 100) 指向 (10, 20) 的箭头停在 y = 26。
    expect(vertical.to.y).toBeCloseTo(26, 10);
    for (const p of [vertical.from, vertical.to, vertical.control1, vertical.control2]) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  it('trims arrow endpoints along the chord', () => {
    const arrow = isoArrow(from, to, { trimStart: 10, trimEnd: 8, lift: 24, bend: 0.1 });
    const chord = Math.hypot(to.x - from.x, to.y - from.y);
    expect(Math.hypot(arrow.to.x - from.x, arrow.to.y - from.y)).toBeCloseTo(chord - 8, 1);
    expect(Math.hypot(to.x - arrow.from.x, to.y - arrow.from.y)).toBeCloseTo(chord - 10, 1);
    expect(arrow.path).not.toContain('NaN');
  });
});
