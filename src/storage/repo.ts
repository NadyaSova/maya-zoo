// Чтение и запись состояния. Всё состояние — одна запись 'state' в хранилище kv.

import { createInitialState, STATE_VERSION } from '../model/state';
import type { ZooState } from '../model/types';
import type { ZooDb } from './db';
import { migrate, StateError } from './migrate';

export const STATE_KEY = 'state';

/**
 * Загружает состояние; при первом запуске создаёт пустой зоопарк и сохраняет его.
 * Старый формат приводится к текущему и записывается обратно.
 * Испорченная запись не теряется: она переносится под ключ 'state-broken-<время>', и зоопарк начинается заново.
 * Запись из более новой версии приложения не трогается: выбрасывается StateError с reason 'newer'.
 */
export async function loadState(db: ZooDb, now: number): Promise<ZooState> {
  const raw = await db.get('kv', STATE_KEY);
  if (raw === undefined) {
    const state = createInitialState(now);
    await saveState(db, state);
    return state;
  }
  try {
    const state = migrate(raw, now);
    if ((raw as { version?: unknown }).version !== STATE_VERSION) await saveState(db, state);
    return state;
  } catch (e) {
    if (!(e instanceof StateError) || e.reason !== 'broken') throw e;
    console.error('Сохранённое состояние не читается, зоопарк начинается заново. Старая запись сохранена.', e.detail);
    const state = createInitialState(now);
    const tx = db.transaction('kv', 'readwrite');
    await Promise.all([tx.store.put(raw, `${STATE_KEY}-broken-${now}`), tx.store.put(state, STATE_KEY), tx.done]);
    return state;
  }
}

export async function saveState(db: ZooDb, state: ZooState): Promise<void> {
  await db.put('kv', state, STATE_KEY);
}
