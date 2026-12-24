// Поляна и домики: кто гуляет, а кто сидит в домике своего вида. SPEC.md, раздел «Поляна и домики».
// На поляне одновременно не больше MEADOW_LIMIT зверьков; больные всегда на поляне. Чистые функции: время (now)
// и случайность (rng) приходят параметрами, входное состояние не меняется.

import { findSpecies, type ColoringConfig, type SpeciesId } from '../config/species';
import type { Animal, ZooState } from '../model/types';
import type { Rng } from './rng';

/** Сколько зверьков гуляет на поляне одновременно. Остальные — в домиках. */
export const MEADOW_LIMIT = 20;
/** Сколько зверьков выпускает из домиков колокольчик. */
export const BELL_COUNT = 10;

const NOBODY: ReadonlySet<string> = new Set();

/** Зверёк на поляне (не в домике). */
export function onMeadow(a: Animal): boolean {
  return a.releasedAt !== null;
}

/** Виды, у которых есть домик, — все, какие есть у Майи, по порядку появления: новый домик не сдвигает старые. */
export function houseSpecies(animals: readonly Animal[]): SpeciesId[] {
  return [...new Set(animals.map((a) => a.species))];
}

/** Кто сидит в домике вида: раскраски по порядку каталога и сколько таких зверьков. Раскрасок, которых в домике нет, нет и здесь. */
export function houseContents(animals: readonly Animal[], species: SpeciesId): { coloring: ColoringConfig; count: number }[] {
  const inside = animals.filter((a) => a.species === species && !onMeadow(a));
  return (findSpecies(species)?.colorings ?? [])
    .map((coloring) => ({ coloring, count: inside.filter((a) => a.coloring === coloring.id).length }))
    .filter((c) => c.count > 0);
}

/**
 * Пока на поляне больше MEADOW_LIMIT, в домик уходит здоровый зверёк, который гуляет дольше всех (самый ранний
 * releasedAt). Больные и keep (только что вышедшие, вылеченный) не уходят. Уходить некому — лимит остаётся превышен.
 */
export function trimMeadow(animals: Animal[], now: number, keep: ReadonlySet<string> = NOBODY): Animal[] {
  const extra = animals.filter(onMeadow).length - MEADOW_LIMIT;
  if (extra <= 0) return animals;
  const leaving = new Set(
    animals
      .filter((a) => onMeadow(a) && !a.sick && !keep.has(a.id))
      .sort((a, b) => a.releasedAt! - b.releasedAt!)
      .slice(0, extra),
  );
  return leaving.size === 0 ? animals : animals.map((a) => (leaving.has(a) ? { ...a, releasedAt: null, housedAt: now } : a));
}

/** Зверьки ids выходят из домиков на поляну; лишние по лимиту уходят домой. Кто уже на поляне, гуляет как гулял. */
export function bringOut(animals: Animal[], ids: ReadonlySet<string>, now: number): Animal[] {
  if (ids.size === 0) return animals;
  return trimMeadow(
    animals.map((a) => (ids.has(a.id) && !onMeadow(a) ? { ...a, releasedAt: now, housedAt: null } : a)),
    now,
    ids,
  );
}

/** Из домика выходит зверёк этой раскраски, который сидел там дольше всех. Такого нет — ничего не меняется. */
export function releaseFromHouse(state: ZooState, species: SpeciesId, coloring: string, now: number): ZooState {
  const inside = state.animals.filter((a) => a.species === species && a.coloring === coloring && !onMeadow(a));
  if (inside.length === 0) return state;
  const first = inside.reduce((best, a) => (a.housedAt! < best.housedAt! ? a : best));
  return { ...state, animals: bringOut(state.animals, new Set([first.id]), now) };
}

/**
 * Колокольчик: из домиков выходят BELL_COUNT случайных зверьков (или все, кто там есть), потом домой уходят лишние.
 * Выходящие выбраны раньше, чем кто-то ушёл домой. Домики пустые — ничего не меняется.
 */
export function ringBell(state: ZooState, now: number, rng: Rng): ZooState {
  const inside = state.animals.filter((a) => !onMeadow(a));
  if (inside.length === 0) return state;
  const out = shuffled(inside, rng).slice(0, BELL_COUNT);
  return { ...state, animals: bringOut(state.animals, new Set(out.map((a) => a.id)), now) };
}

/** Фонарик: зверёк уходит с поляны в свой домик. Больной не уходит; кто уже в домике — ничего не меняется. */
export function sendHome(state: ZooState, animalId: string, now: number): ZooState {
  const animal = state.animals.find((a) => a.id === animalId);
  if (!animal || animal.sick || !onMeadow(animal)) return state;
  return { ...state, animals: state.animals.map((a) => (a === animal ? { ...a, releasedAt: null, housedAt: now } : a)) };
}

/**
 * Расселяет зоопарк, который был до домиков: все больные — на поляну, свободные места — случайным здоровым,
 * остальные — в домики. Время у каждого своё (на миллисекунду раньше соседа), чтобы дальше они менялись
 * в случайном порядке, а не по порядку получения.
 */
export function settleAnimals<T extends { sick?: unknown }>(animals: readonly T[], now: number, rng: Rng): (T & Pick<Animal, 'releasedAt' | 'housedAt'>)[] {
  const order = new Map(shuffled(animals.filter((a) => a.sick !== true), rng).map((a, i) => [a, i]));
  const free = MEADOW_LIMIT - (animals.length - order.size);
  return animals.map((a) => {
    const i = order.get(a);
    if (i === undefined) return { ...a, releasedAt: now, housedAt: null };
    return i < free ? { ...a, releasedAt: now - i, housedAt: null } : { ...a, releasedAt: null, housedAt: now - i };
  });
}

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
