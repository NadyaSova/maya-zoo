// Правила зоопарка: пропуски и болезнь, награда и её отмена, забытые отметки, необязательные задания, лечение, режим прогулки, призы, волшебный куб. SPEC.md, разделы «Задания»,
// «Пропуски и болезнь», «Награда и лечение», «Режим прогулки» и «Призы за каждые 25 зверьков». Чистые функции: время (now) и случайность (rng) приходят параметрами,
// входное состояние не меняется — возвращается новое.

import { BED_LOOKS, CUBE_PRIZE_NUMBER, PRIZE_EVERY, type BedLook, type PrizeKind } from '../config/prizes';
import { findColoring, findSpecies, RARITY_WEIGHT, SPECIES, type ColoringConfig, type SpeciesConfig, type SpeciesId } from '../config/species';
import { findTask, TASKS, TIMERS_ENABLED, usesTimer, type TaskConfig, type TaskId } from '../config/tasks';
import type { ActiveTimer, Animal, AnimalLook, Completion, DayKey, Prize, Reward, SicknessEvent, ZooState } from '../model/types';
import { dayKey, nextDay, prevDay, weekday } from './days';
import { bringOut, trimMeadow } from './meadow';
import { pickFrom, pickWeighted, type Rng } from './rng';

/** Действие нарушает правила. code — для интерфейса, message — для консоли. */
export class RuleError extends Error {
  constructor(
    readonly code: 'unknown-task' | 'already-done' | 'no-animal' | 'not-sick' | 'no-medicine' | 'cannot-undo' | 'no-prize' | 'cannot-mark' | 'unknown-animal',
    message: string,
  ) {
    super(message);
  }
}

/** Сделал ли взрослый это задание необязательным на этот день (setOptional). */
export function isOptional(state: ZooState, taskId: TaskId, day: DayKey): boolean {
  return state.optionalTasks.some((o) => o.day === day && o.taskId === taskId);
}

/** Обязательно ли задание в этот день: положено по расписанию (isScheduled) и не сделано необязательным. */
export function isRequired(state: ZooState, task: TaskConfig & { id: TaskId }, day: DayKey): boolean {
  return isScheduled(task, day) && !isOptional(state, task.id, day);
}

/** Положено ли задание по расписанию: ежедневное, задание уже было (startDay) и день не выходной для него. */
export function isScheduled(task: TaskConfig, day: DayKey): boolean {
  return task.daily && (task.startDay === null || day >= task.startDay) && !task.daysOff.includes(weekday(day));
}

/** Момент окончания таймера. */
export function timerEndsAt(timer: ActiveTimer): number {
  return timer.startedAt + timer.durationSec * 1000;
}

/**
 * Пропуски за завершённые дни: после lastProcessedDay до вчерашнего включительно.
 * Каждое невыполненное ежедневное задание за каждый день делает больным одного случайного
 * здорового зверька; если здоровых нет — запись с animalId = null. Выходной задания
 * (TaskConfig.daysOff) и день, на который оно сделано необязательным, пропуском не считаются.
 * Заболевшие в домиках выходят на поляну (logic/meadow.ts).
 * Повторный вызов ничего не меняет: обработанные дни запоминаются в lastProcessedDay.
 *
 * Если таймер уже закончился, но ещё не засчитан, день его окончания и следующие дни ждут:
 * задание засчитывается в день окончания таймера (SPEC.md, «Сутки»), и его нельзя
 * посчитать пропуском раньше, чем приложение выдаст награду.
 */
export function processMissedDays(state: ZooState, now: number, rng: Rng): ZooState {
  let last = prevDay(dayKey(now));
  if (state.activeTimer) {
    const end = timerEndsAt(state.activeTimer);
    if (end <= now) {
      const beforeTimer = prevDay(dayKey(end));
      if (beforeTimer < last) last = beforeTimer;
    }
  }
  if (last <= state.lastProcessedDay) return state;

  const done = new Set(state.completions.map((c) => `${c.day}|${c.taskId}`));
  const animals = [...state.animals];
  const events: SicknessEvent[] = [];

  for (let day = nextDay(state.lastProcessedDay); day <= last; day = nextDay(day)) {
    for (const task of TASKS) {
      if (!isRequired(state, task, day) || done.has(`${day}|${task.id}`)) continue;
      events.push(infect(animals, task.id, day, rng));
    }
  }

  return { ...state, lastProcessedDay: last, animals: bringOutSick(animals, now), sicknessEvents: [...state.sicknessEvents, ...events] };
}

/**
 * Пропуск задания: случайный здоровый зверёк заболевает (список animals меняется на месте), возвращается запись
 * о пропуске. spared не заболевают; заражать некого — запись с animalId = null.
 */
function infect(animals: Animal[], taskId: TaskId, day: DayKey, rng: Rng, spared: ReadonlySet<string | null> = new Set()): SicknessEvent {
  const healthy = animals.map((a, i) => ({ a, i })).filter(({ a }) => !a.sick && !spared.has(a.id));
  if (healthy.length === 0) return { day, taskId, animalId: null };
  const { a, i } = pickFrom(healthy, rng);
  animals[i] = { ...a, sick: true, sickSince: day };
  return { day, taskId, animalId: a.id };
}

/** Заболевшие в домиках выходят на поляну. */
function bringOutSick(animals: Animal[], now: number): Animal[] {
  return bringOut(animals, new Set(animals.filter((a) => a.sick && a.releasedAt === null).map((a) => a.id)), now);
}

/** Можно ли выполнить задание сейчас: ежедневное — один раз за день, остальные — без ограничений. */
export function canComplete(state: ZooState, taskId: TaskId, now: number): boolean {
  const task = findTask(taskId);
  if (!task) return false;
  if (!task.daily) return true;
  const today = dayKey(now);
  return !state.completions.some((c) => c.taskId === taskId && c.day === today);
}

/**
 * Выполнение задания. now — момент выполнения; для задания с таймером — момент окончания таймера.
 * Сначала обрабатываются пропуски, потом награда: больных больше, чем лекарств, — лекарство,
 * иначе новый зверёк. У задания с rewardSpecies награда — всегда зверёк этого вида.
 * Если ждёт отменённый зверёк (nextAnimal), новый зверёк получает его вид и раскраску, и ожидание снимается;
 * у задания с rewardSpecies — только если вид тот же.
 * Если таймер был запущен для этого задания, он снимается.
 * Новый зверёк включает режим прогулки на час от now, если зверьков стало кратно WALK_MODE_EVERY
 * или есть разовый подарок walkBonus и день награды не раньше WALK_BONUS_FROM (подарок тратится).
 * Новый зверёк приносит приз (prize в результате), если с ним призов за зверьков меньше, чем положено
 * (prizeOwed): обычно это 25-й, 50-й, 75-й… Приз ещё не поставлен и ждёт посреди вольера.
 */
export function completeTask(
  state: ZooState,
  taskId: TaskId,
  now: number,
  rng: Rng,
): { state: ZooState; reward: Reward; prize: Prize | null } {
  const task = findTask(taskId);
  if (!task) throw new RuleError('unknown-task', `Неизвестное задание: ${taskId}`);
  if (!canComplete(state, taskId, now)) throw new RuleError('already-done', `Задание ${taskId} сегодня уже выполнено`);

  const s = processMissedDays(state, now, rng);
  const sick = s.animals.filter((a) => a.sick).length;
  const given = giveReward(s, task, dayKey(now), now, rng, task.rewardSpecies === null && sick > s.medicines);
  const timer = given.state.activeTimer;
  return { ...given, state: { ...given.state, activeTimer: timer?.taskId === taskId ? null : timer } };
}

/** Итог выполнения: новое состояние, награда и приз, если новый зверёк его принёс. */
interface Given {
  state: ZooState;
  reward: Reward;
  prize: Prize | null;
}

/**
 * Записывает выполнение задания за день day и выдаёт награду: medicine — лекарство, иначе новый зверёк
 * (с ним — режим прогулки и приз, если положены). Новый зверёк сразу на поляне, лишний по лимиту уходит в домик. Пропуски и то, можно ли выполнить задание, проверяет вызывающий.
 */
function giveReward(s: ZooState, task: TaskConfig & { id: TaskId }, day: DayKey, now: number, rng: Rng, medicine: boolean): Given {
  let reward: Reward;
  let animals = s.animals;
  let medicines = s.medicines;
  let nextAnimal = s.nextAnimal;
  if (medicine) {
    reward = { kind: 'medicine' };
    medicines += 1;
  } else {
    // Отменённый зверёк приходит снова; за хомяка — только если отменили хомяка, иначе он ждёт дальше.
    const look = nextAnimal && (task.rewardSpecies === null || task.rewardSpecies === nextAnimal.species) ? nextAnimal : null;
    if (look) nextAnimal = null;
    const animal = newAnimal(s, now, rng, task.rewardSpecies, look);
    reward = { kind: 'animal', animalId: animal.id };
    animals = trimMeadow([...animals, animal], now, new Set([animal.id]));
  }

  const completion: Completion = {
    id: newId('c', now, rng, new Set(s.completions.map((c) => c.id))),
    taskId: task.id,
    day,
    completedAt: now,
    reward,
  };

  const gift = s.walkBonus && dayKey(now) >= WALK_BONUS_FROM;
  const walkStarts = reward.kind === 'animal' && (gift || animals.length % WALK_MODE_EVERY === 0);
  const prize = reward.kind === 'animal' && prizeOwed(s.prizes, animals.length) ? newPrize(s, nextPrizeKind(s.prizes), completion.id, now, rng) : null;

  return {
    state: {
      ...s,
      animals,
      medicines,
      completions: [...s.completions, completion],
      walkMode: walkStarts ? { until: now + WALK_MODE_MS, completionId: completion.id, bonus: gift } : s.walkMode,
      walkBonus: gift && walkStarts ? false : s.walkBonus,
      nextAnimal,
      prizes: prize ? [...s.prizes, prize] : s.prizes,
    },
    reward,
    prize,
  };
}

/**
 * Задания, которые можно отметить за прошедший день задним числом (markForgotten): в этот день они уже были
 * (startDay) и не отмечены. Выходной задания не мешает. Сегодня, будущие дни и дни до первого запуска — пусто.
 */
export function forgottenTasks(state: ZooState, day: DayKey, now: number): (TaskConfig & { id: TaskId })[] {
  if (day < state.firstDay || day >= dayKey(now)) return [];
  return TASKS.filter(
    (t) => (t.startDay === null || day >= t.startDay) && !state.completions.some((c) => c.day === day && c.taskId === t.id),
  );
}

/**
 * Забытая отметка: задание было сделано в прошедший день day, но его не отметили (SPEC.md, «Забытые отметки»).
 * Последствия пропуска убираются: запись о нём удаляется, заболевший из-за него зверёк выздоравливает без лекарства.
 * Если его уже вылечили, в аптечку возвращается потраченное лекарство. Награда — всегда новый зверёк, даже если
 * есть другие больные. Идущий таймер не меняется: он про сегодняшний день.
 */
export function markForgotten(state: ZooState, taskId: TaskId, day: DayKey, now: number, rng: Rng): Given {
  const task = findTask(taskId);
  if (!task) throw new RuleError('unknown-task', `Неизвестное задание: ${taskId}`);
  if (!forgottenTasks(state, day, now).some((t) => t.id === taskId)) {
    throw new RuleError('cannot-mark', `Задание ${taskId} нельзя отметить за ${day}`);
  }
  return giveReward(forgiveMiss(processMissedDays(state, now, rng), taskId, day), task, day, now, rng, false);
}

/** Что взрослый может поменять у задания в этот день (SPEC.md, «Задания по дням»). */
export interface DayTask {
  task: TaskConfig & { id: TaskId };
  /** Можно отметить сделанным (markForgotten). */
  canMark: boolean;
  /** Можно сделать необязательным или снова обязательным (setOptional). */
  canSetOptional: boolean;
  /** Сейчас необязательное. */
  optional: boolean;
}

/**
 * Задания дня, у которых есть что поменять. Прошедший день — отметить забытое или сделать необязательным; сегодня
 * и будущие дни — только сделать необязательным. Необязательным может быть задание, которое в этот день положено
 * по расписанию и ещё не сделано. Дни до первого запуска — пусто.
 */
export function dayTasks(state: ZooState, day: DayKey, now: number): DayTask[] {
  if (day < state.firstDay) return [];
  const forgotten = new Set(forgottenTasks(state, day, now).map((t) => t.id));
  return TASKS.map((task) => ({
    task,
    canMark: forgotten.has(task.id),
    canSetOptional: isScheduled(task, day) && !state.completions.some((c) => c.day === day && c.taskId === task.id),
    optional: isOptional(state, task.id, day),
  })).filter((t) => t.canMark || t.canSetOptional);
}

/**
 * Делает задание необязательным на день day (прошедший, сегодняшний или будущий) или снова обязательным.
 * Необязательное и не сделанное — не пропуск: никто не болеет, серия не прерывается, награды нет. Сделать его
 * можно, награда обычная.
 * Если за этот день уже записан пропуск, его последствия убираются, как у забытой отметки (forgiveMiss).
 * Снова обязательное в уже обработанный день — пропуск: заболевает случайный здоровый зверёк. Кто уже болел из-за
 * этого же дня, второй раз не заболевает: по дню болезни forgiveMiss находит, от какого она пропуска.
 */
export function setOptional(state: ZooState, taskId: TaskId, day: DayKey, optional: boolean, now: number, rng: Rng): ZooState {
  const s = processMissedDays(state, now, rng);
  if (!dayTasks(s, day, now).some((t) => t.task.id === taskId && t.canSetOptional)) {
    throw new RuleError('cannot-mark', `Задание ${taskId} нельзя сделать необязательным за ${day}`);
  }
  if (isOptional(s, taskId, day) === optional) return s;
  if (optional) {
    const forgiven = forgiveMiss(s, taskId, day);
    const healed = new Set(forgiven.animals.filter((a, i) => a !== s.animals[i]).map((a) => a.id));
    return { ...forgiven, animals: trimMeadow(forgiven.animals, now, healed), optionalTasks: [...s.optionalTasks, { day, taskId }] };
  }
  const required = { ...s, optionalTasks: s.optionalTasks.filter((o) => o.day !== day || o.taskId !== taskId) };
  // День первого запуска не штрафуется, а необработанные дни проверит processMissedDays.
  if (day === s.firstDay || day > s.lastProcessedDay) return required;
  const animals = [...s.animals];
  const spared = new Set(s.sicknessEvents.filter((e) => e.day === day).map((e) => e.animalId));
  const miss = infect(animals, taskId, day, rng, spared);
  return { ...required, animals: bringOutSick(animals, now), sicknessEvents: [...s.sicknessEvents, miss] };
}

/** Убирает пропуск задания за день и болезнь от него. Пропуска не было — ничего не меняется. */
function forgiveMiss(state: ZooState, taskId: TaskId, day: DayKey): ZooState {
  const miss = state.sicknessEvents.find((e) => e.day === day && e.taskId === taskId);
  if (!miss) return state;
  const s = { ...state, sicknessEvents: state.sicknessEvents.filter((e) => e !== miss) };
  const animal = s.animals.find((a) => a.id === miss.animalId);
  if (!animal) return s;
  // За один день зверёк заболевает не больше одного раза, поэтому день болезни указывает на этот пропуск.
  if (animal.sick && animal.sickSince === day) {
    return { ...s, animals: s.animals.map((a) => (a === animal ? { ...a, sick: false, sickSince: null } : a)) };
  }
  return { ...s, medicines: s.medicines + 1 }; // от этой болезни его уже вылечили
}

/**
 * Положен ли приз при animalCount зверьках: призов за зверьков (не отладочных, completionId не null)
 * меньше, чем animalCount / PRIZE_EVERY (целая часть). Так пропущенный приз приходит со следующим зверьком:
 * у Майи было 25 зверьков до появления призов — приз принёс 26-й, а дальше снова 50-й, 75-й…
 */
export function prizeOwed(prizes: readonly Prize[], animalCount: number): boolean {
  return earnedPrizes(prizes) < Math.floor(animalCount / PRIZE_EVERY);
}

/** Сколько призов получено за зверьков: отладочные (completionId null) не считаются. */
function earnedPrizes(prizes: readonly Prize[]): number {
  return prizes.filter((p) => p.completionId !== null).length;
}

/** Каким будет следующий приз за зверьков: приз номер cubeNumber — волшебный куб (null — куб выключен), остальные — лежанки. */
export function nextPrizeKind(prizes: readonly Prize[], cubeNumber: number | null = CUBE_PRIZE_NUMBER): PrizeKind {
  return earnedPrizes(prizes) + 1 === cubeNumber ? 'cube' : 'bed';
}

/**
 * Новый приз, ещё не поставленный. Вид лежанки — newBedLook.
 * completionId — за какое выполнение (null — в отладке).
 */
export function newPrize(state: ZooState, kind: PrizeKind, completionId: string | null, now: number, rng: Rng): Prize {
  const id = newId('p', now, rng, new Set(state.prizes.map((p) => p.id)));
  const base = { id, completionId, createdAt: now, x: null, y: null };
  return kind === 'cube' ? { ...base, kind, look: null } : { ...base, kind, look: newBedLook(state.prizes, rng) };
}

/**
 * Вид новой лежанки: лежанок одного вида больше, чем другого, не более чем на 1. Поэтому выбор — равновероятно
 * из видов, которых сейчас меньше всего. Считаются все лежанки, и отладочные.
 */
export function newBedLook(prizes: readonly Prize[], rng: Rng): BedLook {
  const count = (look: BedLook) => prizes.filter((p) => p.kind === 'bed' && p.look === look).length;
  const fewest = Math.min(...BED_LOOKS.map((b) => count(b.id)));
  return pickFrom(
    BED_LOOKS.filter((b) => count(b.id) === fewest),
    rng,
  ).id;
}

/**
 * Ставит или переставляет приз: x, y — доли 0..1 поля этого приза в вольере (вне 0..1 — прижимаются к краю).
 * Режим прогулки не проверяется: это дело интерфейса. В историю не записывается.
 */
export function placePrize(state: ZooState, prizeId: string, x: number, y: number): ZooState {
  const index = state.prizes.findIndex((p) => p.id === prizeId);
  const prize = state.prizes[index];
  if (!prize) throw new RuleError('no-prize', `Нет приза ${prizeId}`);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Место не число: ${x}, ${y}`);
  const prizes = [...state.prizes];
  prizes[index] = { ...prize, x: unit(x), y: unit(y) };
  return { ...state, prizes };
}

/** Первый ещё не поставленный приз (он ждёт посреди вольера) или null. */
export function waitingPrize(state: ZooState): Prize | null {
  return state.prizes.find((p) => p.x === null) ?? null;
}

/** Режим прогулки включается новым зверьком, когда зверьков становится 10, 20, 30… */
export const WALK_MODE_EVERY = 10;
/** С какого дня приложения (сутки с 04:00) действует разовый подарок walkBonus: зверьки до этого дня его не тратят. */
export const WALK_BONUS_FROM: DayKey = '2026-12-09';
/** Сколько длится режим прогулки, мс. */
export const WALK_MODE_MS = 3_600_000;

/** Идёт ли режим прогулки: зверька можно отвести на новое место (moveAnimal). */
export function walkModeOn(state: ZooState, now: number): boolean {
  return state.walkMode !== null && now < state.walkMode.until;
}

/**
 * Зверёк переходит на новое место: x, y — доли 0..1 поля вольера, как в Animal (вне 0..1 — прижимаются к краю).
 * Режим прогулки не проверяется: это дело интерфейса. В историю не записывается.
 */
export function moveAnimal(state: ZooState, animalId: string, x: number, y: number): ZooState {
  const index = state.animals.findIndex((a) => a.id === animalId);
  const animal = state.animals[index];
  if (!animal) throw new RuleError('no-animal', `Нет зверька ${animalId}`);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Место не число: ${x}, ${y}`);
  const animals = [...state.animals];
  animals[index] = { ...animal, x: unit(x), y: unit(y) };
  return { ...state, animals };
}

/**
 * Волшебный куб превращает зверька: обычный становится кубическим, кубический — обычным. Больного тоже можно.
 * Включён ли куб, не проверяется: это дело интерфейса. В историю не записывается.
 */
export function toggleBlocky(state: ZooState, animalId: string): ZooState {
  if (!state.animals.some((a) => a.id === animalId)) throw new RuleError('no-animal', `Нет зверька ${animalId}`);
  return { ...state, animals: state.animals.map((a) => (a.id === animalId ? { ...a, blocky: !a.blocky } : a)) };
}

/**
 * Выполнение, награду за которое можно отменить, или null. Отменить можно только последнее выполнение,
 * только задания без таймера (usesTimer) и только один раз: после отмены — снова, лишь когда придёт новая награда.
 * Ежедневное — только в тот же день: в прошедшем дне его уже не сделать заново, а забытая отметка (markForgotten)
 * успела убрать пропуск и болезнь.
 * Зверька — пока он ни разу не болел (иначе на него ссылается история болезни); лекарство — пока
 * в аптечке есть хоть одно.
 */
export function undoableCompletion(state: ZooState, now: number, timersOn: boolean = TIMERS_ENABLED): Completion | null {
  const last = state.completions[state.completions.length - 1];
  if (!last) return null;
  const lastUndo = state.undoEvents[state.undoEvents.length - 1];
  if (lastUndo && state.completions.length <= lastUndo.completionsLeft) return null;
  const task = findTask(last.taskId);
  if (!task || usesTimer(task, timersOn)) return null;
  if (task.daily && last.day !== dayKey(now)) return null;
  const reward = last.reward;
  if (reward.kind === 'medicine') return state.medicines > 0 ? last : null;
  if (!state.animals.some((a) => a.id === reward.animalId)) return null;
  if (state.sicknessEvents.some((e) => e.animalId === reward.animalId)) return null;
  return last;
}

/**
 * Отмена последней награды (undoableCompletion): зверёк уходит из вольера или лекарство из аптечки,
 * выполнение удаляется из истории и записывается в undoEvents. Если этот зверёк включил режим прогулки,
 * режим выключается, а потраченный на него разовый подарок (walkBonus) возвращается.
 * Вид и раскраска отменённого зверька запоминаются (nextAnimal): следующий новый зверёк будет таким же.
 * Приз, который принёс этот зверёк, пропадает, где бы он ни стоял.
 */
export function undoLastReward(state: ZooState, now: number): ZooState {
  const completion = undoableCompletion(state, now);
  if (!completion) throw new RuleError('cannot-undo', 'Отменять нечего');
  const reward = completion.reward;
  const completions = state.completions.slice(0, -1);
  const walk = state.walkMode;
  const walkUndone = walk !== null && walk.completionId === completion.id;
  const undoneAnimal = reward.kind === 'animal' ? state.animals.find((a) => a.id === reward.animalId) : undefined;
  return {
    ...state,
    animals: reward.kind === 'animal' ? state.animals.filter((a) => a.id !== reward.animalId) : state.animals,
    medicines: reward.kind === 'medicine' ? state.medicines - 1 : state.medicines,
    completions,
    undoEvents: [...state.undoEvents, { completion, undoneAt: now, completionsLeft: completions.length }],
    walkMode: walkUndone ? null : walk,
    walkBonus: state.walkBonus || (walkUndone && walk.bonus),
    nextAnimal: undoneAnimal ? { species: undoneAnimal.species, coloring: undoneAnimal.coloring } : state.nextAnimal,
    prizes: state.prizes.some((p) => p.completionId === completion.id)
      ? state.prizes.filter((p) => p.completionId !== completion.id)
      : state.prizes,
  };
}

/**
 * Взрослый выбирает, каким будет следующий новый зверёк (SPEC.md, «Следующий зверёк на заказ»): вид и раскраска
 * кладутся в nextAnimal, как у отменённого зверька, и ограничения ровного распределения на него не действуют.
 * Заменяет того, кто уже ждал (и отменённого тоже). null — заказ снят, следующий зверёк снова случайный.
 */
export function orderNextAnimal(state: ZooState, look: AnimalLook | null): ZooState {
  if (look && !findColoring(look.species, look.coloring)) {
    throw new RuleError('unknown-animal', `Нет такого зверька: ${look.species} ${look.coloring}`);
  }
  return { ...state, nextAnimal: look && { species: look.species, coloring: look.coloring } };
}

/**
 * Лечение: тратит одно лекарство, зверёк выздоравливает и остаётся на поляне. Если из-за больных на поляне
 * больше зверьков, чем можно, лишние здоровые уходят в домики.
 */
export function healAnimal(state: ZooState, animalId: string, now: number): ZooState {
  const index = state.animals.findIndex((a) => a.id === animalId);
  const animal = state.animals[index];
  if (!animal) throw new RuleError('no-animal', `Нет зверька ${animalId}`);
  if (!animal.sick) throw new RuleError('not-sick', `Зверёк ${animalId} здоров`);
  if (state.medicines <= 0) throw new RuleError('no-medicine', 'В аптечке нет лекарств');

  const animals = [...state.animals];
  animals[index] = { ...animal, sick: false, sickSince: null };
  return {
    ...state,
    animals: trimMeadow(animals, now, new Set([animalId])),
    medicines: state.medicines - 1,
    healEvents: [...state.healEvents, { animalId, healedAt: now }],
  };
}

/**
 * Раскраска нового зверька. Сначала по весам редкости (RARITY_WEIGHT) — это решает, редкая выйдет или обычная.
 * Редкие и очень редкие так и остаются случайными. Если вышла обычная, она выбирается заново, равновероятно
 * из разрешённых (allowedCommonColorings): так шанс редкой не зависит от того, сколько обычных уже есть.
 * animals — все зверьки вольера, нужен ли вид — функция отберёт сама.
 */
export function rollColoring(species: SpeciesConfig, animals: readonly Animal[], rng: Rng): ColoringConfig {
  const rolled = pickWeighted(species.colorings, (c) => RARITY_WEIGHT[c.rarity], rng);
  if (rolled.rarity !== 'common') return rolled;
  return pickFrom(allowedCommonColorings(species, animals), rng);
}

/** Наибольшая разница в числе зверьков одного вида между самой частой и самой редкой обычной раскраской. */
export const MAX_COLORING_GAP = 2;

/**
 * Обычные раскраски вида, которые можно дать новому зверьку: после добавления зверьков этого вида
 * с этой раскраской будет не больше, чем с самой редкой обычной раскраской плюс MAX_COLORING_GAP.
 * Считаются все зверьки этого вида, и больные тоже; редкие раскраски не считаются и не ограничиваются.
 * Самая редкая обычная раскраска разрешена всегда, поэтому список не бывает пустым, если у вида есть обычные.
 */
export function allowedCommonColorings(species: SpeciesConfig, animals: readonly Animal[]): ColoringConfig[] {
  const common = species.colorings.filter((c) => c.rarity === 'common');
  const counts = new Map<string, number>();
  for (const a of animals) if (a.species === species.id) counts.set(a.coloring, (counts.get(a.coloring) ?? 0) + 1);
  const count = (c: ColoringConfig) => counts.get(c.id) ?? 0;
  const min = Math.min(...common.map(count));
  return common.filter((c) => count(c) + 1 - min <= MAX_COLORING_GAP);
}

/** Наибольшая разница в числе зверьков между самым частым и самым редким видом. */
export const MAX_SPECIES_GAP = 2;

/**
 * Виды, из которых можно выбрать нового зверька: после добавления зверьков этого вида будет
 * не больше, чем зверьков самого редкого вида плюс MAX_SPECIES_GAP. Считаются все зверьки, и больные тоже.
 * Самый редкий вид разрешён всегда, поэтому список не бывает пустым.
 */
export function allowedSpecies(animals: readonly Animal[]): (typeof SPECIES)[number][] {
  const counts = new Map<string, number>();
  for (const a of animals) counts.set(a.species, (counts.get(a.species) ?? 0) + 1);
  const count = (s: (typeof SPECIES)[number]) => counts.get(s.id) ?? 0;
  const min = Math.min(...SPECIES.map(count));
  return SPECIES.filter((s) => count(s) + 1 - min <= MAX_SPECIES_GAP);
}

/**
 * Новый здоровый зверёк в случайном месте вольера. Вид и раскраска — look (отменённый зверёк), иначе
 * вид — onlySpecies или равновероятно из разрешённых (allowedSpecies), раскраска — rollColoring.
 */
function newAnimal(state: ZooState, now: number, rng: Rng, onlySpecies: SpeciesId | null, look: AnimalLook | null): Animal {
  const config = look ? null : (onlySpecies && findSpecies(onlySpecies)) || pickFrom(allowedSpecies(state.animals), rng);
  const id = newId('a', now, rng, new Set(state.animals.map((a) => a.id)));
  return {
    id,
    species: look ? look.species : config!.id,
    coloring: look ? look.coloring : rollColoring(config!, state.animals, rng).id,
    createdAt: now,
    sick: false,
    sickSince: null,
    x: rng(),
    y: rng(),
    blocky: false,
    releasedAt: now,
    housedAt: null,
  };
}

/** Доля 0..1: всё, что за краем, прижимается к краю. */
function unit(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Уникальный id: префикс, время и случайный хвост. */
function newId(prefix: string, now: number, rng: Rng, taken: ReadonlySet<string>): string {
  for (;;) {
    const id = `${prefix}-${now.toString(36)}-${Math.floor(rng() * 36 ** 6).toString(36)}`;
    if (!taken.has(id)) return id;
  }
}
