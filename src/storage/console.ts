// window.mayaZoo — доступ к хранилищу из консоли браузера, для отладки.
// Работает прямо с базой. Приложение, уже открытое на экране, изменения увидит после перезагрузки страницы.

import { createInitialState } from '../model/state';
import type { ZooState } from '../model/types';
import { BackupError, exportState, validateImport, type ImportCheck, type ImportSummary } from './backup';
import { downloadBackup } from './browser';
import type { ZooDb } from './db';
import { migrate } from './migrate';
import { loadState, saveState } from './repo';

export interface MayaZooConsole {
  /** Текущее состояние из базы. */
  load(): Promise<ZooState>;
  /** Проверяет состояние и записывает его в базу. */
  save(state: ZooState): Promise<void>;
  /** Копия текущего состояния — JSON-строка. */
  exportState(): Promise<string>;
  /** Скачивает копию файлом. */
  download(): Promise<void>;
  /** Проверяет JSON копии, ничего не меняя. */
  validateImport(json: string): ImportCheck;
  /** Заменяет данные копией; возвращает сводку. Битая копия — исключение, данные не меняются. */
  importState(json: string): Promise<ImportSummary>;
  /** Стирает всё: пустой зоопарк с сегодняшнего дня. */
  reset(): Promise<ZooState>;
}

declare global {
  interface Window {
    mayaZoo?: MayaZooConsole;
  }
}

export function installConsoleApi(db: ZooDb): void {
  window.mayaZoo = {
    load: () => loadState(db, Date.now()),
    save: (state) => saveState(db, migrate(state)),
    exportState: async () => exportState(await loadState(db, Date.now()), Date.now()),
    download: async () => downloadBackup(await loadState(db, Date.now()), Date.now()),
    validateImport,
    importState: async (json) => {
      const check = validateImport(json);
      if (!check.ok) throw new BackupError(check.error);
      await saveState(db, check.state);
      return check.summary;
    },
    reset: async () => {
      const state = createInitialState(Date.now());
      await saveState(db, state);
      return state;
    },
  };
}
