import { describe, expect, it } from 'vitest';
import { createRng } from '../logic/rng';
import {
  animalSize,
  fieldFor,
  freeWanderTarget,
  HOME_GAP,
  isClear,
  layoutAnimals,
  MIN_SIZE,
  wanderTarget,
  type Box,
  type Field,
  type Point,
} from './layout';

/** Вольер на планшете 1280×800: три четверти ширины. */
const BOX: Box = { w: 960, h: 800 };

function randomPlaces(n: number, seed: number) {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => ({ x: rng(), y: rng() }));
}

function inField(p: Point, f: Field): boolean {
  return p.x >= f.left - 1e-6 && p.x <= f.right + 1e-6 && p.y >= f.top - 1e-6 && p.y <= f.bottom + 1e-6;
}

describe('animalSize', () => {
  it('до 10 зверьков — все крупные и одного размера', () => {
    expect(animalSize(1, BOX)).toBe(animalSize(10, BOX));
    expect(animalSize(10, BOX)).toBeGreaterThanOrEqual(150);
  });

  it('дальше уменьшаются, но не меньше 70 px', () => {
    expect(animalSize(30, BOX)).toBeLessThan(animalSize(10, BOX));
    expect(animalSize(30, BOX)).toBeGreaterThan(MIN_SIZE);
    expect(animalSize(100, BOX)).toBe(MIN_SIZE);
  });
});

describe('layoutAnimals', () => {
  it.each([5, 30, 60])('%i зверьков не налезают друг на друга и стоят в вольере', (n) => {
    for (const seed of [1, 2, 3]) {
      const { size, field, homes } = layoutAnimals(randomPlaces(n, seed), BOX);
      expect(homes).toHaveLength(n);
      for (const h of homes) expect(inField(h, field)).toBe(true);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const dx = (homes[i]!.x - homes[j]!.x) / (size * 0.75);
          const dy = (homes[i]!.y - homes[j]!.y) / (size * 0.55);
          expect(Math.hypot(dx, dy)).toBeGreaterThan(0.99);
        }
      }
    }
  });

  it('одинаковые места — одинаковая раскладка', () => {
    const places = randomPlaces(30, 7);
    expect(layoutAnimals(places, BOX)).toEqual(layoutAnimals(places, BOX));
  });

  it('зверьки в одной точке расходятся', () => {
    const { homes } = layoutAnimals([{ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }], BOX);
    expect(new Set(homes.map((h) => `${h.x},${h.y}`)).size).toBe(3);
  });

  it('рисунок не заходит на забор и за края', () => {
    const size = animalSize(1, BOX);
    const f = fieldFor(BOX, size);
    expect(f.left - size / 2).toBeGreaterThanOrEqual(0);
    expect(f.right + size / 2).toBeLessThanOrEqual(BOX.w);
    expect(f.top - size).toBeGreaterThanOrEqual(BOX.h * 0.1 - size * 0.2);
    expect(f.bottom).toBeLessThanOrEqual(BOX.h);
  });
});

describe('wanderTarget', () => {
  it('недалеко от дома и в пределах вольера', () => {
    const rng = createRng(5);
    const f = fieldFor(BOX, 100);
    const homes = [
      { x: f.left, y: f.top },
      { x: (f.left + f.right) / 2, y: (f.top + f.bottom) / 2 },
      { x: f.right, y: f.bottom },
    ];
    for (const home of homes) {
      for (let i = 0; i < 200; i++) {
        const t = wanderTarget(home, 60, f, rng);
        expect(inField(t, f)).toBe(true);
        expect(Math.hypot(t.x - home.x, t.y - home.y)).toBeLessThanOrEqual(60 + 1e-6);
      }
    }
  });
});

describe('freeWanderTarget', () => {
  const size = 100;
  const f = fieldFor(BOX, size);
  const home = { x: 480, y: 500 };

  it('не выбирает точку рядом с соседом', () => {
    const rng = createRng(9);
    const others = [
      { x: 540, y: 500 },
      { x: 420, y: 530 },
    ];
    let found = 0;
    for (let i = 0; i < 200; i++) {
      const t = freeWanderTarget(home, 120, f, others, size, HOME_GAP, rng);
      if (!t) continue;
      found++;
      expect(isClear(t, others, size, HOME_GAP)).toBe(true);
    }
    expect(found).toBeGreaterThan(100);
  });

  it('если вокруг всё занято — остаётся на месте (null)', () => {
    const ring = Array.from({ length: 24 }, (_, i) => ({
      x: home.x + Math.cos((i / 24) * 2 * Math.PI) * 40,
      y: home.y + Math.sin((i / 24) * 2 * Math.PI) * 20,
    }));
    expect(freeWanderTarget(home, 60, f, [...ring, home], size, HOME_GAP, createRng(1))).toBeNull();
  });
});
