import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// На GitHub Pages сайт живёт в подпапке с именем репозитория.
// Сборка в GitHub Actions передаёт её через BASE_PATH (например, "/maya-zoo/").
const base = process.env.BASE_PATH ?? '/';

/** Версия для src/version.ts: дата, время (по часам автора) и короткий номер последнего коммита. */
function appVersion(): string {
  try {
    const args = ['log', '-1', '--format=%cd · %h', '--date=format:%d.%m.%Y %H:%M'];
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
  } catch {
    return 'неизвестна'; // собрали без git
  }
}

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  // 5173 занят «Просветом». strictPort: если порт занят, сразу ошибка, а не тихий переезд на соседний.
  server: { port: 5180, strictPort: true },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      // Иконки генерируются из public/icon.svg по pwa-assets.config.ts.
      pwaAssets: { config: true },
      manifest: {
        // id не меняется, даже если поменяется start_url: Android считает это тем же приложением.
        id: base,
        name: 'Зоопарк Майи',
        short_name: 'Зоопарк',
        description: 'Вольер, в котором появляются зверьки за выполненные дела.',
        lang: 'ru',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'landscape',
        start_url: base,
        scope: base,
        // Полоса состояния Android — цвета верха лужайки; экран запуска — цвета панели заданий.
        // <meta name="theme-color"> в index.html плагин дописывает сам.
        theme_color: '#b6e39d',
        background_color: '#fff8e7',
      },
      workbox: {
        // Без webmanifest: плагин сам кладёт manifest в список кэша. Если найти его ещё и по шаблону, он попадает
        // туда дважды с разными версиями, workbox падает, и service worker остаётся без кэша — офлайн не работает.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    // Майя живёт в Израиле: тесты границы суток идут в этом часовом поясе, с переводом часов.
    env: { TZ: 'Asia/Jerusalem' },
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
});
