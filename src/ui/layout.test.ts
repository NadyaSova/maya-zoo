import { describe, expect, it } from 'vitest';
import { createRng } from '../logic/rng';
import { BED, CUBE } from '../art/points';
import {
  animalSize,
  bellWidth,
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
  columnWidth,
  CUBE_SIZE,
  CUBE_SPOT,
  cubeField,
  fieldFor,
  HOME_GAP,
  houseGate,
  houseLayout,
  isClear,
  isWayClear,
  layoutAnimals,
  meadowLoad,
  MIN_SIZE,
  placeIn,
  shareIn,
  sledPlace,
  snowmanPlace,
  spread,
  WALK_REACH,
  walkTarget,
  type Box,
  type Field,
  type Point,
  type Spot,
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

  it('дома не ниже поля', () => {
    const box = { w: 1000, h: 681 };
    for (const h of layoutAnimals(randomPlaces(30, 7), box).homes) expect(h.y).toBeLessThanOrEqual(box.h - 34);
  });
});

describe('meadowLoad: размер зависит от зоопарка, а не от того, кто гуляет', () => {
  const zoo = (n: number, sick = 0) => Array.from({ length: n }, (_, i) => ({ scale: i % 2 ? 1.5 : 1, sick: i < sick }));

  it('не больше полной поляны; больные сверх лимита считаются', () => {
    expect(meadowLoad([])).toBe(0);
    expect(meadowLoad(zoo(10))).toBeCloseTo(10 * 1.625);
    expect(meadowLoad(zoo(50))).toBeCloseTo(20 * 1.625);
    expect(meadowLoad(zoo(50, 30))).toBeCloseTo(30 * 1.625);
  });

  it('зверьки ушли домой — размер, лежанки и куб те же', () => {
    const load = meadowLoad(zoo(30));
    const at = (n: number) => layoutAnimals(randomPlaces(20, 3).slice(0, n), BOX, [{ x: 0.2, y: 0.8 }], [{ x: 0.8, y: 0.9 }], load);
    const full = at(20);
    for (const n of [19, 10, 0]) {
      const { size, beds, cubes } = at(n);
      expect({ size, beds, cubes }).toEqual({ size: full.size, beds: full.beds, cubes: full.cubes });
    }
  });
});

describe('isWayClear: путь напрямик', () => {
  const size = 100;
  const from = { x: 200, y: 500 };
  const to = { x: 600, y: 500 };

  it('сосед на пути мешает, даже если конец свободен; в стороне и позади — нет', () => {
    expect(isClear(to, [{ x: 400, y: 510 }], size, PASS_GAP)).toBe(true);
    expect(isWayClear(from, to, [{ x: 400, y: 510 }], size, PASS_GAP)).toBe(false);
    expect(isWayClear(from, to, [{ x: 400, y: 560 }], size, PASS_GAP)).toBe(true);
    expect(isWayClear(from, to, [{ x: 100, y: 500 }], size, PASS_GAP)).toBe(true);
  });

  it('крупный сосед мешает и с большего расстояния', () => {
    expect(isWayClear(from, to, [{ x: 400, y: 545, s: 1 }], size, PASS_GAP)).toBe(true);
    expect(isWayClear(from, to, [{ x: 400, y: 545, s: 1.5 }], size, PASS_GAP)).toBe(false);
  });

  it('от соседа, который стоит вплотную, отойти можно, а через него пройти — нет', () => {
    const near = [{ x: 220, y: 500 }];
    expect(isWayClear(from, { x: 50, y: 500 }, near, size, PASS_GAP)).toBe(true);
    expect(isWayClear(from, to, near, size, PASS_GAP)).toBe(false);
  });
});

describe('walkTarget: куда пойти гулять', () => {
  const size = 100;
  const f = fieldFor(BOX, size);

  it('не дальше reach, в пределах вольера, во все стороны', () => {
    const rng = createRng(5);
    const from = { x: 480, y: 450 };
    const sides = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t = walkTarget(from, 200, f, rng, () => true)!;
      expect(inField(t, f)).toBe(true);
      expect(Math.hypot(t.x - from.x, t.y - from.y)).toBeLessThanOrEqual(200 + 1e-6);
      sides.add(Math.abs(t.x - from.x) > Math.abs(t.y - from.y) ? (t.x > from.x ? 'вправо' : 'влево') : t.y > from.y ? 'вниз' : 'вверх');
    }
    expect(sides.size).toBe(4);
  });

  it('из угла вольера тоже есть куда пойти', () => {
    const rng = createRng(6);
    for (let i = 0; i < 100; i++) expect(walkTarget({ x: f.left, y: f.bottom }, 200, f, rng, () => true)).not.toBeNull();
  });

  it('ни одна точка не подошла — остаётся на месте (null)', () => {
    expect(walkTarget({ x: 480, y: 450 }, 200, f, createRng(1), () => false)).toBeNull();
  });

  // Как в Enclosure: по очереди каждый выбирает прогулку, место и дорога к нему свободны от соседей и лежанок.
  it.each([
    [10, 0],
    [26, 1],
    [60, 3],
  ])('%i зверьков и %i лежанок: расходятся от дома по вольеру и не налезают друг на друга', (n, bedCount) => {
    const rng = createRng(n);
    const box: Box = { w: 1000, h: 681 };
    const bedPlaces = [{ x: 0.5, y: 0.5 }, { x: 0.1, y: 0.9 }, { x: 0.9, y: 0.1 }].slice(0, bedCount);
    const { size: s, field, homes, beds } = layoutAnimals(randomPlaces(n, n), box, bedPlaces);
    const prizes: Spot[] = beds.map((b) => ({ ...b, s: BED_SPOT }));
    const at: Point[] = homes.map((h) => ({ ...h }));
    const far = homes.map(() => 0);
    for (let round = 0; round < 100; round++) {
      at.forEach((from, i) => {
        const others = [...at.filter((_, j) => j !== i), ...prizes];
        const t = walkTarget(
          from,
          s * WALK_REACH,
          field,
          rng,
          (to) =>
            isClear(to, others, s, HOME_GAP) && isWayClear(from, to, others, s, PASS_GAP) && isWayClear(from, to, prizes, s, HOME_GAP),
        );
        if (!t) return;
        at[i] = t;
        far[i] = Math.max(far[i]!, Math.hypot(t.x - homes[i]!.x, t.y - homes[i]!.y));
      });
    }
    at.forEach((p, i) => {
      expect(inField(p, field)).toBe(true);
      expect(isClear(p, [...at.filter((_, j) => j !== i), ...prizes], s * 0.99, HOME_GAP)).toBe(true);
    });
    // Раньше дальше 0.8 размера от дома не уходил никто.
    expect(far.filter((d) => d > 2 * s).length).toBeGreaterThan(n * 0.9);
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

describe('волшебный куб в вольере', () => {
  it('в любом месте поля рисунок не выходит за края по бокам, основание — в поле зверьков', () => {
    for (const size of [70, 110, 200]) {
      const f = cubeField(BOX, size);
      const k = (size / 200) * CUBE_SIZE;
      expect(f.left + CUBE.left * k).toBeGreaterThanOrEqual(0);
      expect(f.right + CUBE.right * k).toBeLessThanOrEqual(BOX.w);
      expect(f).toMatchObject({ top: fieldFor(BOX, size).top, bottom: fieldFor(BOX, size).bottom });
    }
  });

  it('зверьки раздвигаются от куба, куб — от лежанки, даже если поставлены в одну точку', () => {
    for (const n of [0, 10, 30]) {
      const l = layoutAnimals(randomPlaces(n, 5), BOX, [{ x: 0.5, y: 0.5 }], [{ x: 0.5, y: 0.5 }]);
      const cube = l.cubes[0]!;
      expect(inField(cube, l.cubeField)).toBe(true);
      const bed = l.beds[0]!;
      expect(Math.hypot(cube.x - bed.x, cube.y - bed.y)).toBeGreaterThan(l.size);
      // Вход в лежанку, за задним бортиком, куб не занимает.
      expect(isClear(bedEntry(bed, l.size, 0), [{ ...cube, s: CUBE_SPOT }], l.size, PASS_GAP)).toBe(true);
      for (const h of l.homes) expect(Math.hypot(h.x - cube.x, h.y - cube.y)).toBeGreaterThan(l.size * 0.5);
    }
  });

  it('без куба раскладка прежняя; с кубом зверьки не крупнее', () => {
    const places = randomPlaces(40, 3);
    expect(layoutAnimals(places, BOX, [], [])).toEqual(layoutAnimals(places, BOX));
    expect(layoutAnimals(places, BOX, [], [{ x: 0.1, y: 0.1 }]).size).toBeLessThanOrEqual(layoutAnimals(places, BOX).size);
  });
});

describe('домики и колокольчик', () => {
  // Вольер (экран без панели заданий) на разных экранах, и книжных тоже.
  const SCREENS: Box[] = [
    [1011, 681],
    [1075, 800],
    [806, 560],
    [541, 1204],
    [660, 1280],
  ].map(([w, h]) => ({ w: w!, h: h!, side: columnWidth(w!), bell: bellWidth(w!, h!) }));

  it.each(SCREENS)('$w×$h: зверьки, лежанки и куб — только на поляне и не под кустом с колокольчиком', (box) => {
    const side = box.side!;
    for (const seed of [1, 2, 3]) {
      const places = randomPlaces(20, seed).map((p, i) => ({ ...p, scale: [1, 1.2, 1.5][i % 3]! }));
      const l = layoutAnimals(places, box, [{ x: 0.5, y: 0 }, { x: 0, y: 1 }], [{ x: 1, y: 0.5 }]);
      const k = l.size / 200;
      l.homes.forEach((p, i) => {
        const half = (l.size * places[i]!.scale) / 2;
        expect(p.x - half).toBeGreaterThanOrEqual(side - 1e-6);
        expect(p.x + half).toBeLessThanOrEqual(box.w - side + 1e-6);
      });
      for (const b of l.beds) {
        expect(b.x + BED.left * k).toBeGreaterThanOrEqual(side - 1e-6);
        expect(b.x + BED.right * k).toBeLessThanOrEqual(box.w - side + 1e-6);
      }
      // Лежанку ставили прямо под куст с колокольчиком — она отошла.
      expect(isClear(l.beds[0]!, [l.bell!], l.size * 0.9, HOME_GAP, BED_SPOT)).toBe(true);
    }
  });

  it.each(SCREENS)('$w×$h: домики поровну слева и справа, в своих колонках, друг на друга не налезают', (box) => {
    for (const n of [1, 5, 6, 9]) {
      const houses = houseLayout(n, box);
      expect(houses.filter((x) => x.side === 'left')).toHaveLength(Math.ceil(n / 2));
      houses.forEach((a, i) => {
        expect(a.x).toBeGreaterThanOrEqual(a.side === 'left' ? 0 : box.w - box.side!);
        expect(a.x + a.w).toBeLessThanOrEqual(a.side === 'left' ? box.side! : box.w);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.y + a.w).toBeLessThanOrEqual(box.h);
        const below = houses[i + 2];
        if (below) expect(below.y).toBeGreaterThanOrEqual(a.y + a.w - 1e-6);
      });
    }
  });

  it('новый домик не сдвигает старые, пока их не больше шести; край поляны — напротив двери', () => {
    const box = SCREENS[0]!;
    expect(houseLayout(6, box).slice(0, 3)).toEqual(houseLayout(3, box));
    const f = fieldFor(box, 100);
    for (const house of houseLayout(6, box)) {
      const gate = houseGate(house, f);
      expect(inField(gate, f)).toBe(true);
      expect(gate.x).toBe(house.side === 'left' ? f.left : f.right);
    }
  });

  it('дорога к краю поляны обходит соседей и без лежанки', () => {
    const f = fieldFor(BOX, 100);
    const wall = [{ x: 480, y: 400, s: 1 }];
    const way = wayAround({ x: 300, y: 400 }, { x: 700, y: 400 }, wall, null, 100, 1, 5, f)!;
    expect(way.length).toBeGreaterThan(1);
    expect(way.at(-1)).toEqual({ x: 700, y: 400 });
  });
});

describe('снеговик', () => {
  const boxes: Box[] = [
    [1011, 681],
    [960, 800],
    [1090, 560],
    [490, 1204],
  ].map(([w, h]) => ({ w: w!, h: h!, side: columnWidth(w!), bell: bellWidth(w!, h!), snowman: true }));

  it('стоит на поляне, не заходит на домики и куст', () => {
    for (const box of boxes) {
      const man = snowmanPlace(box);
      expect(man.y).toBeGreaterThanOrEqual(0);
      expect(man.x).toBeGreaterThan(box.w / 2);
      expect(man.x + man.w).toBeLessThanOrEqual(box.w - box.side! + 2);
    }
  });

  it('дома зверьков и лежанка от него отходят, летом его нет', () => {
    for (const box of boxes) {
      const l = layoutAnimals([{ x: 0.9, y: 0 }, { x: 0.8, y: 0.1 }], box, [{ x: 0.9, y: 0 }]);
      for (const home of l.homes) expect(isClear(home, [l.snowman!], l.size * 0.9, HOME_GAP)).toBe(true);
      expect(isClear(l.beds[0]!, [l.snowman!], l.size * 0.9, HOME_GAP, BED_SPOT)).toBe(true);
      expect(layoutAnimals([], { ...box, snowman: false }).snowman).toBeNull();
    }
  });
});

describe('санки у новогодней ёлки', () => {
  const boxes: Box[] = [
    [1011, 681],
    [960, 800],
    [1090, 560],
  ].map(([w, h]) => ({ w: w!, h: h!, side: columnWidth(w!), bell: bellWidth(w!, h!), snowman: true, newYear: true }));

  it('стоят между домиками и ёлкой, зверьки и лежанка от них отходят', () => {
    for (const box of boxes) {
      const sled = sledPlace(box);
      expect(sled.y).toBeGreaterThanOrEqual(0);
      expect(sled.x).toBeGreaterThanOrEqual(box.side!);
      expect(sled.x + sled.w).toBeLessThan(box.w / 2 - box.bell! / 2);
      const l = layoutAnimals([{ x: 0.1, y: 0 }, { x: 0.2, y: 0.1 }], box, [{ x: 0.1, y: 0 }]);
      for (const home of l.homes) expect(isClear(home, [l.sled!], l.size * 0.9, HOME_GAP)).toBe(true);
      expect(isClear(l.beds[0]!, [l.sled!], l.size * 0.9, HOME_GAP, BED_SPOT)).toBe(true);
      expect(layoutAnimals([], { ...box, newYear: false }).sled).toBeNull();
    }
  });
});
