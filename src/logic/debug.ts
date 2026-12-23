// Отладка: тестовые зверьки, болезнь без пропусков, лекарства, режим прогулки, лежанка и куб без награды. Не правила игры — история (completions,
// sicknessEvents) не меняется, чтобы статистика не показывала выдуманных выполнений и пропусков.
// Используется из консоли (window.mayaZoo) и из отладочной панели (src/ui/DebugPanel.tsx).

import type { PrizeKind } from '../config/prizes';
import type { Animal, Prize, ZooState } from '../model/types';
import { dayKey } from './days';
import { bringOut, trimMeadow } from './meadow';
import { pickFrom, type Rng } from './rng';
import { allowedSpecies, newPrize, rollColoring, WALK_MODE_MS } from './rules';

/** Добавляет n здоровых зверьков: вид по тем же правилам, что и награда (allowedSpecies, rollColoring), случайное место. Лишние по лимиту поляны уходят в домики. */
export function addTestAnimals(state: ZooState, n: number, now: number, rng: Rng): ZooState {
  checkCount(n);
  const taken = new Set(state.animals.map((a) => a.id));
  const added: Animal[] = [];
  for (let i = 0; i < n; i++) {
    const all = [...state.animals, ...added];
    const species = pickFrom(allowedSpecies(all), rng);
    let id: string;
    do id = `test-${now.toString(36)}-${Math.floor(rng() * 36 ** 6).toString(36)}`;
    while (taken.has(id));
    taken.add(id);
    added.push({
      id,
      species: species.id,
      coloring: rollColoring(species, all, rng).id,
      createdAt: now,
      sick: false,
      sickSince: null,
      x: rng(),
      y: rng(),
      blocky: false,
      releasedAt: now,
      housedAt: null,
    });
  }
  return { ...state, animals: trimMeadow([...state.animals, ...added], now) };
}

/** Делает больными n случайных здоровых зверьков (сколько есть, если здоровых меньше). Кто был в домике, выходит. */
export function makeSick(state: ZooState, n: number, now: number, rng: Rng): ZooState {
  checkCount(n);
  const today = dayKey(now);
  const animals = [...state.animals];
  for (let k = 0; k < n; k++) {
    const healthy = animals.flatMap((a, i) => (a.sick ? [] : [i]));
    if (healthy.length === 0) break;
    const i = pickFrom(healthy, rng);
    animals[i] = { ...animals[i]!, sick: true, sickSince: today };
  }
  const housed = new Set(animals.filter((a) => a.sick && a.releasedAt === null).map((a) => a.id));
  return { ...state, animals: bringOut(animals, housed, now) };
}

/**
 * Кладёт n лекарств в аптечку. В обход правила «лекарств не больше, чем больных»:
 * так можно проверить, что лишнее лекарство не ломает награду и лечение.
 */
export function addMedicine(state: ZooState, n: number): ZooState {
  checkCount(n);
  return { ...state, medicines: state.medicines + n };
}

/** Приз без награды (completionId null): не поставлен, ждёт посреди вольера, как настоящий. */
export function addPrize(state: ZooState, kind: PrizeKind, now: number, rng: Rng): { state: ZooState; prize: Prize } {
  const prize = newPrize(state, kind, null, now, rng);
  return { state: { ...state, prizes: [...state.prizes, prize] }, prize };
}

/** Включает режим прогулки на час от now, без награды. */
export function startWalkMode(state: ZooState, now: number): ZooState {
  return { ...state, walkMode: { until: now + WALK_MODE_MS, completionId: null, bonus: false } };
}

function checkCount(n: number): void {
  if (!Number.isInteger(n) || n < 0) throw new Error(`Нужно целое число от 0, а не ${n}`);
}
