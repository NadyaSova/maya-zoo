// Точки рисунка каждого вида (координаты 200×200, как в src/art/<вид>.tsx), по которым сцены с Майей
// ставят зверька на траву, поднимают его на руки и дают таблетку (src/ui/sceneTimeline.ts).
// Без Preact и SVG: расписание сцен — чистые функции с тестами.
// Новый вид — строка здесь (без неё сборка не пройдёт); поправил рисунок позы — проверь точки.

import type { SpeciesId } from '../config/species';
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
}

export const ART_POINTS: Record<SpeciesId, ArtPoints> = {
  hamster: { lieBottom: 162, lieCenter: { x: 100, y: 123 }, lieNose: { x: 158, y: 134 }, standBottom: 188, heldBottom: 171 },
  cat: { lieBottom: 162, lieCenter: { x: 100, y: 124 }, lieNose: { x: 146, y: 116 }, standBottom: 189, heldBottom: 180 },
  weasel: { lieBottom: 162, lieCenter: { x: 100, y: 128 }, lieNose: { x: 150, y: 116 }, standBottom: 189, heldBottom: 172 },
  wombat: { lieBottom: 162, lieCenter: { x: 100, y: 126 }, lieNose: { x: 146, y: 118 }, standBottom: 189, heldBottom: 175 },
  snake: { lieBottom: 162, lieCenter: { x: 100, y: 128 }, lieNose: { x: 148, y: 128 }, standBottom: 189, heldBottom: 170 },
  tiger: { lieBottom: 162, lieCenter: { x: 100, y: 124 }, lieNose: { x: 146, y: 116 }, standBottom: 189, heldBottom: 180 },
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
