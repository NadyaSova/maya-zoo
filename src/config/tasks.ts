// Задания Майи. SPEC.md, раздел «Задания». Новое задание — одна запись в TASK_LIST.

export interface TaskConfig {
  id: string;
  /** Подпись на кнопке. */
  title: string;
  /** Иконка кнопки (пока эмодзи). */
  icon: string;
  /** Ежедневное: выполняется раз в день, пропуск делает зверька больным. */
  daily: boolean;
  /** Длительность таймера в секундах; null — награда сразу после нажатия. */
  timerSec: number | null;
}

const TASK_LIST = [
  { id: 'shower', title: 'Принять душ', icon: '🚿', daily: true, timerSec: 5 * 60 },
  { id: 'dishes', title: 'Убрать посуду', icon: '🍽️', daily: true, timerSec: 2 * 60 },
  { id: 'homework', title: 'Сделать домашку', icon: '📚', daily: false, timerSec: null },
] as const satisfies readonly TaskConfig[];

export type TaskId = (typeof TASK_LIST)[number]['id'];

export const TASKS: readonly (TaskConfig & { id: TaskId })[] = TASK_LIST;

export function findTask(id: string): (TaskConfig & { id: TaskId }) | undefined {
  return TASKS.find((t) => t.id === id);
}

export function isTaskId(x: unknown): x is TaskId {
  return typeof x === 'string' && findTask(x) !== undefined;
}
