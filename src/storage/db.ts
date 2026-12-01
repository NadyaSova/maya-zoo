// База IndexedDB на планшете. Данные никуда не уходят с устройства.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export const DB_NAME = 'maya-zoo';

/**
 * Версия схемы базы (какие есть хранилища). Повышается, только когда меняются хранилища.
 * Формат самого состояния версионируется отдельно — STATE_VERSION в model/state.ts.
 */
export const SCHEMA_VERSION = 1;

export interface ZooSchema extends DBSchema {
  /** Одиночные записи. Главная — 'state' (ZooState). */
  kv: { key: string; value: unknown };
}

export type ZooDb = IDBPDatabase<ZooSchema>;

export function openZooDb(name = DB_NAME): Promise<ZooDb> {
  return openDB<ZooSchema>(name, SCHEMA_VERSION, {
    upgrade(db, oldVersion) {
      // Каждая версия — отдельный блок. Старые блоки не менять: по ним обновляются базы,
      // созданные прежними версиями приложения.
      if (oldVersion < 1) {
        db.createObjectStore('kv');
      }
    },
    // Открылась новая версия приложения в другой вкладке — закрываем старое соединение, чтобы не мешать обновлению.
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
    },
  });
}
