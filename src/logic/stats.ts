// Статистика для экрана настроек. SPEC.md, раздел «Статистика».
// Чистые функции: время приходит параметром, состояние не меняется.

import { RARITY_WEIGHT, SPECIES, findColoring, isRare, type ColoringConfig, type SpeciesId } from '../config/species';
import { TASKS, type TaskId } from '../config/tasks';
import type { DayKey, ZooState } from '../model/types';
import { dayKey, nextDay } from './days';
import { isOptional, isRequired, isScheduled } from './rules';

/**
 * Отметка задания за день: сделано / пропущено / необязательное (взрослый разрешил не делать, и не сделано) /
 * выходной задания (не сделано, и не надо) / ни то ни другое (день не кончился, домашки не было).
 */
export type TaskMark = 'done' | 'missed' | 'optional' | 'off' | 'none';

/**
 * Отметки всех заданий за день. Сделано — есть выполнение в этот день.
 * Пропущено — есть запись о пропуске (sicknessEvents): её делает processMissedDays,
 * когда день кончился, поэтому сегодняшний день и день первого запуска пропусков не имеют.
 */
export function dayStatus(state: ZooState, day: DayKey): Record<TaskId, TaskMark> {
  const marks = {} as Record<TaskId, TaskMark>;
  for (const task of TASKS) {
    if (state.completions.some((c) => c.day === day && c.taskId === task.id)) marks[task.id] = 'done';
    else if (state.sicknessEvents.some((e) => e.day === day && e.taskId === task.id)) marks[task.id] = 'missed';
    else if (isOptional(state, task.id, day)) marks[task.id] = 'optional';
    else if (task.daily && !isScheduled(task, day)) marks[task.id] = 'off';
    else marks[task.id] = 'none';
  }
  return marks;
}

export interface Counters {
  /** Зверьков всего. */
  animals: number;
  /** Больных сейчас. */
  sick: number;
  /** Вылечено за всё время. */
  healed: number;
  /** Серия: сколько дней подряд выполнены все обязательные задания. Сегодня входит, если всё уже сделано. */
  streak: number;
  /** Самая длинная серия за всё время. */
  bestStreak: number;
  /** Сколько раз выполнено каждое задание. */
  byTask: Record<TaskId, number>;
}

export function counters(state: ZooState, now: number): Counters {
  const byTask = Object.fromEntries(TASKS.map((t) => [t.id, 0])) as Record<TaskId, number>;
  for (const c of state.completions) byTask[c.taskId] += 1;

  // Хороший день — выполнены все обязательные в этот день задания (выходной задания и необязательное не нужны).
  // Серия — хорошие дни подряд.
  const done = new Set(state.completions.map((c) => `${c.day}|${c.taskId}`));
  const good = (day: DayKey) => TASKS.every((t) => !isRequired(state, t, day) || done.has(`${day}|${t.id}`));

  const today = dayKey(now);
  let run = 0;
  let best = 0;
  let current = 0;
  for (let day = state.firstDay; day <= today; day = nextDay(day)) {
    if (good(day)) {
      run += 1;
      best = Math.max(best, run);
      current = run;
    } else if (day === today) {
      // Сегодня ещё не всё сделано — серия не прервана, она тянется со вчера.
      current = run;
    } else {
      run = 0;
      current = 0;
    }
  }

  return {
    animals: state.animals.length,
    sick: state.animals.filter((a) => a.sick).length,
    healed: state.healEvents.length,
    streak: current,
    bestStreak: best,
    byTask,
  };
}

/** Сколько в зоопарке зверьков одного вида и сколько из них каждой раскраски. */
export interface SpeciesCount {
  species: SpeciesId;
  title: string;
  total: number;
  colorings: { coloring: ColoringConfig; count: number }[];
}

/**
 * Зверьки по видам и раскраскам. Виды — в порядке каталога (config/species.ts), раскраски вида — сначала обычные,
 * потом редкие, потом очень редкие, внутри — в порядке каталога. Есть все раскраски, и те, которых в зоопарке нет (count 0). Больные и кубические считаются вместе с остальными.
 */
export function animalsByColoring(state: ZooState): SpeciesCount[] {
  return SPECIES.map((s) => {
    const own = state.animals.filter((a) => a.species === s.id);
    return {
      species: s.id,
      title: s.title,
      total: own.length,
      colorings: [...s.colorings]
        .sort((a, b) => RARITY_WEIGHT[b.rarity] - RARITY_WEIGHT[a.rarity])
        .map((c) => ({ coloring: c, count: own.filter((a) => a.coloring === c.id).length })),
    };
  });
}

/** Сколько в зоопарке зверьков редких и очень редких раскрасок. */
export function rareAnimals(state: ZooState): number {
  return state.animals.filter((a) => isRare(findColoring(a.species, a.coloring)?.rarity)).length;
}

/** Месяц календаря: год и номер месяца 1..12. */
export interface Month {
  year: number;
  month: number;
}

/** Месяц, в котором лежит день. */
export function monthOf(day: DayKey): Month {
  return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) };
}

/** Месяц через delta месяцев (отрицательное — назад). */
export function shiftMonth(m: Month, delta: number): Month {
  const index = m.year * 12 + (m.month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Сравнение месяцев: отрицательное — a раньше b. */
export function compareMonths(a: Month, b: Month): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/**
 * Сетка месяца по неделям, неделя начинается с воскресенья (Израиль).
 * Клетки до первого числа и после последнего — null.
 */
export function monthGrid(m: Month): (DayKey | null)[][] {
  const first = new Date(Date.UTC(m.year, m.month - 1, 1));
  const days = new Date(Date.UTC(m.year, m.month, 0)).getUTCDate();
  const cells: (DayKey | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  const pad = (n: number) => String(n).padStart(2, '0');
  for (let d = 1; d <= days; d++) cells.push(`${m.year}-${pad(m.month)}-${pad(d)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (DayKey | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
