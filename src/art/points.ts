// Точки рисунка каждого вида (координаты 200×200, как в src/art/<вид>.tsx), по которым сцены с Майей
// ставят зверька на траву, поднимают его на руки и дают таблетку (src/ui/sceneTimeline.ts).
// Без Preact и SVG: расписание сцен — чистые функции с тестами.
// Новый вид — строка здесь (без неё сборка не пройдёт); поправил рисунок позы — проверь точки.

import { speciesSize, type SpeciesId } from '../config/species';
import type { Pose } from './common';

export interface ArtPoints {
  /** Нижний край лежачего (lie): на этой высоте он касается травы. */
  lieBottom: number;
  /** Середина лежачего: отсюда Майя поднимает его на руки. */
  lieCenter: { x: number; y: number };
  /** Нос лежачего: сюда летит таблетка. */
  lieNose: { x: number; y: number };
  /** Нижний край стоящего (stand): лапы на траве. */
  standBottom: number;
  /**
   * Нижний край клубочка (held), когда он сидит на траве в вольере. Тени у этой позы нет; хвост, который
   * свисает ниже лап (кошка, тигр, ласка), лежит на траве перед зверьком.
   */
  heldBottom: number;
  /** Макушка клубочка (held), между ушами: над ней сердечко, когда он сидит в лежанке. */
  heldTop: { x: number; y: number };
}

export const ART_POINTS: Record<SpeciesId, ArtPoints> = {
  hamster: { lieBottom: 162, lieCenter: { x: 100, y: 123 }, lieNose: { x: 158, y: 134 }, standBottom: 188, heldBottom: 171, heldTop: { x: 94, y: 58 } },
  cat: { lieBottom: 162, lieCenter: { x: 100, y: 124 }, lieNose: { x: 146, y: 116 }, standBottom: 189, heldBottom: 180, heldTop: { x: 94, y: 56 } },
  weasel: { lieBottom: 162, lieCenter: { x: 100, y: 128 }, lieNose: { x: 150, y: 116 }, standBottom: 189, heldBottom: 172, heldTop: { x: 80, y: 62 } },
  wombat: { lieBottom: 162, lieCenter: { x: 100, y: 126 }, lieNose: { x: 146, y: 118 }, standBottom: 189, heldBottom: 175, heldTop: { x: 94, y: 57 } },
  snake: { lieBottom: 162, lieCenter: { x: 100, y: 128 }, lieNose: { x: 148, y: 128 }, standBottom: 189, heldBottom: 170, heldTop: { x: 86, y: 61 } },
  tiger: { lieBottom: 162, lieCenter: { x: 100, y: 124 }, lieNose: { x: 146, y: 116 }, standBottom: 189, heldBottom: 180, heldTop: { x: 94, y: 56 } },
};

/**
 * На сколько опустить рисунок позы (в единицах 200×200), чтобы её нижний край пришёлся туда, где у стоящего
 * лапы: вольер ставит зверька по лапам стоящего, и лежачий с клубочком иначе висели бы над травой.
 */
export function poseDrop(points: ArtPoints, pose: Pose): number {
  if (pose === 'stand') return 0;
  return points.standBottom - (pose === 'lie' ? points.lieBottom : points.heldBottom);
}

/** Середина клубка на руках (held) у всех видов: Майя держит зверька за эту точку (src/art/maya.tsx). */
export const HELD_CENTER = { x: 100, y: 112 };

/**
 * Лежанка (src/art/bed.tsx). Единицы — как у рисунка хомяка (хомяк — 200), лежанка одного размера для всех видов.
 * Начало координат — точка на подушке, куда ложится зверёк: сюда встаёт нижний край лежачего (lieBottom)
 * или клубочка (heldBottom), посередине по x (lieCenter.x).
 */
export const BED = {
  /** Края рисунка вместе с тенью. */
  left: -156,
  right: 156,
  top: -94,
  bottom: 66,
  /** Середина лежанки: за неё Майя держит лежанку в сцене. */
  center: { x: 0, y: -22 },
  /** Середина лежанки сбоку (BedSide, бархат и рама высотой 56, дно на base): за неё Майя несёт лежанку. */
  sideCenter: { x: 0, y: 30 },
  /** Дно лежанки (низ рамы): здесь она стоит на траве. */
  base: 58,
};

/**
 * Волшебный куб (src/art/cube.tsx). Единицы — как у рисунка хомяка, размер один для всех видов.
 * Начало координат — середина нижнего края передней грани, на траве.
 */
export const CUBE = {
  /** Края рисунка вместе с тенью. */
  left: -70,
  right: 70,
  top: -128,
  bottom: 6,
  /** Середина куба: за неё Майя держит его в сцене. */
  center: { x: 0, y: -64 },
  base: 0,
};

/** Где над жильцом сердечко, в единицах лежанки (BED): над головой лежачего, чуть позади носа, или над макушкой клубочка. */
export function bedHeartSpot(species: SpeciesId, pose: Pose): { x: number; y: number } {
  const p = ART_POINTS[species];
  const size = speciesSize(species);
  if (pose === 'held') return { x: (p.heldTop.x - p.lieCenter.x) * size, y: (p.heldTop.y - 16 - p.heldBottom) * size };
  return { x: (p.lieNose.x - 12 - p.lieCenter.x) * size, y: (p.lieNose.y - 72 - p.lieBottom) * size };
}
