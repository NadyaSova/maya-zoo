import { describe, expect, it } from 'vitest';
import { leavePrints, type Trail } from './tracks';

const start: Trail = { at: { x: 0, y: 0 }, count: 0 };

describe('leavePrints', () => {
  it('прошёл меньше шага — следов нет, дорога копится', () => {
    const a = leavePrints(start, { x: 6, y: 0 }, 10, 2);
    expect(a.prints).toEqual([]);
    expect(leavePrints(a.trail, { x: 12, y: 0 }, 10, 2).prints).toHaveLength(1);
  });

  it('отпечатки через равные шаги, по очереди с двух сторон дороги', () => {
    const { trail, prints } = leavePrints(start, { x: 35, y: 0 }, 10, 2);
    expect(prints.map((p) => [p.x, p.y, p.side])).toEqual([
      [10, -2, -1],
      [20, 2, 1],
      [30, -2, -1],
    ]);
    expect(trail).toEqual({ at: { x: 30, y: 0 }, count: 3 });
    expect(leavePrints(trail, { x: 40, y: 0 }, 10, 2).prints[0]!.side).toBe(1);
  });

  it('отпечаток повёрнут по ходу', () => {
    expect(leavePrints(start, { x: 0, y: 10 }, 10, 0).prints[0]!.deg).toBeCloseTo(90);
    expect(leavePrints(start, { x: 0, y: -10 }, 10, 0).prints[0]!.deg).toBeCloseTo(-90);
  });

  it('сколько раз ни спрашивай по дороге, отпечатков столько же', () => {
    let trail = start;
    let n = 0;
    for (let x = 1; x <= 100; x++) {
      const r = leavePrints(trail, { x, y: 0 }, 9.5, 2);
      trail = r.trail;
      n += r.prints.length;
    }
    expect(n).toBeGreaterThanOrEqual(9);
    expect(n).toBeLessThanOrEqual(10);
  });
});
