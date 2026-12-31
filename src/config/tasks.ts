// Задания Майи. SPEC.md, раздел «Задания». Новое задание — одна запись в TASK_LIST.

import type { SpeciesId } from './species';

export interface TaskConfig {
  id: string;
  /** Полное название (для экранного диктора и статистики). */
  title: string;
  /** Короткая подпись на кнопке. */
  label: string;
  /** Иконка кнопки — эмодзи. У посуды вместо него рисунок, его выбирает src/ui/TaskIcon.tsx. */
  icon: string;
  /** Ежедневное: выполняется раз в день, пропуск делает зверька больным. */
  daily: boolean;
  /** Длительность таймера в секундах; null — таймера нет. Действует, только пока включены таймеры (TIMERS_ENABLED). */
  timerSec: number | null;
  /**
   * Выходные дни ежедневного задания: 0 — воскресенье, 1 — понедельник, …, 6 — суббота.
   * В выходной задание можно не делать: пропуском оно не считается и серию не прерывает.
   * Сделать его всё равно можно, награда обычная.
   */
  daysOff: readonly number[];
  /**
   * С какого дня (YYYY-MM-DD) ежедневное задание обязательно; null — с первого дня зоопарка.
   * Нужно заданию, добавленному позже: старые дни без него — не пропуски и не рвут серию.
   */
  startDay: string | null;
  /**
   * Новый зверёк за это задание — всегда этого вида, без выравнивания видов. null — любого вида.
   * На лекарство не влияет: если больных больше, чем лекарств, награда за любое задание — лекарство.
   */
  rewardSpecies: SpeciesId | null;
}

/** Дни недели для daysOff. */
export const FRIDAY = 5;
export const SATURDAY = 6;

/**
 * Включены ли таймеры заданий. false — временно выключены: любое задание даёт награду сразу после нажатия,
 * и её можно отменить. Чтобы вернуть таймеры, поставить true: длительности (timerSec) сохранены.
 */
export const TIMERS_ENABLED: boolean = false;

const TASK_LIST = [
  { id: 'shower', title: 'Принять душ', label: 'Душ', icon: '🚿', daily: true, timerSec: 5 * 60, daysOff: [FRIDAY], startDay: null, rewardSpecies: null },
  { id: 'dishes', title: 'Убрать посуду', label: 'Посуда', icon: '🍽️', daily: true, timerSec: 1 * 60, daysOff: [SATURDAY], startDay: null, rewardSpecies: null },
  { id: 'hamster', title: 'Покормить хомяка', label: 'Хомяк', icon: '🐹', daily: true, timerSec: 1 * 60, daysOff: [], startDay: '2026-12-08', rewardSpecies: 'hamster' },
  { id: 'homework', title: 'Сделать домашку', label: 'Домашка', icon: '📚', daily: false, timerSec: null, daysOff: [], startDay: null, rewardSpecies: null },
] as const satisfies readonly TaskConfig[];

export type TaskId = (typeof TASK_LIST)[number]['id'];

export const TASKS: readonly (TaskConfig & { id: TaskId })[] = TASK_LIST;

export function findTask(id: string): (TaskConfig & { id: TaskId }) | undefined {
  return TASKS.find((t) => t.id === id);
}

/** Нужен ли заданию таймер. timersOn — включены ли таймеры вообще. */
export function usesTimer(task: TaskConfig, timersOn: boolean = TIMERS_ENABLED): boolean {
  return timersOn && task.timerSec !== null;
}

export function isTaskId(x: unknown): x is TaskId {
  return typeof x === 'string' && findTask(x) !== undefined;
}
