// Иконка приложения: хомяк «серый треугольник» из src/art/hamster.tsx на лужайке. Из этой страницы получается public/icon.svg,
// а из него PNG-иконки (vite-plugin-pwa по pwa-assets.config.ts).
// Только для разработки: npm run dev → http://localhost:5180/icon.html. В сборку не попадает.
//
// Как обновить public/icon.svg после правок здесь или в рисунке хомяка: открыть страницу и нажать
// «Скачать icon.svg» (или скопировать текст из поля под иконками) и положить файл в public/.
//
// Android обрезает иконку кругом или скруглённым квадратом. Всё важное должно лежать в «безопасном круге»:
// радиус 40% стороны от середины. На странице этот круг показан пунктиром.

import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Hamster } from '../art/hamster';
import { Flower, Tuft } from '../art/lawn';

const SIZE = 512;
/** Масштаб хомяка (рисунок 200×200) и точка рисунка, которая встаёт в середину иконки. */
const SCALE = 2.0;
const ANCHOR = { x: 100, y: 113 };
const CENTER = { x: SIZE / 2, y: SIZE / 2 + 4 };

function AppIcon({ id }: { id?: string }) {
  const tx = CENTER.x - ANCHOR.x * SCALE;
  const ty = CENTER.y - ANCHOR.y * SCALE;
  return (
    <svg id={id} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE}>
      <defs>
        {/* Цвета травы — как у вольера (.enclosure в styles.css). */}
        <linearGradient id="icon-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#b6e39d" />
          <stop offset="0.35" stop-color="#a8dc8c" />
          <stop offset="1" stop-color="#7cc46a" />
        </linearGradient>
      </defs>
      <rect width={SIZE} height={SIZE} fill="url(#icon-grass)" />
      {/* Светлое пятно за хомяком — чтобы он читался на маленькой иконке. */}
      <circle cx={SIZE / 2} cy={SIZE / 2} r={176} fill="#fff8e7" opacity={0.35} />
      <svg x={58} y={372} width={56} height={42} viewBox="0 0 40 30">
        <Tuft />
      </svg>
      <svg x={402} y={356} width={50} height={38} viewBox="0 0 40 30">
        <Tuft />
      </svg>
      <svg x={96} y={150} width={34} height={34} viewBox="0 0 30 30">
        <Flower petals="#ffffff" />
      </svg>
      <svg x={392} y={170} width={30} height={30} viewBox="0 0 30 30">
        <Flower petals="#ffd1e3" />
      </svg>
      <g transform={`translate(${tx} ${ty}) scale(${SCALE})`}>
        <Hamster coloring="gray-triangle" sick={false} pose="stand" />
      </g>
    </svg>
  );
}

/** Пунктир безопасного круга maskable-иконки. */
function SafeZone() {
  return (
    <svg class="i-overlay" viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE * 0.4} fill="none" stroke="#d0021b" stroke-width={3} stroke-dasharray="10 8" />
    </svg>
  );
}

function IconPage() {
  const [source, setSource] = useState('');
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const svg = wrap.current?.querySelector('svg');
    if (svg) setSource(new XMLSerializer().serializeToString(svg) + '\n');
  }, []);

  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
    a.download = 'icon.svg';
    a.click();
  }

  return (
    <main class="i">
      <h1>Иконка приложения</h1>
      <div class="i-row">
        <figure>
          <div class="i-big" ref={wrap}>
            <AppIcon id="icon-source" />
            <SafeZone />
          </div>
          <figcaption>Целиком; пунктир — безопасный круг</figcaption>
        </figure>
        <figure>
          <div class="i-mask i-circle">
            <AppIcon />
          </div>
          <figcaption>Круг</figcaption>
        </figure>
        <figure>
          <div class="i-mask i-squircle">
            <AppIcon />
          </div>
          <figcaption>Скруглённый квадрат</figcaption>
        </figure>
        <figure>
          <div class="i-mask i-circle i-small">
            <AppIcon />
          </div>
          <figcaption>48 px</figcaption>
        </figure>
      </div>
      <p>
        <button onClick={download}>Скачать icon.svg</button> — положить в public/.
      </p>
      <textarea id="icon-text" readOnly value={source} rows={6} />
    </main>
  );
}

const style = document.createElement('style');
style.textContent = `
  body { margin: 0; font-family: system-ui, sans-serif; background: #f4f1ea; color: #3a2a1e; }
  .i { padding: 24px; }
  .i-row { display: flex; gap: 32px; align-items: flex-end; flex-wrap: wrap; }
  figure { margin: 0; text-align: center; }
  figcaption { margin-top: 8px; font-size: 14px; }
  .i-big { position: relative; width: 384px; height: 384px; }
  .i-big svg, .i-mask svg { display: block; width: 100%; height: 100%; }
  .i-overlay { position: absolute; inset: 0; }
  .i-mask { width: 192px; height: 192px; overflow: hidden; }
  .i-circle { border-radius: 50%; }
  .i-squircle { border-radius: 22%; }
  .i-small { width: 48px; height: 48px; }
  textarea { width: 100%; font-family: monospace; font-size: 11px; }
`;
document.head.append(style);

render(<IconPage />, document.getElementById('icon')!);
