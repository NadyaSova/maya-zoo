// Связь хранилища с браузером: защита от очистки и скачивание файла.

import type { ZooState } from '../model/types';
import { backupFileName, exportState } from './backup';

export type Persistence = 'persisted' | 'not-persisted' | 'unsupported';

/**
 * Просит браузер не удалять данные при нехватке места.
 * Вызывается при каждом запуске, пока браузер не согласится: Chrome на Android обычно разрешает это
 * только установленному приложению, а при самом первом открытии оно ещё не установлено.
 */
export async function requestPersistence(): Promise<Persistence> {
  if (!navigator.storage?.persist) return 'unsupported';
  if (await navigator.storage.persisted()) return 'persisted';
  return (await navigator.storage.persist()) ? 'persisted' : 'not-persisted';
}

/** Скачивает текст как файл (на Android файл попадает в «Загрузки»). */
export function downloadText(text: string, fileName: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Скачивает копию зоопарка: maya-zoo-YYYY-MM-DD.json (в отладке — maya-zoo-debug-YYYY-MM-DD.json). */
export function downloadBackup(state: ZooState, now: number, debug = false): void {
  downloadText(exportState(state, now), backupFileName(now, debug));
}
