// Начальное состояние: пустой вольер.

import { dayKey } from '../logic/days';
import type { ZooState } from './types';

/**
 * Номер формата состояния. Повышается, когда меняется ZooState;
 * переход со старого номера описывается в storage/migrate.ts.
 */
export const STATE_VERSION = 9;

export function createInitialState(now: number): ZooState {
  const today = dayKey(now);
  return {
    version: STATE_VERSION,
    firstDay: today,
    // День первого запуска считается уже обработанным: за него не штрафуют.
    lastProcessedDay: today,
    animals: [],
    medicines: 0,
    completions: [],
    sicknessEvents: [],
    healEvents: [],
    undoEvents: [],
    activeTimer: null,
    walkMode: null,
    walkBonus: false,
    nextAnimal: null,
    prizes: [],
    optionalTasks: [],
  };
}
