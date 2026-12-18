import { describe, expect, it } from 'vitest';
import { createRng } from '../logic/rng';
import { BED } from '../art/points';
import {
  animalSize,
  BED_SPOT,
  BED_ENTRY_Y,
  bedEntry,
  bedRoute,
  nearBed,
  PASS_GAP,
  wayAround,
  bedWay,
  bedField,
  bottomMargin,
  fieldFor,
  freeWanderTarget,
  HOME_GAP,
  homeRoute,
  isClear,
  layoutAnimals,
  MIN_SIZE,
  placeIn,
  shareIn,
  spread,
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

  it.each([10, 30])('%i зверьков разного размера: крупным больше места до соседей и до краёв', (n) => {
    const scales = [1, 1.1, 1.5];
    const places = randomPlaces(n, 4).map((p, i) => ({ ...p, scale: scales[i % 3]! }));
    const { size, fields, homes } = layoutAnimals(places, BOX);
    for (let i = 0; i < n; i++) {
      const f = fields[i]!;
      const side = size * places[i]!.scale;
      expect(inField(homes[i]!, f)).toBe(true);
      expect(f.left - side / 2).toBeGreaterThanOrEqual(0);
      expect(f.right + side / 2).toBeLessThanOrEqual(BOX.w);
      for (let j = i + 1; j < n; j++) {
        const need = (places[i]!.scale + places[j]!.scale) / 2;
        const dx = (homes[i]!.x - homes[j]!.x) / (size * 0.75);
        const dy = (homes[i]!.y - homes[j]!.y) / (size * 0.55);
        expect(Math.hypot(dx, dy)).toBeGreaterThan(need - 0.01);
      }
    }
  });

  it('крупные зверьки занимают больше места: хомяки мельче, чем в вольере из одних хомяков', () => {
    const places = randomPlaces(20, 5);
    const hamsters = layoutAnimals(places, BOX).size;
    const mixed = layoutAnimals(places.map((p) => ({ ...p, scale: 1.3 })), BOX).size;
    expect(mixed).toBeLessThan(hamsters);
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

  it('снизу запас: лапы не ближе 5% высоты к нижнему краю (от 12 до 40 px)', () => {
    expect(fieldFor({ w: 1000, h: 681 }, 150).bottom).toBeCloseTo(681 - 34.05);
    expect(fieldFor({ w: 800, h: 200 }, 70).bottom).toBe(200 - 12);
    expect(fieldFor({ w: 1600, h: 1000 }, 170).bottom).toBe(1000 - 40);
  });

  it('дома и прогулки не ниже поля', () => {
    const box = { w: 1000, h: 681 };
    const { fields, homes, radius } = layoutAnimals(randomPlaces(30, 7), box);
    const rng = createRng(3);
    homes.forEach((h, i) => {
      expect(h.y).toBeLessThanOrEqual(box.h - 34);
      expect(wanderTarget(h, radius, fields[i]!, rng).y).toBeLessThanOrEqual(box.h - 34);
    });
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

  it('крупному соседу нужно больше места', () => {
    const p = { x: 480 + size * 0.75 * 1.05, y: 500 };
    expect(isClear(p, [{ ...home, s: 1 }], size, HOME_GAP)).toBe(true);
    expect(isClear(p, [{ ...home, s: 1.5 }], size, HOME_GAP)).toBe(false);
    expect(isClear(p, [{ ...home, s: 1 }], size, HOME_GAP, 1.5)).toBe(false);
  });

  it('если вокруг всё занято — остаётся на месте (null)', () => {
    const ring = Array.from({ length: 24 }, (_, i) => ({
      x: home.x + Math.cos((i / 24) * 2 * Math.PI) * 40,
      y: home.y + Math.sin((i / 24) * 2 * Math.PI) * 20,
    }));
    expect(freeWanderTarget(home, 60, f, [...ring, home], size, HOME_GAP, createRng(1))).toBeNull();
  });
});

describe('лежанки в вольере', () => {
  /** Вольер на планшете 1204×681: без панели заданий. */
  const TABLET: Box = { w: 1000, h: 681 };
  const BEDS = [
    { x: 0.2, y: 0.3 },
    { x: 0.8, y: 0.5 },
    { x: 0.4, y: 0.9 },
  ];

  it('лежанка не вылезает за вольер и не уходит под нижний запас', () => {
    for (const size of [MIN_SIZE, 120, 170]) {
      const f = bedField(TABLET, size);
      const k = size / 200;
      expect(f.left + BED.left * k).toBeGreaterThanOrEqual(-1e-9);
      expect(f.right + BED.right * k).toBeLessThanOrEqual(TABLET.w + 1e-9);
      expect(f.bottom + BED.base * k).toBeLessThanOrEqual(TABLET.h - bottomMargin(TABLET.h) + 1e-9);
      expect(f.top).toBeGreaterThanOrEqual(TABLET.h * 0.1);
    }
  });

  it('к лежанке у самого забора есть дорога: за задним бортиком остаётся проход', () => {
    // Раньше верх поля лежанки совпадал с полем хомяка, и ко входу сзади не находилось дороги ни у кого.
    for (const n of [6, 26]) {
      for (const seed of [1, 2, 3]) {
        for (const x of [0.1, 0.5, 0.9]) {
          const { size, homes, fields, beds } = layoutAnimals(randomPlaces(n, seed), TABLET, [{ x, y: 0 }]);
          const lift = size * 0.05;
          const spots = homes.map((h) => ({ ...h, s: 1 }));
          const reach = homes.filter((h, i) => bedRoute(beds[0]!, h, spots.filter((_, j) => j !== i), size, 1, lift, fields[i]!));
          expect(reach.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('место — доли поля лежанки, туда и обратно', () => {
    const f = bedField(TABLET, 100);
    const p = placeIn(0.25, 0.75, f);
    expect(shareIn(p, f).x).toBeCloseTo(0.25);
    expect(shareIn(p, f).y).toBeCloseTo(0.75);
  });

  it('лежанки стоят там, где их поставили, а дома 30 зверьков — не на лежанках', () => {
    for (const seed of [1, 2, 3]) {
      const { size, homes, beds, bedField: bf } = layoutAnimals(randomPlaces(30, seed), TABLET, BEDS);
      expect(beds).toHaveLength(3);
      beds.forEach((b, i) => {
        const placed = placeIn(BEDS[i]!.x, BEDS[i]!.y, bf);
        expect(b.x).toBeCloseTo(placed.x);
        expect(b.y).toBeCloseTo(placed.y);
      });
      const bedSpots = beds.map((b) => ({ ...b, s: BED_SPOT }));
      for (const h of homes) expect(isClear(h, bedSpots, size * 0.99, HOME_GAP)).toBe(true);
    }
  });

  it('лежанки в одном месте расходятся, но остаются в вольере', () => {
    const { beds, bedField: bf, size } = layoutAnimals([], TABLET, [BEDS[0]!, BEDS[0]!, BEDS[0]!]);
    for (let i = 0; i < 3; i++) {
      expect(inField(beds[i]!, bf)).toBe(true);
      for (let j = i + 1; j < 3; j++) {
        const dx = (beds[i]!.x - beds[j]!.x) / (size * 0.75);
        const dy = (beds[i]!.y - beds[j]!.y) / (size * 0.55);
        expect(Math.hypot(dx, dy)).toBeGreaterThan(BED_SPOT - 0.01);
      }
    }
  });

  it('лежанка занимает место: зверьки мельче', () => {
    const places = randomPlaces(20, 5);
    expect(layoutAnimals(places, TABLET, BEDS).size).toBeLessThan(layoutAnimals(places, TABLET).size);
  });

  it('прогулка не выбирает точку на лежанке', () => {
    const size = 100;
    const f = fieldFor(TABLET, size);
    const bed = { x: 500, y: 400, s: BED_SPOT };
    const rng = createRng(9);
    for (let i = 0; i < 200; i++) {
      const t = freeWanderTarget({ x: 480, y: 420 }, 120, f, [bed], size, HOME_GAP, rng);
      if (t) expect(isClear(t, [bed], size, HOME_GAP)).toBe(true);
    }
  });

  it('неподвижная точка не двигается, другие отходят от неё на всё расстояние', () => {
    const f = fieldFor(TABLET, 100);
    const [fixed, free] = spread([{ x: 500, y: 400, s: BED_SPOT, fixed: true }, { x: 505, y: 400 }], 100, f);
    expect(fixed).toEqual({ x: 500, y: 400 });
    expect(Math.hypot((free!.x - 500) / 75, (free!.y - 400) / 55)).toBeGreaterThan((BED_SPOT + 1) / 2 - 0.01);
  });
});

describe('bedWay: дорога в лежанку через задний бортик', () => {
  const SIZE = 100;
  const K = SIZE / 200;
  const LIFT = 5;
  const FIELD: Field = { left: 50, right: 950, top: 120, bottom: 640 };
  const BED_AT: Point = { x: 500, y: 400 };
  /**
   * Внешний край бортика с рамой (src/art/bed.tsx: OUTER и FRAME), px: лапы не должны в него заходить.
   * Овал с серединой на −22: вверх на 68 (верх бортика — −90), вниз — на 68 и ещё рама 12.
   */
  const onBed = (feet: Point, bed: Point) => {
    const dy = feet.y - (bed.y - 22 * K);
    return ((feet.x - bed.x) / (150 * K)) ** 2 + (dy / ((dy < 0 ? 68 : 80) * K)) ** 2 < 1;
  };

  /** Лапы на всём пути от from по точкам way (с шагом в 1 px) не заходят на лежанку. */
  function clearOfBed(from: Point, way: Point[], bed: Point): boolean {
    let a = from;
    for (const b of way) {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
      for (let i = 0; i <= n; i++) {
        const t = n ? i / n : 0;
        if (onBed({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - LIFT }, bed)) return false;
      }
      a = b;
    }
    return true;
  }

  it('кончается за задним бортиком, посередине', () => {
    const way = bedWay(BED_AT, { x: 200, y: 600 }, SIZE, 1, LIFT, FIELD);
    expect(way.at(-1)).toEqual({ x: BED_AT.x, y: BED_AT.y + BED_ENTRY_Y * K + LIFT });
    expect(BED_ENTRY_Y).toBeLessThan(-90);
  });

  it('позади лежанки — сразу ко входу', () => {
    expect(bedWay(BED_AT, { x: 300, y: 300 }, SIZE, 1, LIFT, FIELD)).toHaveLength(1);
  });

  it('откуда бы ни шёл, на лежанку не наступает', () => {
    const froms: Point[] = [
      { x: 500, y: 520 },
      { x: 520, y: 470 },
      { x: 430, y: 470 },
      { x: 300, y: 400 },
      { x: 700, y: 380 },
      { x: 900, y: 600 },
      { x: 100, y: 200 },
    ];
    for (const scale of [1, 1.5]) {
      for (const from of froms) {
        const way = bedWay(BED_AT, from, SIZE, scale, LIFT, FIELD);
        expect(clearOfBed(from, way, BED_AT)).toBe(true);
        // Обратная дорога — те же точки: из лежанки через вход и домой.
        expect(clearOfBed(way.at(-1)!, [...way.slice(0, -1).reverse(), from], BED_AT)).toBe(true);
      }
    }
  });

  it('у края вольера обходит с другой стороны', () => {
    const bed = { x: 140, y: 400 };
    const way = bedWay(bed, { x: 130, y: 520 }, SIZE, 1, LIFT, FIELD);
    expect(way.every((p) => p.x >= FIELD.left && p.x <= FIELD.right)).toBe(true);
    expect(way[0]!.x).toBeGreaterThan(bed.x);
    expect(clearOfBed({ x: 130, y: 520 }, way, bed)).toBe(true);
  });
});

describe('wayAround и bedRoute: дорога в обход соседей', () => {
  const SIZE = 100;
  const LIFT = 5;
  const FIELD: Field = { left: 50, right: 950, top: 120, bottom: 640 };
  const FAR_BED: Point = { x: 2000, y: 2000 };

  /** Все точки пути от from по way (с шагом 2 px), кроме концов, не налезают на соседей и не заходят к лежанке. */
  function clearPath(from: Point, way: Point[], others: Point[], bed: Point): boolean {
    const room = SIZE * 0.4;
    const end = way.at(-1)!;
    let a = from;
    for (const b of way) {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
      for (let i = 0; i <= n; i++) {
        const p = { x: a.x + ((b.x - a.x) * i) / (n || 1), y: a.y + ((b.y - a.y) * i) / (n || 1) };
        if (Math.hypot(p.x - from.x, p.y - from.y) < room || Math.hypot(p.x - end.x, p.y - end.y) < room) continue;
        if (!isClear(p, others, SIZE, PASS_GAP) || nearBed(p, bed, SIZE, 1, LIFT)) return false;
      }
      a = b;
    }
    return true;
  }

  it('путь свободен — идёт напрямик', () => {
    expect(wayAround({ x: 100, y: 500 }, { x: 800, y: 500 }, [], FAR_BED, SIZE, 1, LIFT, FIELD)).toEqual([{ x: 800, y: 500 }]);
  });

  it('сосед на пути — обходит его', () => {
    const others = [{ x: 450, y: 500 }];
    const way = wayAround({ x: 100, y: 500 }, { x: 800, y: 500 }, others, FAR_BED, SIZE, 1, LIFT, FIELD)!;
    expect(way.length).toBeGreaterThan(1);
    expect(way.at(-1)).toEqual({ x: 800, y: 500 });
    expect(clearPath({ x: 100, y: 500 }, way, others, FAR_BED)).toBe(true);
  });

  it('стена из соседей поперёк вольера — дороги нет', () => {
    const wall = Array.from({ length: 40 }, (_, i) => ({ x: 450, y: 100 + i * 15 }));
    expect(wayAround({ x: 100, y: 500 }, { x: 800, y: 500 }, wall, FAR_BED, SIZE, 1, LIFT, FIELD)).toBeNull();
  });

  it('к лежанке — через вход сзади, мимо соседей, не по лежанке', () => {
    const bed = { x: 500, y: 400 };
    let found = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const rng = createRng(seed);
      const others = Array.from({ length: 14 }, () => ({ x: 60 + rng() * 880, y: 130 + rng() * 500 })).filter(
        (p) => !nearBed(p, bed, SIZE, 1, LIFT) && Math.hypot(p.x - 500, p.y - 600) > 80 && Math.hypot(p.x - 500, p.y - 355) > 80,
      );
      const from = { x: 500, y: 600 };
      const way = bedRoute(bed, from, others, SIZE, 1, LIFT, FIELD);
      if (!way) continue;
      found++;
      expect(way.at(-1)).toEqual(bedEntry(bed, SIZE, LIFT));
      expect(clearPath(from, way, others, bed)).toBe(true);
    }
    expect(found).toBeGreaterThanOrEqual(3);
  });

  it('вход занят соседом — дороги нет', () => {
    const bed = { x: 500, y: 400 };
    expect(bedRoute(bed, { x: 500, y: 600 }, [bedEntry(bed, SIZE, LIFT)], SIZE, 1, LIFT, FIELD)).toBeNull();
  });
});

describe('homeRoute: дорога к лежанке, когда все стоят по домам', () => {
  const SIZE = 100;
  const LIFT = 5;
  const FIELD: Field = { left: 50, right: 950, top: 120, bottom: 640 };
  const BED_AT: Point = { x: 500, y: 250 };
  const HAMSTER: Point = { x: 500, y: 560 };
  /** Ряд соседей поперёк вольера между хомяком и лежанкой. */
  const ROW = Array.from({ length: 23 }, (_, i) => ({ x: 50 + i * 41, y: 430 }));
  const at = (homes: Point[], beds: Point[] = [BED_AT]) => ({ size: SIZE, fields: homes.map(() => FIELD), homes, beds });

  it('соседи по домам заперли хомяка — дороги нет; кого нет в вольере, тот не мешает', () => {
    const homes = [HAMSTER, ...ROW];
    expect(homeRoute(at(homes), homes.map(() => 1), 0, 0, LIFT)).toBeNull();
    expect(homeRoute(at(homes), [1, ...ROW.map(() => null)], 0, 0, LIFT)).not.toBeNull();
  });

  it('соседи в стороне — дорога есть, кончается у входа в лежанку', () => {
    const homes = [HAMSTER, { x: 150, y: 400 }, { x: 850, y: 400 }];
    expect(homeRoute(at(homes), [1, 1.5, 1.5], 0, 0, LIFT)?.at(-1)).toEqual(bedEntry(BED_AT, SIZE, LIFT));
  });

  it('другая лежанка стоит на дороге — она тоже мешает, своя — нет', () => {
    const homes = [HAMSTER];
    const entry = bedEntry(BED_AT, SIZE, LIFT);
    expect(homeRoute(at(homes, [BED_AT, entry]), [1], 0, 0, LIFT)).toBeNull();
    expect(homeRoute(at(homes, [BED_AT, { x: 900, y: 600 }]), [1], 0, 0, LIFT)).not.toBeNull();
  });
});
