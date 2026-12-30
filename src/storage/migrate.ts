// Приведение сохранённого или импортированного состояния к текущему формату и строгая проверка.
// Вызывается при загрузке из базы и при импорте копии.

import { isBedLook, isPrizeKind } from '../config/prizes';
import { findColoring, isSpeciesId } from '../config/species';
import { isTaskId } from '../config/tasks';
import * as clock from '../logic/clock';
import { settleAnimals } from '../logic/meadow';
import type { Rng } from '../logic/rng';
import { STATE_VERSION } from '../model/state';
import type {
  ActiveTimer,
  Animal,
  AnimalLook,
  Completion,
  DayKey,
  HealEvent,
  OptionalTask,
  Prize,
  Reward,
  SicknessEvent,
  UndoEvent,
  WalkMode,
  ZooState,
} from '../model/types';

/**
 * Состояние нельзя прочитать. reason: 'broken' — испорчено или чужое;
 * 'newer' — записано более новой версией приложения. message можно показывать пользователю,
 * detail — что именно не так, для консоли.
 */
export class StateError extends Error {
  constructor(
    message: string,
    readonly reason: 'broken' | 'newer',
    readonly detail = '',
  ) {
    super(message);
  }
}

const BROKEN = 'Данные зоопарка повреждены.';
const NEWER = 'Данные сделаны в более новой версии приложения. Обнови приложение и попробуй снова.';

type Raw = Record<string, unknown>;

/** Переходы между форматами: ключ — версия, функция переводит состояние в следующую версию. */
const MIGRATIONS: Record<number, (s: Raw, now: number, rng: Rng) => Raw> = {
  // 2: отмена награды за задание без таймера — история отмен.
  1: (s) => ({ ...s, version: 2, undoEvents: [] }),
  // 3: режим прогулки. Зоопарк, который уже был, получает разовый подарок: режим включит следующий новый зверёк.
  2: (s) => ({ ...s, version: 3, walkMode: null, walkBonus: true }),
  // 4: отменённый зверёк придёт снова — следующего зверька пока никто не ждёт.
  3: (s) => ({ ...s, version: 4, nextAnimal: null }),
  // 5: призы за каждые 25 зверьков. Зоопарк, который уже был, призов ещё не получал.
  4: (s) => ({ ...s, version: 5, prizes: [] }),
  // 6: клубничная лежанка. Лежанки, которые уже были, — королевские.
  5: (s) => ({ ...s, version: 6, prizes: Array.isArray(s.prizes) ? s.prizes.map((p) => (isObject(p) ? { ...p, look: 'royal' } : p)) : s.prizes }),
  // 7: волшебный куб. Все зверьки, которые уже были, — обычные.
  6: (s) => ({ ...s, version: 7, animals: Array.isArray(s.animals) ? s.animals.map((a) => (isObject(a) ? { ...a, blocky: false } : a)) : s.animals }),
  // 8: домики. Больные — на поляну, свободные места — случайным здоровым, остальные — в домики.
  7: (s, now, rng) => ({ ...s, version: 8, animals: Array.isArray(s.animals) && s.animals.every(isObject) ? settleAnimals(s.animals, now, rng) : s.animals }),
  // 9: необязательные задания по дням. Раньше таких не было.
  8: (s) => ({ ...s, version: 9, optionalTasks: [] }),
};

/** now и rng нужны переходу на формат 8: кто из зверьков останется на поляне — случайно. */
export function migrate(raw: unknown, now: number = clock.now(), rng: Rng = Math.random): ZooState {
  if (!isObject(raw)) fail('не объект');
  let s = raw;
  if (typeof s.version !== 'number' || !Number.isInteger(s.version) || s.version < 1) fail('нет номера версии');
  let version: number = s.version;
  if (version > STATE_VERSION) throw new StateError(NEWER, 'newer', `версия ${version}`);
  while (version < STATE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) fail(`нет перехода с версии ${version}`);
    s = step(s, now, rng);
    version = s.version as number;
  }
  return checkState(s);
}

function checkState(s: Raw): ZooState {
  if (!isDay(s.firstDay)) fail('firstDay');
  if (!isDay(s.lastProcessedDay)) fail('lastProcessedDay');
  if (s.lastProcessedDay < s.firstDay) fail('lastProcessedDay раньше firstDay');
  if (typeof s.medicines !== 'number' || !Number.isInteger(s.medicines) || s.medicines < 0) fail('medicines');
  if (typeof s.walkBonus !== 'boolean') fail('walkBonus');

  const animals = list(s.animals, 'animals', checkAnimal);
  const ids = new Set(animals.map((a) => a.id));
  if (ids.size !== animals.length) fail('animals: повторяются id');
  const prizes = list(s.prizes, 'prizes', checkPrize);
  if (new Set(prizes.map((p) => p.id)).size !== prizes.length) fail('prizes: повторяются id');

  return {
    version: STATE_VERSION,
    firstDay: s.firstDay,
    lastProcessedDay: s.lastProcessedDay,
    animals,
    medicines: s.medicines,
    completions: list(s.completions, 'completions', checkCompletion),
    sicknessEvents: list(s.sicknessEvents, 'sicknessEvents', checkSicknessEvent),
    healEvents: list(s.healEvents, 'healEvents', checkHealEvent),
    undoEvents: list(s.undoEvents, 'undoEvents', checkUndoEvent),
    activeTimer: s.activeTimer === null ? null : checkTimer(s.activeTimer),
    walkMode: s.walkMode === null ? null : checkWalkMode(s.walkMode),
    walkBonus: s.walkBonus,
    nextAnimal: s.nextAnimal === null ? null : checkLook(s.nextAnimal),
    prizes,
    optionalTasks: list(s.optionalTasks, 'optionalTasks', checkOptionalTask),
  };
}

function checkOptionalTask(v: Raw, where: string): OptionalTask {
  if (!isDay(v.day)) fail(`${where}.day`);
  if (!isTaskId(v.taskId)) fail(`${where}.taskId`);
  return { day: v.day, taskId: v.taskId };
}

function checkPrize(v: Raw, where: string): Prize {
  if (!isId(v.id)) fail(`${where}.id`);
  if (!isPrizeKind(v.kind)) fail(`${where}.kind`);
  if (v.completionId !== null && !isId(v.completionId)) fail(`${where}.completionId`);
  if (!isTime(v.createdAt)) fail(`${where}.createdAt`);
  const placed = v.x !== null || v.y !== null;
  if (placed && (!isUnit(v.x) || !isUnit(v.y))) fail(`${where}: x, y — оба null или оба в 0..1`);
  const base = {
    id: v.id,
    completionId: v.completionId,
    createdAt: v.createdAt,
    x: placed ? (v.x as number) : null,
    y: placed ? (v.y as number) : null,
  };
  if (v.kind === 'bed') {
    if (!isBedLook(v.look)) fail(`${where}.look`);
    return { ...base, kind: 'bed', look: v.look };
  }
  if (v.look !== null) fail(`${where}.look`);
  return { ...base, kind: 'cube', look: null };
}

function checkLook(v: unknown): AnimalLook {
  if (!isObject(v)) fail('nextAnimal');
  if (!isSpeciesId(v.species)) fail('nextAnimal.species');
  if (typeof v.coloring !== 'string' || !findColoring(v.species, v.coloring)) fail('nextAnimal.coloring');
  return { species: v.species, coloring: v.coloring };
}

function checkWalkMode(v: unknown): WalkMode {
  if (!isObject(v)) fail('walkMode');
  if (!isTime(v.until)) fail('walkMode.until');
  if (v.completionId !== null && !isId(v.completionId)) fail('walkMode.completionId');
  if (typeof v.bonus !== 'boolean') fail('walkMode.bonus');
  return { until: v.until, completionId: v.completionId, bonus: v.bonus };
}

function checkAnimal(v: Raw, where: string): Animal {
  if (!isId(v.id)) fail(`${where}.id`);
  if (!isSpeciesId(v.species)) fail(`${where}.species`);
  if (typeof v.coloring !== 'string' || !findColoring(v.species, v.coloring)) fail(`${where}.coloring`);
  if (!isTime(v.createdAt)) fail(`${where}.createdAt`);
  if (typeof v.sick !== 'boolean') fail(`${where}.sick`);
  if (v.sick ? !isDay(v.sickSince) : v.sickSince !== null) fail(`${where}.sickSince`);
  if (!isUnit(v.x) || !isUnit(v.y)) fail(`${where}: x, y вне 0..1`);
  if (typeof v.blocky !== 'boolean') fail(`${where}.blocky`);
  if (v.releasedAt === null ? !isTime(v.housedAt) : !isTime(v.releasedAt) || v.housedAt !== null) fail(`${where}: releasedAt, housedAt`);
  if (v.sick && v.releasedAt === null) fail(`${where}: больной в домике`);
  return {
    id: v.id,
    species: v.species,
    coloring: v.coloring,
    createdAt: v.createdAt,
    sick: v.sick,
    sickSince: v.sickSince as DayKey | null,
    x: v.x,
    y: v.y,
    blocky: v.blocky,
    releasedAt: v.releasedAt as number | null,
    housedAt: v.housedAt as number | null,
  };
}

function checkCompletion(v: Raw, where: string): Completion {
  if (!isId(v.id)) fail(`${where}.id`);
  if (!isTaskId(v.taskId)) fail(`${where}.taskId`);
  if (!isDay(v.day)) fail(`${where}.day`);
  if (!isTime(v.completedAt)) fail(`${where}.completedAt`);
  return { id: v.id, taskId: v.taskId, day: v.day, completedAt: v.completedAt, reward: checkReward(v.reward, `${where}.reward`) };
}

function checkReward(v: unknown, where: string): Reward {
  if (!isObject(v)) fail(where);
  if (v.kind === 'medicine') return { kind: 'medicine' };
  if (v.kind === 'animal' && isId(v.animalId)) return { kind: 'animal', animalId: v.animalId };
  fail(where);
}

function checkSicknessEvent(v: Raw, where: string): SicknessEvent {
  if (!isDay(v.day)) fail(`${where}.day`);
  if (!isTaskId(v.taskId)) fail(`${where}.taskId`);
  if (v.animalId !== null && !isId(v.animalId)) fail(`${where}.animalId`);
  return { day: v.day, taskId: v.taskId, animalId: v.animalId };
}

function checkHealEvent(v: Raw, where: string): HealEvent {
  if (!isId(v.animalId)) fail(`${where}.animalId`);
  if (!isTime(v.healedAt)) fail(`${where}.healedAt`);
  return { animalId: v.animalId, healedAt: v.healedAt };
}

function checkUndoEvent(v: Raw, where: string): UndoEvent {
  if (!isObject(v.completion)) fail(`${where}.completion`);
  const completion = checkCompletion(v.completion, `${where}.completion`);
  if (!isTime(v.undoneAt)) fail(`${where}.undoneAt`);
  if (!Number.isInteger(v.completionsLeft) || (v.completionsLeft as number) < 0) fail(`${where}.completionsLeft`);
  return { completion, undoneAt: v.undoneAt, completionsLeft: v.completionsLeft as number };
}

function checkTimer(v: unknown): ActiveTimer {
  if (!isObject(v)) fail('activeTimer');
  if (!isTaskId(v.taskId)) fail('activeTimer.taskId');
  if (!isTime(v.startedAt)) fail('activeTimer.startedAt');
  if (!isTime(v.durationSec) || v.durationSec <= 0) fail('activeTimer.durationSec');
  return { taskId: v.taskId, startedAt: v.startedAt, durationSec: v.durationSec };
}

// Мелкие проверки

function fail(detail: string): never {
  throw new StateError(BROKEN, 'broken', detail);
}

function isObject(x: unknown): x is Raw {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function list<T>(x: unknown, name: string, check: (v: Raw, where: string) => T): T[] {
  if (!Array.isArray(x)) fail(`${name}: не список`);
  return x.map((v, i) => {
    const where = `${name}[${i}]`;
    if (!isObject(v)) fail(`${where}: не объект`);
    return check(v, where);
  });
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (x: unknown): x is DayKey => typeof x === 'string' && DAY_RE.test(x);
const isTime = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const isUnit = (x: unknown): x is number => isTime(x) && x >= 0 && x <= 1;
