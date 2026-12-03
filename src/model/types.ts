// Состояние приложения. SPEC.md, раздел «Модель данных». Хранится целиком одной записью в IndexedDB.

import type { SpeciesId } from '../config/species';
import type { TaskId } from '../config/tasks';

/** День приложения в виде YYYY-MM-DD (сутки начинаются в 04:00, см. logic/days.ts). */
export type DayKey = string;

export interface Animal {
  id: string;
  species: SpeciesId;
  /** id раскраски из каталога вида (config/species.ts). */
  coloring: string;
  createdAt: number;
  sick: boolean;
  /** День пропуска, из-за которого зверёк заболел; null — здоров. */
  sickSince: DayKey | null;
  /** Место в вольере: доли 0..1 от ширины и высоты. */
  x: number;
  y: number;
}

export type Reward = { kind: 'animal'; animalId: string } | { kind: 'medicine' };

export interface Completion {
  id: string;
  taskId: TaskId;
  /** День, в который засчитано (для таймера — день его окончания). */
  day: DayKey;
  completedAt: number;
  reward: Reward;
}

export interface SicknessEvent {
  /** День, когда задание было пропущено. */
  day: DayKey;
  taskId: TaskId;
  /** Кто заболел; null — здоровых зверьков не было. */
  animalId: string | null;
}

export interface HealEvent {
  animalId: string;
  healedAt: number;
}

/** Отменённая награда за задание без таймера (SPEC.md, «Задания»). */
export interface UndoEvent {
  /** Выполнение, которое отменили; из completions оно удалено. */
  completion: Completion;
  undoneAt: number;
  /**
   * Сколько выполнений осталось после отмены. Отменить можно снова, только когда их стало больше:
   * одна отмена на одну новую награду.
   */
  completionsLeft: number;
}

export interface ActiveTimer {
  taskId: TaskId;
  startedAt: number;
  durationSec: number;
}

export interface ZooState {
  /** Номер формата состояния, для миграций (model/state.ts, STATE_VERSION). */
  version: number;
  /** День первого запуска: он не штрафуется. */
  firstDay: DayKey;
  /** Последний день, пропуски которого уже обработаны. */
  lastProcessedDay: DayKey;
  animals: Animal[];
  /** Лекарства в аптечке. */
  medicines: number;
  completions: Completion[];
  sicknessEvents: SicknessEvent[];
  healEvents: HealEvent[];
  undoEvents: UndoEvent[];
  activeTimer: ActiveTimer | null;
}
