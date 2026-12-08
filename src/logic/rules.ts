// Правила зоопарка: пропуски и болезнь, награда и её отмена, лечение. SPEC.md, разделы «Задания»,
// «Пропуски и болезнь» и «Награда и лечение». Чистые функции: время (now) и случайность (rng) приходят параметрами,
// входное состояние не меняется — возвращается новое.

import { findSpecies, RARITY_WEIGHT, SPECIES, type ColoringConfig, type SpeciesConfig, type SpeciesId } from '../config/species';
import { findTask, TASKS, type TaskConfig, type TaskId } from '../config/tasks';
import type { ActiveTimer, Animal, Completion, DayKey, Reward, SicknessEvent, ZooState } from '../model/types';
import { dayKey, nextDay, prevDay, weekday } from './days';
import { pickFrom, pickWeighted, type Rng } from './rng';

/** Действие нарушает правила. code — для интерфейса, message — для консоли. */
export class RuleError extends Error {
  constructor(
    readonly code: 'unknown-task' | 'already-done' | 'no-animal' | 'not-sick' | 'no-medicine' | 'cannot-undo',
    message: string,
  ) {
    super(message);
  }
}

/** Обязательно ли задание в этот день: ежедневное, задание уже было (startDay) и день не выходной для него. */
export function isRequired(task: TaskConfig, day: DayKey): boolean {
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
 * (TaskConfig.daysOff) пропуском не считается.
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
      if (!isRequired(task, day) || done.has(`${day}|${task.id}`)) continue;
      const healthy = animals.map((a, i) => ({ a, i })).filter(({ a }) => !a.sick);
      if (healthy.length === 0) {
        events.push({ day, taskId: task.id, animalId: null });
        continue;
      }
      const { a, i } = pickFrom(healthy, rng);
      animals[i] = { ...a, sick: true, sickSince: day };
      events.push({ day, taskId: task.id, animalId: a.id });
    }
  }

  return { ...state, lastProcessedDay: last, animals, sicknessEvents: [...state.sicknessEvents, ...events] };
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
 * Если таймер был запущен для этого задания, он снимается.
 */
export function completeTask(
  state: ZooState,
  taskId: TaskId,
  now: number,
  rng: Rng,
): { state: ZooState; reward: Reward } {
  const task = findTask(taskId);
  if (!task) throw new RuleError('unknown-task', `Неизвестное задание: ${taskId}`);
  if (!canComplete(state, taskId, now)) throw new RuleError('already-done', `Задание ${taskId} сегодня уже выполнено`);

  const s = processMissedDays(state, now, rng);
  const sick = s.animals.filter((a) => a.sick).length;

  let reward: Reward;
  let animals = s.animals;
  let medicines = s.medicines;
  if (task.rewardSpecies === null && sick > s.medicines) {
    reward = { kind: 'medicine' };
    medicines += 1;
  } else {
    const animal = newAnimal(s, now, rng, task.rewardSpecies);
    reward = { kind: 'animal', animalId: animal.id };
    animals = [...animals, animal];
  }

  const completion: Completion = {
    id: newId('c', now, rng, new Set(s.completions.map((c) => c.id))),
    taskId,
    day: dayKey(now),
    completedAt: now,
    reward,
  };

  return {
    state: {
      ...s,
      animals,
      medicines,
      completions: [...s.completions, completion],
      activeTimer: s.activeTimer?.taskId === taskId ? null : s.activeTimer,
    },
    reward,
  };
}

/**
 * Выполнение, награду за которое можно отменить, или null. Отменить можно только последнее выполнение,
 * только задания без таймера и только один раз: после отмены — снова, лишь когда придёт новая награда.
 * Зверька — пока он ни разу не болел (иначе на него ссылается история болезни); лекарство — пока
 * в аптечке есть хоть одно.
 */
export function undoableCompletion(state: ZooState): Completion | null {
  const last = state.completions[state.completions.length - 1];
  if (!last) return null;
  const lastUndo = state.undoEvents[state.undoEvents.length - 1];
  if (lastUndo && state.completions.length <= lastUndo.completionsLeft) return null;
  if (findTask(last.taskId)?.timerSec !== null) return null;
  const reward = last.reward;
  if (reward.kind === 'medicine') return state.medicines > 0 ? last : null;
  if (!state.animals.some((a) => a.id === reward.animalId)) return null;
  if (state.sicknessEvents.some((e) => e.animalId === reward.animalId)) return null;
  return last;
}

/**
 * Отмена последней награды (undoableCompletion): зверёк уходит из вольера или лекарство из аптечки,
 * выполнение удаляется из истории и записывается в undoEvents.
 */
export function undoLastReward(state: ZooState, now: number): ZooState {
  const completion = undoableCompletion(state);
  if (!completion) throw new RuleError('cannot-undo', 'Отменять нечего');
  const reward = completion.reward;
  const completions = state.completions.slice(0, -1);
  return {
    ...state,
    animals: reward.kind === 'animal' ? state.animals.filter((a) => a.id !== reward.animalId) : state.animals,
    medicines: reward.kind === 'medicine' ? state.medicines - 1 : state.medicines,
    completions,
    undoEvents: [...state.undoEvents, { completion, undoneAt: now, completionsLeft: completions.length }],
  };
}

/** Лечение: тратит одно лекарство, зверёк выздоравливает. */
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
    animals,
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
 * Новый здоровый зверёк: вид — onlySpecies или равновероятно из разрешённых (allowedSpecies),
 * раскраска — rollColoring, случайное место в вольере.
 */
function newAnimal(state: ZooState, now: number, rng: Rng, onlySpecies: SpeciesId | null): Animal {
  const species = (onlySpecies && findSpecies(onlySpecies)) || pickFrom(allowedSpecies(state.animals), rng);
  return {
    id: newId('a', now, rng, new Set(state.animals.map((a) => a.id))),
    species: species.id,
    coloring: rollColoring(species, state.animals, rng).id,
    createdAt: now,
    sick: false,
    sickSince: null,
    x: rng(),
    y: rng(),
  };
}

/** Уникальный id: префикс, время и случайный хвост. */
function newId(prefix: string, now: number, rng: Rng, taken: ReadonlySet<string>): string {
  for (;;) {
    const id = `${prefix}-${now.toString(36)}-${Math.floor(rng() * 36 ** 6).toString(36)}`;
    if (!taken.has(id)) return id;
  }
}
