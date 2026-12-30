// Состояние приложения. SPEC.md, раздел «Модель данных». Хранится целиком одной записью в IndexedDB.

import type { BedLook } from '../config/prizes';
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
  /** Кубический: превращён волшебным кубом (SPEC.md, «Волшебный куб»), рисуется квадратиками. */
  blocky: boolean;
  /**
   * Когда вышел на поляну; null — сидит в домике (SPEC.md, «Поляна и домики», src/logic/meadow.ts).
   * Заполнено ровно одно из двух: releasedAt или housedAt. Больной всегда на поляне.
   */
  releasedAt: number | null;
  /** Когда зашёл в домик; null — на поляне. */
  housedAt: number | null;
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

/** Режим прогулки (SPEC.md, «Режим прогулки»): зверька можно отвести на новое место. */
export interface WalkMode {
  /** Когда режим кончается. */
  until: number;
  /** Выполнение, за которое он включился (null — включён в отладке): отмена этой награды выключает режим. */
  completionId: string | null;
  /** Режим включился разовым подарком (walkBonus): если награду отменят, подарок вернётся. */
  bonus: boolean;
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
  /** Режим прогулки: последний включённый (может быть уже закончен) или null. */
  walkMode: WalkMode | null;
  /**
   * Разовый подарок: следующий новый зверёк включит режим прогулки, сколько бы зверьков ни было.
   * Есть у зоопарков, заведённых до появления режима (переход на формат 3).
   */
  walkBonus: boolean;
  /**
   * Каким будет следующий новый зверёк: вид и раскраска отменённого (↩️) зверька, или null.
   * Так отменой нельзя перебирать зверьков, пока не выпадет нужный.
   */
  nextAnimal: AnimalLook | null;
  /** Призы за каждые 25 зверьков (SPEC.md, «Призы за каждые 25 зверьков»), по порядку выдачи. */
  prizes: Prize[];
  /** Задания, которые взрослый сделал необязательными на день (SPEC.md, «Задания по дням»). */
  optionalTasks: OptionalTask[];
}

/** Задание, необязательное в этот день, прошедший или будущий: не сделано — не пропуск. */
export interface OptionalTask {
  day: DayKey;
  taskId: TaskId;
}

/** Приз: лежанка или волшебный куб. */
export type Prize = BedPrize | CubePrize;

export interface BedPrize extends PrizeBase {
  kind: 'bed';
  /** Вид лежанки: королевская или клубничная. */
  look: BedLook;
}

export interface CubePrize extends PrizeBase {
  kind: 'cube';
  /** У куба один вид. */
  look: null;
}

interface PrizeBase {
  id: string;
  /** Выполнение, за которое выдан (null — получен в отладке): отмена этой награды убирает приз. */
  completionId: string | null;
  createdAt: number;
  /**
   * Место в вольере: доли 0..1 поля приза (src/ui/layout.ts, bedField и cubeField); null — ещё не поставлен,
   * ждёт посреди вольера. x и y либо оба числа, либо оба null.
   */
  x: number | null;
  y: number | null;
}

/** Вид и раскраска зверька. */
export interface AnimalLook {
  species: SpeciesId;
  coloring: string;
}
