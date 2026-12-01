// Раскладка вольера: размер зверьков, где их дом и куда они бродят. Чистые функции, всё в пикселях вольера.
// Точка зверька — его лапы (середина нижнего края рисунка): по ней считается и место, и порядок наложения.

import type { Rng } from '../logic/rng';

export interface Box {
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Где могут стоять лапы зверька, чтобы рисунок не вылезал за вольер и не заходил на забор. */
export interface Field {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Layout {
  /** Сторона квадрата рисунка, px. */
  size: number;
  field: Field;
  /** Дом каждого зверька — в том же порядке, что и зверьки. */
  homes: Point[];
  /** Как далеко от дома зверёк уходит. */
  radius: number;
}

/** Мельче зверьки не становятся, сколько бы их ни было. */
export const MIN_SIZE = 70;
const MAX_SIZE = 170;
/** До стольких зверьков все крупные. */
const ROOMY = 10;
/** Верхняя полоса вольера (доля высоты): там забор, зверьки за неё не заходят. */
export const FENCE_SHARE = 0.1;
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

/** Размер зверька: до 10 — крупные, дальше мельче (площадь на всех примерно та же), но не меньше MIN_SIZE. */
export function animalSize(count: number, box: Box): number {
  const big = clamp(Math.min(box.w, box.h) * 0.22, MIN_SIZE, MAX_SIZE);
  if (count <= ROOMY) return Math.round(big);
  return Math.max(MIN_SIZE, Math.round(big * Math.sqrt(ROOMY / count)));
}

export function fieldFor(box: Box, size: number): Field {
  const left = size / 2;
  const right = Math.max(left, box.w - size / 2);
  const bottom = box.h - 2;
  // Уши хомяка — на 0.17 высоты рисунка: при 0.85 они как раз касаются забора.
  const top = Math.min(bottom, box.h * FENCE_SHARE + size * 0.85);
  return { left, right, top, bottom };
}

/** Сохранённое место (доли 0..1) → точка в вольере. */
export function placeIn(x: number, y: number, f: Field): Point {
  return { x: f.left + x * (f.right - f.left), y: f.top + y * (f.bottom - f.top) };
}

/**
 * Раздвигает точки, чтобы зверьки не налезали друг на друга: каждой паре нужно GAP_X × GAP_Y размеров
 * (эллипс). Детерминировано: одни и те же точки — тот же результат. Если места не хватает, возвращает
 * лучшее, что получилось.
 */
export function spread(points: readonly Point[], size: number, f: Field, maxRounds = 300): Point[] {
  const sx = size * GAP_X;
  const sy = size * GAP_Y;
  // В этих единицах нужное расстояние — 1 во все стороны.
  const p = points.map((q) => ({ x: q.x / sx, y: q.y / sy }));
  const lo = { x: f.left / sx, y: f.top / sy };
  const hi = { x: f.right / sx, y: f.bottom / sy };
  for (let round = 0; round < maxRounds; round++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i]!;
        const b = p[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= 1) continue;
        if (d < 1e-9) {
          // Совпали — расходятся в сторону, которая зависит только от номеров.
          const angle = (i * 7 + j) * 2.399;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
        } else {
          dx /= d;
          dy /= d;
        }
        const push = (1 - d) / 2 + 1e-3;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
        moved = true;
      }
    }
    for (const q of p) {
      q.x = clamp(q.x, lo.x, hi.x);
      q.y = clamp(q.y, lo.y, hi.y);
    }
    if (!moved) break;
  }
  return p.map((q) => ({ x: q.x * sx, y: q.y * sy }));
}

/** Как далеко зверёк уходит от дома: чем теснее, тем ближе. */
export function wanderRadius(count: number, size: number, f: Field): number {
  const area = (f.right - f.left + size * GAP_X) * (f.bottom - f.top + size * GAP_Y);
  return Math.min(size * 0.8, 0.35 * Math.sqrt(area / Math.max(count, 1)));
}

/** Следующая точка прогулки: рядом с домом, по глубине вдвое ближе, в пределах вольера. */
export function wanderTarget(home: Point, radius: number, f: Field, rng: Rng): Point {
  const angle = rng() * 2 * Math.PI;
  const r = radius * (0.3 + 0.7 * rng());
  return {
    x: clamp(home.x + Math.cos(angle) * r, f.left, f.right),
    y: clamp(home.y + Math.sin(angle) * r * 0.5, f.top, f.bottom),
  };
}

/** Не налезает ли точка на соседей: до каждого не меньше gap (эллипс в долях размера). */
export function isClear(p: Point, others: readonly Point[], size: number, gap: Gap): boolean {
  return others.every((o) => Math.hypot((p.x - o.x) / (size * gap.x), (p.y - o.y) / (size * gap.y)) >= 1);
}

/**
 * Точка прогулки, где рядом нет соседей (others — где они стоят или куда идут).
 * Пробует несколько случайных точек; если все заняты — null, зверёк остаётся на месте.
 */
export function freeWanderTarget(
  home: Point,
  radius: number,
  f: Field,
  others: readonly Point[],
  size: number,
  gap: Gap,
  rng: Rng,
  tries = 12,
): Point | null {
  for (let i = 0; i < tries; i++) {
    const t = wanderTarget(home, radius, f, rng);
    if (isClear(t, others, size, gap)) return t;
  }
  return null;
}

/** Всё для вольера сразу: размер, поле, дома (раздвинутые) и радиус прогулки. */
export function layoutAnimals(animals: readonly { x: number; y: number }[], box: Box): Layout {
  const size = animalSize(animals.length, box);
  const field = fieldFor(box, size);
  const homes = spread(
    animals.map((a) => placeIn(a.x, a.y, field)),
    size,
    field,
  );
  return { size, field, homes, radius: wanderRadius(animals.length, size, field) };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
