// Раскладка вольера: размер зверьков, где их дом (откуда они начинают гулять) и куда они бродят. Чистые функции, всё в пикселях вольера.
// Точка зверька — его лапы (середина нижнего края рисунка): по ней считается и место, и порядок наложения.
// Размер — у хомяка (size); зверёк другого вида крупнее в scale раз (src/config/species.ts, size): ему нужно
// больше места до соседей и больше запаса до краёв вольера.
// Слева и справа от поляны — колонки домиков (Box.side): поля зверьков, лежанок и куба туда не заходят.
// Лежанки, волшебный куб, колокольчик, зимой снеговик и в Новый год санки — неподвижные соседи: дома зверьков раздвигаются от них, прогулки на них не попадают.

import { BUSH } from '../art/bell';
import { BED, CUBE } from '../art/points';
import { SLED, SNOWMAN } from '../art/winter';
import { MEADOW_LIMIT } from '../logic/meadow';
import type { Rng } from '../logic/rng';

export interface Box {
  w: number;
  h: number;
  /** Ширина колонки домиков слева и справа (columnWidth): поляна — то, что между ними. По умолчанию 0. */
  side?: number;
  /** Ширина куста с колокольчиком вверху посередине (bellWidth). По умолчанию его нет. */
  bell?: number;
  /** Зима: на поляне стоит снеговик. По умолчанию его нет. */
  snowman?: boolean;
  /** Новый год: вместо куста — ёлка с подарками, слева от неё санки. */
  newYear?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

/** Где стоит или куда идёт зверёк и во сколько раз он крупнее хомяка (по умолчанию 1). */
export interface Spot extends Point {
  s?: number;
  /** Не двигается, когда соседей раздвигают (лежанка): отходят от него только другие. */
  fixed?: boolean;
}

/** Где могут стоять лапы зверька, чтобы рисунок не вылезал за вольер и не заходил на забор. */
export interface Field {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Layout {
  /** Сторона квадрата рисунка хомяка, px. Зверёк крупнее в scale раз — сторона size × scale. */
  size: number;
  /** Поле хомяка. */
  field: Field;
  /** Поле каждого зверька — с запасом под его размер, в том же порядке, что и зверьки. */
  fields: Field[];
  /** Дом каждого зверька: отсюда он начинает гулять, когда открыли приложение. В том же порядке, что и зверьки. */
  homes: Point[];
  /** Где может стоять лежанка: точка на подушке (начало координат BED). */
  bedField: Field;
  /** Поставленные лежанки — точка на подушке, в том же порядке, что и лежанки на входе. */
  beds: Point[];
  /** Где может стоять волшебный куб: точка — середина его нижнего края (начало координат CUBE). */
  cubeField: Field;
  /** Поставленные кубы, в том же порядке, что и на входе. */
  cubes: Point[];
  /** Колокольчик как неподвижный сосед; null — его нет. */
  bell: Spot | null;
  /** Снеговик как неподвижный сосед; null — его нет. */
  snowman: Spot | null;
  /** Санки как неподвижный сосед; null — их нет. */
  sled: Spot | null;
}

/**
 * Лежанка среди зверьков — неподвижный сосед такого размера (в хомяках). Больше тигра (1.5): лежанка
 * широкая и низкая (312 × 160 единиц рисунка хомяка, src/art/points.ts, BED), и с размером тигра хомяк сбоку
 * заходил бы на её край. При 2.1 хомяку сбоку нужно 232 единицы до середины лежанки, двум лежанкам рядом — 315.
 */
export const BED_SPOT = 2.1;
/** Сколько места лежанка занимает в вольере, в хомяках: как тигр (1.5²). Зверьки от этого мельче, как от тигра. */
const BED_LOAD = 1.5 ** 2;
/**
 * Во сколько раз волшебный куб в вольере крупнее, чем в единицах рисунка хомяка: иначе среди 75 зверьков
 * он терялся и в него трудно было попасть пальцем.
 */
export const CUBE_SIZE = 1.4;
/** Волшебный куб среди зверьков — неподвижный сосед такого размера (в хомяках). */
export const CUBE_SPOT = 1.2 * CUBE_SIZE;

/** Мельче зверьки не становятся, сколько бы их ни было. */
export const MIN_SIZE = 70;
const MAX_SIZE = 170;
/** До стольких зверьков все крупные. */
const ROOMY = 10;
/** Верхняя полоса вольера (доля высоты): там забор, зверьки за неё не заходят. */
export const FENCE_SHARE = 0.1;
/**
 * Запас под лапами у нижнего края вольера: 5% высоты, от 12 до 40 px — как снизу у панели заданий
 * (src/styles.css, .panel). На планшете 1204×681 самый низ экрана не виден, и зверьки, гулявшие у края,
 * обрезались снизу.
 */
export function bottomMargin(h: number): number {
  return clamp(h * 0.05, 12, 40);
}
/** Запас места между зверьками в долях их размера: по ширине (x) и по глубине (y). */
export interface Gap {
  x: number;
  y: number;
}

/**
 * Сколько места нужно зверьку у дома. Ближе — уже каша.
 * По глубине меньше: передний зверёк закрывает только нижнюю часть заднего.
 */
export const HOME_GAP: Gap = { x: 0.75, y: 0.55 };
const GAP_X = HOME_GAP.x;
const GAP_Y = HOME_GAP.y;

/**
 * Размер хомяка: до 10 зверьков — крупные, дальше мельче (площадь на всех примерно та же), но не меньше MIN_SIZE.
 * count — сколько места занимают зверьки в «хомяках»: зверёк в scale раз крупнее считается за scale².
 */
export function animalSize(count: number, box: Box): number {
  const big = clamp(Math.min(box.w - 2 * (box.side ?? 0), box.h) * 0.22, MIN_SIZE, MAX_SIZE);
  if (count <= ROOMY) return Math.round(big);
  return Math.max(MIN_SIZE, Math.round(big * Math.sqrt(ROOMY / count)));
}

/**
 * Сколько места на поляне занимают зверьки, в «хомяках», — по всему зоопарку, а не по тем, кто сейчас гуляет: столько,
 * сколько выходит на полную поляну. Иначе от каждого, кто ушёл домой или вышел, менялся бы размер всех зверьков,
 * а лежанки и куб сдвигались бы и подпрыгивали. Больных может быть больше MEADOW_LIMIT, и все они на поляне.
 */
export function meadowLoad(zoo: readonly { scale: number; sick: boolean }[]): number {
  if (zoo.length === 0) return 0;
  const out = Math.min(zoo.length, Math.max(MEADOW_LIMIT, zoo.filter((a) => a.sick).length));
  return (zoo.reduce((sum, a) => sum + a.scale ** 2, 0) / zoo.length) * out;
}

export function fieldFor(box: Box, size: number): Field {
  const side = box.side ?? 0;
  const left = side + size / 2;
  const right = Math.max(left, box.w - side - size / 2);
  const bottom = box.h - bottomMargin(box.h);
  // Уши хомяка — на 0.17 высоты рисунка: при 0.85 они как раз касаются забора.
  const top = Math.min(bottom, box.h * FENCE_SHARE + size * 0.85);
  return { left, right, top, bottom };
}

/**
 * Насколько точка на подушке ниже верха поля хомяка, если лежанку поставили к самому забору, в размерах хомяка.
 * В лежанку заходят сзади (bedEntry): за задним бортиком нужен проход. Вровень с полем хомяка входа не было —
 * к лежанке у забора не находилось дороги ни у одного зверька; с 0.7 — находится, 0.8 — с запасом.
 */
const BED_TOP_ROOM = 0.8;

/**
 * Где может стоять точка на подушке лежанки (BED), чтобы лежанка не вылезала за вольер: по бокам — край рисунка
 * с тенью, снизу — дно рамы над запасом bottomMargin, сверху — на BED_TOP_ROOM ниже поля хомяка, чтобы
 * за задним бортиком был проход ко входу.
 */
export function bedField(box: Box, size: number): Field {
  const k = size / 200;
  const side = box.side ?? 0;
  const left = side - BED.left * k;
  const right = Math.max(left, box.w - side - BED.right * k);
  const bottom = box.h - bottomMargin(box.h) - BED.base * k;
  const top = Math.min(bottom, fieldFor(box, size).top + BED_TOP_ROOM * size);
  return { left, right, top, bottom };
}

/** Где может стоять волшебный куб: по бокам — край рисунка с тенью, сверху и снизу — как лапы хомяка. */
export function cubeField(box: Box, size: number): Field {
  const k = (size / 200) * CUBE_SIZE;
  const side = box.side ?? 0;
  const left = side - CUBE.left * k;
  const { top, bottom } = fieldFor(box, size);
  return { left, right: Math.max(left, box.w - side - CUBE.right * k), top, bottom };
}

/** Ширина колонки домиков: доля ширины вольера, на любом экране — от крупной кнопки до 208 px. */
export function columnWidth(w: number): number {
  return Math.round(clamp(w * 0.18, 100, 208));
}

/** Ширина куста с колокольчиком, px. */
export function bellWidth(w: number, h: number): number {
  return Math.round(clamp(Math.min(w, h) * 0.379, 203, 304));
}

/** Куст с колокольчиком — вверху посередине, у забора: левый верхний угол и размер рисунка, base — где он стоит на траве. */
export function bellBush(box: Box): { x: number; y: number; w: number; h: number; base: number } {
  const w = box.bell ?? 0;
  const h = (w * BUSH.h) / BUSH.w;
  const base = Math.max(h + 4, box.h * FENCE_SHARE + h * 0.5);
  return { x: (box.w - w) / 2, y: base - h, w, h, base };
}

/** Куст среди зверьков — неподвижный сосед: его обходят, чтобы никто не закрывал колокольчик и не прятался за ним. */
export function bellSpot(box: Box, size: number): Spot | null {
  if (!box.bell) return null;
  const bush = bellBush(box);
  // Подарки у ёлки шире куста
  const w = bush.w * (box.newYear ? 1 : 0.8);
  return { x: box.w / 2, y: bush.base - bush.h * 0.1, s: w / (size * GAP_X) };
}

/** Снеговик — справа от куста, под забором: левый верхний угол и размер рисунка, base — где он стоит на снегу. */
export function snowmanPlace(box: Box): { x: number; y: number; w: number; h: number; base: number } {
  const w = box.w * 0.128;
  const k = w / SNOWMAN.w;
  // Помпон чуть заходит на забор
  const base = box.h * FENCE_SHARE - SNOWMAN.top * k * 0.95;
  // На узком экране — левее, чтобы не заходил на домики
  const x = Math.min(box.w * 0.749 - w / 2, box.w - (box.side ?? 0) - w);
  return { x, y: base + SNOWMAN.top * k, w, h: SNOWMAN.h * k, base };
}

/**
 * Снеговик среди зверьков — неподвижный сосед, как куст: его обходят. Точка — выше поля зверьков: иначе тот, чьё место
 * за снеговиком, застревал бы между ним и забором, а так отходит вниз, на поляну.
 */
export function snowmanSpot(box: Box, size: number): Spot | null {
  if (!box.snowman) return null;
  const man = snowmanPlace(box);
  return { x: man.x + man.w / 2, y: Math.min(man.base - man.h * 0.2, fieldFor(box, size).top - 1), s: (man.w * 0.82) / (size * GAP_X) };
}

/** Санки — слева от ёлки, под забором: как snowmanPlace. */
export function sledPlace(box: Box): { x: number; y: number; w: number; h: number; base: number } {
  const w = box.w * 0.127;
  const k = w / SLED.w;
  const base = box.h * FENCE_SHARE - SLED.top * k * 1.1;
  return { x: Math.max(box.w * 0.259 - w / 2, box.side ?? 0), y: base + SLED.top * k, w, h: SLED.h * k, base };
}

/** Санки среди зверьков — неподвижный сосед, как снеговик. */
export function sledSpot(box: Box, size: number): Spot | null {
  if (!box.newYear) return null;
  const sled = sledPlace(box);
  return { x: sled.x + sled.w / 2, y: Math.min(sled.base, fieldFor(box, size).top - 1), s: (sled.w * 0.8) / (size * GAP_X) };
}

/** Место домика: квадрат рисунка (левый верхний угол и сторона), порог двери и с какой он стороны поляны. */
export interface HouseBox {
  x: number;
  y: number;
  w: number;
  door: Point;
  side: 'left' | 'right';
}

/** Порог двери в рисунке домика, доля стороны сверху (src/art/house.tsx). */
const DOOR_Y = 0.95;
/** На столько рядов колонка размечена всегда: пока домиков мало, новый не сдвигает старые. */
const HOUSE_ROWS = 3;

/** Домики по порядку: чётные — слева, нечётные — справа, сверху вниз, под забором. */
export function houseLayout(count: number, box: Box): HouseBox[] {
  const column = box.side ?? 0;
  const top = box.h * FENCE_SHARE;
  const row = (box.h - bottomMargin(box.h) - top) / Math.max(HOUSE_ROWS, Math.ceil(count / 2));
  const w = Math.min(column * 0.96, row);
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? 'left' : 'right';
    const cx = side === 'left' ? column / 2 : box.w - column / 2;
    const y = top + row * Math.floor(i / 2) + (row - w) / 2;
    return { x: cx - w / 2, y, w, door: { x: cx, y: y + w * DOOR_Y }, side };
  });
}

/** Край поляны напротив двери: сюда зверёк выходит из домика и отсюда заходит в него. field — поле этого зверька. */
export function houseGate(house: Pick<HouseBox, 'door' | 'side'>, field: Field): Point {
  return { x: house.side === 'left' ? field.left : field.right, y: clamp(house.door.y, field.top, field.bottom) };
}

/** Точка в вольере → доли 0..1 поля (обратно placeIn). Поле в точку — середина. Вне поля — за 0..1. */
export function shareIn(p: Point, f: Field): Point {
  const share = (v: number, lo: number, hi: number) => (hi > lo ? (v - lo) / (hi - lo) : 0.5);
  return { x: share(p.x, f.left, f.right), y: share(p.y, f.top, f.bottom) };
}

/** Сохранённое место (доли 0..1) → точка в вольере. */
export function placeIn(x: number, y: number, f: Field): Point {
  return { x: f.left + x * (f.right - f.left), y: f.top + y * (f.bottom - f.top) };
}

/** Сколько места нужно паре: среднее их размеров (в хомяках). */
function pairNeed(a = 1, b = 1): number {
  return (a + b) / 2;
}

/**
 * Раздвигает точки, чтобы зверьки не налезали друг на друга: паре хомяков нужно GAP_X × GAP_Y размеров
 * (эллипс), паре покрупнее — больше, по среднему размеру пары. fields — поле каждой точки (или одно на всех).
 * Неподвижные точки (fixed) остаются на месте и к полю не прижимаются.
 * Детерминировано: одни и те же точки — тот же результат. Если места не хватает, возвращает лучшее, что получилось.
 */
export function spread(
  points: readonly Spot[],
  size: number,
  fields: Field | readonly Field[],
  maxRounds = 300,
): Point[] {
  const sx = size * GAP_X;
  const sy = size * GAP_Y;
  const fieldOf = (i: number): Field => ('left' in fields ? fields : fields[i]!);
  // В этих единицах паре хомяков нужно расстояние 1 во все стороны.
  const p = points.map((q) => ({ x: q.x / sx, y: q.y / sy, s: q.s ?? 1, fixed: q.fixed ?? false }));
  const lo = p.map((_, i) => ({ x: fieldOf(i).left / sx, y: fieldOf(i).top / sy }));
  const hi = p.map((_, i) => ({ x: fieldOf(i).right / sx, y: fieldOf(i).bottom / sy }));
  for (let round = 0; round < maxRounds; round++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i]!;
        const b = p[j]!;
        if (a.fixed && b.fixed) continue;
        const need = pairNeed(a.s, b.s);
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= need) continue;
        // Ровно над или под неподвижным соседом: у края поля вниз не отойти, поэтому чуть вбок — дальше разойдутся.
        if (d >= 1e-9 && (a.fixed || b.fixed) && Math.abs(dx) < 0.01) dx = 0.01;
        if (d < 1e-9) {
          // Совпали — расходятся в сторону, которая зависит только от номеров.
          const angle = (i * 7 + j) * 2.399;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
        } else {
          dx /= d;
          dy /= d;
        }
        // От неподвижного соседа второй отходит на всё расстояние, иначе каждый — на половину.
        const push = (need - d) / (a.fixed || b.fixed ? 1 : 2) + 1e-3;
        if (!a.fixed) {
          a.x -= dx * push;
          a.y -= dy * push;
        }
        if (!b.fixed) {
          b.x += dx * push;
          b.y += dy * push;
        }
        moved = true;
      }
    }
    p.forEach((q, i) => {
      if (q.fixed) return;
      q.x = clamp(q.x, lo[i]!.x, hi[i]!.x);
      q.y = clamp(q.y, lo[i]!.y, hi[i]!.y);
    });
    if (!moved) break;
  }
  return p.map((q) => ({ x: q.x * sx, y: q.y * sy }));
}

/**
 * Не налезает ли точка на соседей: до каждого не меньше gap (эллипс в долях размера хомяка),
 * умноженного на средний размер пары. scale — размер того, кто идёт.
 */
export function isClear(p: Point, others: readonly Spot[], size: number, gap: Gap, scale = 1): boolean {
  return others.every((o) => Math.hypot((p.x - o.x) / (size * gap.x), (p.y - o.y) / (size * gap.y)) >= pairNeed(scale, o.s));
}

/**
 * Можно ли пройти из from в to напрямик: по дороге до каждого соседа не меньше gap (как в isClear).
 * Если сосед уже сейчас ближе, мешает, только если дорога ведёт ещё ближе к нему: отойти от него можно.
 */
export function isWayClear(from: Point, to: Point, others: readonly Spot[], size: number, gap: Gap, scale = 1): boolean {
  const sx = size * gap.x;
  const sy = size * gap.y;
  const dx = (to.x - from.x) / sx;
  const dy = (to.y - from.y) / sy;
  const len2 = dx * dx + dy * dy;
  return others.every((o) => {
    const ax = (from.x - o.x) / sx;
    const ay = (from.y - o.y) / sy;
    // Ближайшая к соседу точка отрезка.
    const t = len2 > 0 ? clamp(-(ax * dx + ay * dy) / len2, 0, 1) : 0;
    return Math.hypot(ax + dx * t, ay + dy * t) >= Math.min(pairNeed(scale, o.s), Math.hypot(ax, ay)) - 1e-9;
  });
}

/** Самая длинная прогулка за раз, в размерах хомяка. */
export const WALK_REACH = 3.5;

/**
 * Следующая точка прогулки: от места, где зверёк сейчас (from), в любую сторону, не дальше reach, в пределах поля.
 * fits — подходит ли точка (свободна ли она и дорога к ней). Пробует tries случайных точек, сначала подальше,
 * потом всё ближе; ни одна не подошла — null, зверёк остаётся на месте.
 */
export function walkTarget(from: Point, reach: number, f: Field, rng: Rng, fits: (to: Point) => boolean, tries = 24): Point | null {
  for (let i = 0; i < tries; i++) {
    const angle = rng() * 2 * Math.PI;
    const r = reach * (1 - (0.8 * i) / tries) * (0.3 + 0.7 * rng());
    const to = { x: from.x + Math.cos(angle) * r, y: from.y + Math.sin(angle) * r };
    if (to.x >= f.left && to.x <= f.right && to.y >= f.top && to.y <= f.bottom && fits(to)) return to;
  }
  return null;
}

/**
 * Всё для вольера сразу: размер, поля, дома (раздвинутые).
 * scale — во сколько раз зверёк крупнее хомяка (по умолчанию 1).
 * beds, cubes — места поставленных лежанок и кубов (доли 0..1 их полей). Они раздвигаются только между собой,
 * дома зверьков — от них (лежанка — неподвижный сосед размера BED_SPOT, куб — CUBE_SPOT).
 * animalLoad — сколько места занимают зверьки (meadowLoad); по умолчанию — те, что в списке.
 */
export function layoutAnimals(
  animals: readonly { x: number; y: number; scale?: number }[],
  box: Box,
  beds: readonly { x: number; y: number }[] = [],
  cubes: readonly { x: number; y: number }[] = [],
  animalLoad = animals.reduce((sum, a) => sum + (a.scale ?? 1) ** 2, 0),
): Layout {
  const load = animalLoad + beds.length * BED_LOAD + cubes.length * CUBE_SPOT ** 2;
  const size = animalSize(load, box);
  const field = fieldFor(box, size);
  const fields = animals.map((a) => (a.scale && a.scale !== 1 ? fieldFor(box, size * a.scale) : field));
  const bf = bedField(box, size);
  const cf = cubeField(box, size);
  // От лежанки куб отходит, как другая лежанка: иначе, стоя за ней, он закрыл бы вход за задним бортиком.
  const bell = bellSpot(box, size);
  const snowman = snowmanSpot(box, size);
  const sled = sledSpot(box, size);
  /** Куст, снеговик и санки. */
  const decor = [bell, snowman, sled].flatMap((s) => (s ? [{ ...s, fixed: true }] : []));
  const prizes = spread(
    [...[...beds.map((b) => placeIn(b.x, b.y, bf)), ...cubes.map((c) => placeIn(c.x, c.y, cf))].map((p) => ({ ...p, s: BED_SPOT })), ...decor],
    size,
    [...beds.map(() => bf), ...cubes.map(() => cf), ...decor.map(() => field)],
  );
  const bedPoints = prizes.slice(0, beds.length);
  const cubePoints = prizes.slice(beds.length, beds.length + cubes.length);
  const homes = spread(
    [
      ...animals.map((a, i) => ({ ...placeIn(a.x, a.y, fields[i]!), s: a.scale ?? 1 })),
      ...bedPoints.map((b) => ({ ...b, s: BED_SPOT, fixed: true })),
      ...cubePoints.map((c) => ({ ...c, s: CUBE_SPOT, fixed: true })),
      ...decor,
    ],
    size,
    [...fields, ...bedPoints.map(() => bf), ...cubePoints.map(() => cf), ...decor.map(() => field)],
  ).slice(0, animals.length);
  return { size, field, fields, homes, bedField: bf, beds: bedPoints, cubeField: cf, cubes: cubePoints, bell, snowman, sled };
}

/**
 * Где встают лапы зверька за лежанкой, перед тем как забраться в неё: чуть выше верха заднего бортика
 * (внешний край бортика — y = −90 в единицах BED, src/art/bed.tsx), посередине.
 */
export const BED_ENTRY_Y = -100;
/** Полуширина зверька в единицах его рисунка (рисунки — около 140 в ширину): столько он держится от бортика сбоку. */
const HALF_WIDTH = 75;

/**
 * Дорога к лежанке в обход: зверёк заходит в неё только через задний бортик, никогда не наступает на передний.
 * Точки — как точка зверька (pos в Enclosure: середина низа квадрата рисунка); lift — на сколько pos ниже
 * его лап. bed — точка на подушке. Возвращает точки после from, последняя — за задним бортиком (вход).
 * Зверёк уже позади лежанки — сразу ко входу. Иначе — вбок от лежанки (по своей стороне, если там хватает
 * вольера), если он под лежанкой — сначала вдоль неё, потом вверх за бортик и ко входу.
 * Обратная дорога (из лежанки) — те же точки от места, куда зверёк идёт, в обратном порядке.
 */
export function bedWay(bed: Point, from: Point, size: number, scale: number, lift: number, field: Field): Point[] {
  const k = size / 200;
  const entry = { x: bed.x, y: bed.y + BED_ENTRY_Y * k + lift };
  if (from.y <= entry.y) return [entry];
  const off = (BED.right + HALF_WIDTH * scale) * k;
  const fits = (side: number) => bed.x + side * off >= field.left && bed.x + side * off <= field.right;
  let side = from.x < bed.x ? -1 : 1;
  if (!fits(side) && fits(-side)) side = -side;
  const sx = clamp(bed.x + side * off, field.left, field.right);
  const way: Point[] = [];
  if (Math.abs(from.x - sx) > 1 && Math.abs(from.x - bed.x) < off) way.push({ x: sx, y: from.y });
  way.push({ x: sx, y: entry.y }, entry);
  return way;
}

/** Вход в лежанку: где встают лапы за задним бортиком (BED_ENTRY_Y), как точка зверька (pos, ниже лап на lift). */
export function bedEntry(bed: Point, size: number, lift: number): Point {
  return { x: bed.x, y: bed.y + BED_ENTRY_Y * (size / 200) + lift };
}

/**
 * Запас до соседей, когда зверёк проходит мимо по дороге к лежанке или от неё: меньше, чем у дома (HOME_GAP),
 * иначе в тесном вольере дороги нет, — но так, чтобы рисунки не наезжали друг на друга.
 */
export const PASS_GAP: Gap = { x: 0.6, y: 0.4 };
/** Шаг сетки, по которой ищется дорога, в долях размера хомяка. */
const WAY_CELL = 0.18;
/** У начала и конца дороги соседи не мешают: на столько размеров хомяка (зверёк уже там стоит или почти дошёл). */
const WAY_END_ROOM = 0.4;

/**
 * Лапы на своей лежанке или вплотную к ней сбоку и спереди: тут идти нельзя, в лежанку заходят только
 * сзади (через вход). Овал бортика (src/art/bed.tsx: середина на −22, верх −90, низ с рамой 58), расширенный
 * по бокам на полуширину зверька и чуть вниз; позади (выше −92) идти можно — там зверёк за бортиком.
 */
export function nearBed(p: Point, bed: Point, size: number, scale: number, lift: number): boolean {
  const k = size / 200;
  const dx = (p.x - bed.x) / k;
  const dy = (p.y - lift - bed.y) / k + 22;
  const rx = BED.right + HALF_WIDTH * scale;
  return (dx / rx) ** 2 + (dy / (dy < 0 ? 70 : 90)) ** 2 < 1;
}

/**
 * Дорога из from в to в обход соседей (others, с запасом PASS_GAP) и своей лежанки (nearBed): поиск A* по сетке
 * с шагом WAY_CELL, потом лишние точки убираются — от каждой точки идём к самой дальней, до которой видно напрямик.
 * bed — null: дорога не к лежанке и не от неё (например, к домику), обходить только соседей.
 * Ищет в поле зверька, расширенном до from и to. Возвращает точки после from, последняя — to; дороги нет — null.
 */
export function wayAround(
  from: Point,
  to: Point,
  others: readonly Spot[],
  bed: Point | null,
  size: number,
  scale: number,
  lift: number,
  field: Field,
): Point[] | null {
  const room = size * WAY_END_ROOM;
  const cell = size * WAY_CELL;
  const left = Math.min(field.left, from.x, to.x);
  const top = Math.min(field.top, from.y, to.y);
  const cols = Math.ceil((Math.max(field.right, from.x, to.x) - left) / cell) + 1;
  const rows = Math.ceil((Math.max(field.bottom, from.y, to.y) - top) / cell) + 1;
  const at = (i: number): Point => ({ x: left + (i % cols) * cell, y: top + Math.floor(i / cols) * cell });
  const index = (p: Point) =>
    clamp(Math.round((p.y - top) / cell), 0, rows - 1) * cols + clamp(Math.round((p.x - left) / cell), 0, cols - 1);
  const start = index(from);
  const goal = index(to);

  // Занятые клетки отмечаются один раз: вокруг каждого соседа — овал запаса (как в isClear), вокруг лежанки —
  // nearBed. Овал шире на PAD: точка между клетками проверяется по ближайшей клетке, так что запас не теряется.
  const blocked = new Uint8Array(cols * rows);
  const pad = cell * 0.75;
  const stamp = (cx: number, cy: number, rx: number, ry: number, inside: (p: Point) => boolean) => {
    const c0 = Math.max(0, Math.floor((cx - rx - left) / cell));
    const c1 = Math.min(cols - 1, Math.ceil((cx + rx - left) / cell));
    const r0 = Math.max(0, Math.floor((cy - ry - top) / cell));
    const r1 = Math.min(rows - 1, Math.ceil((cy + ry - top) / cell));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) if (!blocked[r * cols + c] && inside(at(r * cols + c))) blocked[r * cols + c] = 1;
    }
  };
  for (const o of others) {
    const need = pairNeed(scale, o.s);
    const rx = size * PASS_GAP.x * need + pad;
    const ry = size * PASS_GAP.y * need + pad;
    stamp(o.x, o.y, rx, ry, (p) => ((p.x - o.x) / rx) ** 2 + ((p.y - o.y) / ry) ** 2 < 1);
  }
  // Лежанка — овал nearBed (две половины: вверх 70, вниз 90), расширенный на PAD.
  if (bed) {
    const k = size / 200;
    const bedRx = (BED.right + HALF_WIDTH * scale) * k + pad;
    const bedCy = bed.y + lift - 22 * k;
    stamp(bed.x, bedCy, bedRx, 90 * k + pad, (p) => {
      const dy = p.y - bedCy;
      return ((p.x - bed.x) / bedRx) ** 2 + (dy / ((dy < 0 ? 70 : 90) * k + pad)) ** 2 < 1;
    });
  }
  const nearEnd = (p: Point) => Math.hypot(p.x - from.x, p.y - from.y) < room || Math.hypot(p.x - to.x, p.y - to.y) < room;
  const free = (i: number) => i === start || i === goal || !blocked[i] || nearEnd(at(i));
  const ok = (p: Point) => nearEnd(p) || !blocked[index(p)];
  const g = new Map<number, number>([[start, 0]]);
  const cameFrom = new Map<number, number>();
  const goalAt = at(goal);
  const open = new Heap();
  open.push(start, Math.hypot(goalAt.x - at(start).x, goalAt.y - at(start).y));
  const done = new Set<number>();
  let found = false;
  while (open.size) {
    const cur = open.pop();
    if (cur === goal) {
      found = true;
      break;
    }
    if (done.has(cur)) continue;
    done.add(cur);
    const c = cur % cols;
    const r = Math.floor(cur / cols);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const n = nr * cols + nc;
        if (done.has(n) || !free(n)) continue;
        const cost = g.get(cur)! + (dr && dc ? Math.SQRT2 : 1) * cell;
        if (cost >= (g.get(n) ?? Infinity)) continue;
        g.set(n, cost);
        cameFrom.set(n, cur);
        const p = at(n);
        open.push(n, cost + Math.hypot(goalAt.x - p.x, goalAt.y - p.y));
      }
    }
  }
  if (!found) return null;
  const cells: Point[] = [];
  for (let i: number | undefined = goal; i !== undefined && i !== start; i = cameFrom.get(i)) cells.push(at(i));
  const nodes = [from, ...cells.reverse().slice(0, -1), to];
  // Напрямик видно, если весь отрезок (с шагом в полклетки) проходим.
  const sees = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (cell / 2));
    for (let i = 1; i < n; i++) if (!ok({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) return false;
    return true;
  };
  const way: Point[] = [];
  for (let i = 0; i < nodes.length - 1; ) {
    let j = nodes.length - 1;
    while (j > i + 1 && !sees(nodes[i]!, nodes[j]!)) j--;
    way.push(nodes[j]!);
    i = j;
  }
  return way;
}

/** Куча по возрастанию приоритета: открытый список для A*. */
class Heap {
  private items: { id: number; f: number }[] = [];
  get size(): number {
    return this.items.length;
  }
  push(id: number, f: number): void {
    const a = this.items;
    a.push({ id, f });
    for (let i = a.length - 1; i > 0; ) {
      const parent = (i - 1) >> 1;
      if (a[parent]!.f <= a[i]!.f) break;
      [a[parent], a[i]] = [a[i]!, a[parent]!];
      i = parent;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0]!.id;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.f < a[m]!.f) m = l;
        if (r < a.length && a[r]!.f < a[m]!.f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}

/**
 * Дорога к лежанке в обход соседей и своей лежанки, через вход за задним бортиком. Вход занят соседом или
 * дороги нет — null. Точки — после from, последняя — вход.
 */
export function bedRoute(
  bed: Point,
  from: Point,
  others: readonly Spot[],
  size: number,
  scale: number,
  lift: number,
  field: Field,
): Point[] | null {
  const entry = bedEntry(bed, size, lift);
  if (!isClear(entry, others, size, PASS_GAP, scale)) return null;
  return wayAround(from, entry, others, bed, size, scale, lift, field);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
