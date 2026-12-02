// Service worker: офлайн-работа, установка на планшет и обновление до новой версии.
//
// Новая версия с GitHub Pages скачивается в фоне. Стандартное поведение vite-plugin-pwa — сразу перезагрузить
// страницу, как только новый service worker включился. Это могло случиться посреди таймера, сцены с Майей
// или окна «Заменить зоопарк?». Поэтому страница перезагружается только в тихий момент:
//   - приложение свёрнуто (экран погас, Майя ушла на другой экран) — перезагрузку никто не видит;
//   - сцен в очереди нет — иначе сцена награды за таймер, закончившийся в фоне, пропала бы;
//   - сохранение в базу закончилось.
// Если момент не тихий — ждём следующего сворачивания. Таймер перезагрузку переживает: он считается от startedAt.
// Итог: новая версия видна со следующего открытия после того, как она скачалась.
//
// Проверка обновления — при запуске (браузер делает её сам) и при каждом возвращении в приложение:
// установленное приложение на Android может неделями жить свёрнутым, без новых запусков.

import { registerSW } from 'virtual:pwa-register';

/** Что приложение говорит о себе: можно ли сейчас перезагрузиться и чего дождаться перед этим. */
export interface UpdateGuard {
  /** Нет сцен в очереди и других дел, которые перезагрузка оборвала бы. */
  quiet(): boolean;
  /** Промис последнего сохранения в базу. */
  saved(): Promise<unknown>;
}

let guard: UpdateGuard = { quiet: () => true, saved: () => Promise.resolve() };
let updateReady = false;

/** Приложение сообщает, как узнать, тихий ли сейчас момент. Без этого перезагрузка ждёт только сворачивания. */
export function setUpdateGuard(g: UpdateGuard): void {
  guard = g;
}

/** Перезагрузиться на новую версию, если она скачана и момент тихий. */
export function shouldReload(s: { updateReady: boolean; hidden: boolean; quiet: boolean }): boolean {
  return s.updateReady && s.hidden && s.quiet;
}

async function reloadIfQuiet(): Promise<void> {
  const now = () => shouldReload({ updateReady, hidden: document.visibilityState === 'hidden', quiet: guard.quiet() });
  if (!now()) return;
  await guard.saved().catch(() => undefined);
  if (now()) window.location.reload();
}

export function setupServiceWorker(): void {
  registerSW({
    immediate: true,
    onNeedReload() {
      updateReady = true;
      void reloadIfQuiet();
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      document.addEventListener('visibilitychange', () => {
        // Без интернета update() падает — это нормально, проверим в следующий раз.
        if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
      });
    },
  });
  document.addEventListener('visibilitychange', () => void reloadIfQuiet());
}
