import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { requestPersistence } from './storage/browser';
import { installConsoleApi } from './storage/console';
import { openZooDb } from './storage/db';
import { loadState } from './storage/repo';
import './styles.css';

// Service worker: офлайн-работа и установка на планшет.
// Новая версия подхватывается автоматически при следующем открытии.
registerSW({ immediate: true });

// Без системного меню по долгому нажатию.
document.addEventListener('contextmenu', (e) => e.preventDefault());

render(<App />, document.getElementById('app')!);

// Хранилище: при первом запуске создаётся пустой зоопарк. Экраны подключатся к нему на шаге 4,
// пока к нему есть доступ только из консоли — window.mayaZoo.
void startStorage();

async function startStorage() {
  try {
    const db = await openZooDb();
    await loadState(db, Date.now());
    installConsoleApi(db);
    void requestPersistence();
  } catch (e) {
    console.error('Хранилище не открылось', e);
  }
}
