// Таймеры заданий и проверка при запуске. SPEC.md, разделы «Задания», «Сутки», «Пропуски и болезнь».
// Хранится только момент старта (state.activeTimer); сколько осталось, считается от часов,
// поэтому таймер переживает погасший экран, свёрнутую вкладку и перезагрузку.
// Чистые функции: время (now) и случайность (rng) приходят параметрами, входное состояние не меняется.

import { findTask, type TaskId } from '../config/tasks';
import type { Prize, Reward, ZooState } from '../model/types';
import type { Rng } from './rng';
import { canComplete, completeTask, processMissedDays, RuleError, timerEndsAt } from './rules';

/** Что показывает кнопка задания. */
export type TaskStatus = 'available' | 'done' | 'running' | 'busy';

/**
 * running — идёт таймер этого задания; busy — идёт таймер другого задания;
 * done — ежедневное задание сегодня уже выполнено; иначе available.
 */
export function taskStatus(state: ZooState, taskId: TaskId, now: number): TaskStatus {
  if (state.activeTimer?.taskId === taskId) return 'running';
  if (!canComplete(state, taskId, now)) return 'done';
  if (state.activeTimer) return 'busy';
  return 'available';
}

/** Запуск таймера задания. Награды пока нет: она будет, когда таймер закончится. */
export function startTimer(state: ZooState, taskId: TaskId, now: number): ZooState {
  const task = findTask(taskId);
  if (!task) throw new RuleError('unknown-task', `Неизвестное задание: ${taskId}`);
  if (task.timerSec === null) throw new Error(`У задания ${taskId} нет таймера`);
  if (state.activeTimer) throw new Error(`Уже идёт таймер задания ${state.activeTimer.taskId}`);
  if (!canComplete(state, taskId, now)) throw new RuleError('already-done', `Задание ${taskId} сегодня уже выполнено`);
  return { ...state, activeTimer: { taskId, startedAt: now, durationSec: task.timerSec } };
}

/** Отмена таймера: без награды. */
export function cancelTimer(state: ZooState): ZooState {
  return state.activeTimer ? { ...state, activeTimer: null } : state;
}

/** Сколько осталось, мс: от 0 до длительности таймера. */
export function remainingMs(state: ZooState, now: number): number {
  const t = state.activeTimer;
  if (!t) return 0;
  return Math.min(t.durationSec * 1000, Math.max(0, timerEndsAt(t) - now));
}

/** Минуты:секунды для экрана таймера. Секунды округляются вверх: в начале 5:00, в последнюю секунду 0:01. */
export function clockText(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Итог проверки таймера: награда и приз (completeTask), если таймер закончился и засчитан. */
export interface Settled {
  state: ZooState;
  reward: Reward | null;
  prize: Prize | null;
}

/**
 * Закончившийся таймер засчитывается в момент окончания, а не в момент, когда приложение это заметило:
 * душ, законченный вчера в 23:59, — вчерашний. Таймер ещё идёт или его нет — ничего не меняется.
 * Если задание в день окончания уже выполнено (например, из копии с другого устройства), таймер
 * просто снимается без награды.
 */
export function settleTimer(state: ZooState, now: number, rng: Rng): Settled {
  const t = state.activeTimer;
  if (!t) return { state, reward: null, prize: null };
  const end = timerEndsAt(t);
  if (end > now) return { state, reward: null, prize: null };
  try {
    return completeTask(state, t.taskId, end, rng);
  } catch (e) {
    if (e instanceof RuleError && (e.code === 'already-done' || e.code === 'unknown-task')) {
      return { state: { ...state, activeTimer: null }, reward: null, prize: null };
    }
    throw e;
  }
}

/**
 * Проверка при запуске, при возвращении в приложение и раз в минуту.
 * Порядок важен: сначала засчитать закончившийся таймер (в день его окончания), потом пропуски.
 */
export function catchUp(state: ZooState, now: number, rng: Rng): Settled {
  const settled = settleTimer(state, now, rng);
  return { ...settled, state: processMissedDays(settled.state, now, rng) };
}
