import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// На GitHub Pages сайт живёт в подпапке с именем репозитория.
// Сборка в GitHub Actions передаёт её через BASE_PATH (например, "/maya-zoo/").
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  // 5173 занят «Просветом». strictPort: если порт занят, сразу ошибка, а не тихий переезд на соседний.
  server: { port: 5180, strictPort: true },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      // Иконки генерируются из public/icon.svg по pwa-assets.config.ts.
      pwaAssets: { config: true },
      manifest: {
        name: 'Зоопарк Майи',
        short_name: 'Зоопарк',
        description: 'Вольер, в котором появляются зверьки за выполненные дела.',
        lang: 'ru',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'landscape',
        start_url: base,
        scope: base,
        theme_color: '#7CC46A',
        background_color: '#FFF8E7',
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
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
