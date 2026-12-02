// Задания Майи. SPEC.md, раздел «Задания». Новое задание — одна запись в TASK_LIST.

export interface TaskConfig {
  id: string;
  /** Полное название (для экранного диктора и статистики). */
  title: string;
  /** Короткая подпись на кнопке. */
  label: string;
  /** Иконка кнопки (пока эмодзи). */
  icon: string;
  /** Ежедневное: выполняется раз в день, пропуск делает зверька больным. */
  daily: boolean;
  /** Длительность таймера в секундах; null — награда сразу после нажатия. */
  timerSec: number | null;
  /**
   * Выходные дни ежедневного задания: 0 — воскресенье, 1 — понедельник, …, 6 — суббота.
   * В выходной задание можно не делать: пропуском оно не считается и серию не прерывает.
   * Сделать его всё равно можно, награда обычная.
   */
  daysOff: readonly number[];
}

/** Дни недели для daysOff. */
export const FRIDAY = 5;
export const SATURDAY = 6;

const TASK_LIST = [
  { id: 'shower', title: 'Принять душ', label: 'Душ', icon: '🚿', daily: true, timerSec: 5 * 60, daysOff: [FRIDAY] },
  { id: 'dishes', title: 'Убрать посуду', label: 'Посуда', icon: '🍽️', daily: true, timerSec: 1 * 60, daysOff: [SATURDAY] },
  { id: 'homework', title: 'Сделать домашку', label: 'Домашка', icon: '📚', daily: false, timerSec: null, daysOff: [] },
] as const satisfies readonly TaskConfig[];

export type TaskId = (typeof TASK_LIST)[number]['id'];

export const TASKS: readonly (TaskConfig & { id: TaskId })[] = TASK_LIST;

export function findTask(id: string): (TaskConfig & { id: TaskId }) | undefined {
  return TASKS.find((t) => t.id === id);
}

export function isTaskId(x: unknown): x is TaskId {
  return typeof x === 'string' && findTask(x) !== undefined;
}
