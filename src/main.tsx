import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { requestPersistence } from './storage/browser';
import { ConfirmHost } from './ui/confirm';
import './styles.css';

// Service worker: офлайн-работа и установка на планшет.
// Новая версия подхватывается автоматически при следующем открытии.
registerSW({ immediate: true });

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
