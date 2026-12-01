import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import './styles.css';

// Service worker: офлайн-работа и установка на планшет.
// Новая версия подхватывается автоматически при следующем открытии.
registerSW({ immediate: true });

// Без системного меню по долгому нажатию.
document.addEventListener('contextmenu', (e) => e.preventDefault());

render(<App />, document.getElementById('app')!);
