// window.mayaZoo — доступ к зоопарку из консоли браузера, для отладки.
// Работает через открытое приложение: изменения сразу сохраняются и видны на экране.

import * as clock from '../logic/clock';
import { addTestAnimals, makeSick } from '../logic/debug';
import { createInitialState } from '../model/state';
import type { ZooState } from '../model/types';
import { BackupError, exportState, validateImport, type ImportCheck, type ImportSummary } from './backup';
import { downloadBackup } from './browser';
import { migrate } from './migrate';

/** Открытое приложение: его текущее состояние и запись нового (сохраняет и перерисовывает экран). */
export interface LiveZoo {
  get(): ZooState;
  set(state: ZooState): Promise<void>;
}

export interface MayaZooConsole {
  /** Текущее состояние. */
  load(): ZooState;
  /** Проверяет состояние и записывает его. */
  save(state: ZooState): Promise<void>;
  /** Копия текущего состояния — JSON-строка. */
  exportState(): string;
  /** Скачивает копию файлом. */
  download(): void;
  /** Проверяет JSON копии, ничего не меняя. */
  validateImport(json: string): ImportCheck;
  /** Заменяет данные копией; возвращает сводку. Битая копия — исключение, данные не меняются. */
  importState(json: string): Promise<ImportSummary>;
  /** Стирает всё: пустой зоопарк с сегодняшнего дня. */
  reset(): Promise<ZooState>;
  /** Добавляет n здоровых тестовых зверьков; возвращает, сколько зверьков стало. */
  addTestAnimals(n?: number): Promise<number>;
  /** Делает больными n случайных здоровых зверьков; возвращает, сколько больных стало. */
  makeSick(n?: number): Promise<number>;
}

declare global {
  interface Window {
    mayaZoo?: MayaZooConsole;
  }
}

export function installConsoleApi(zoo: LiveZoo): void {
  window.mayaZoo = {
    load: () => zoo.get(),
    save: (state) => zoo.set(migrate(state)),
    exportState: () => exportState(zoo.get(), clock.now()),
    download: () => downloadBackup(zoo.get(), clock.now()),
    validateImport,
    importState: async (json) => {
      const check = validateImport(json);
      if (!check.ok) throw new BackupError(check.error);
      await zoo.set(check.state);
      return check.summary;
    },
    reset: async () => {
      const state = createInitialState(clock.now());
      await zoo.set(state);
      return state;
    },
    addTestAnimals: async (n = 5) => {
      await zoo.set(addTestAnimals(zoo.get(), n, clock.now(), Math.random));
      return zoo.get().animals.length;
    },
    makeSick: async (n = 1) => {
      await zoo.set(makeSick(zoo.get(), n, clock.now(), Math.random));
      return zoo.get().animals.filter((a) => a.sick).length;
    },
  };
}
