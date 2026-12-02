import { render } from 'preact';
import { App } from './app';
import { setupServiceWorker } from './pwa';
import { requestPersistence } from './storage/browser';
import { ConfirmHost } from './ui/confirm';
import './styles.css';

// Service worker: офлайн-работа и установка на планшет.
// Новая версия включается при следующем открытии, перезагрузка — только пока приложение свёрнуто (src/pwa.ts).
setupServiceWorker();

// Без системного меню по долгому нажатию.
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Хранилище открывает и загружает App; window.mayaZoo появляется, когда зоопарк загружен.
render(
  <>
    <App />
    <ConfirmHost />
  </>,
  document.getElementById('app')!,
);

// Просьба не удалять данные — при каждом запуске, пока браузер не согласится.
void requestPersistence().catch((e: unknown) => console.warn('navigator.storage.persist не сработал', e));
