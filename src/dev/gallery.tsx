// Галерея: волшебный куб — выключенный и включённый, крупно и рядом с хомяком, в масштабе вольера.
// Только для разработки: npm run dev → http://localhost:5180/gallery.html. В сборку не попадает (сборка берёт index.html).

import { render } from 'preact';
import { Animal } from '../art/Animal';
import { Cube } from '../art/cube';
import { ART_POINTS, CUBE } from '../art/points';
import { speciesSize } from '../config/species';
import { CUBE_SIZE } from '../ui/layout';
import '../styles.css';

const STATES = [
  { lit: false, title: 'выключен' },
  { lit: true, title: 'включён' },
];

/** Начало координат куба — середина нижнего края, поэтому рисунок уходит вверх от нуля. */
function CubePicture({ lit, size }: { lit: boolean; size: number }) {
  return (
    <svg viewBox="-80 -140 160 160" width={size} height={size}>
      <Cube lit={lit} />
    </svg>
  );
}

/** Хомяк и куб на одной линии травы, размеры относятся как в вольере (Enclosure.tsx, ZooCube). k — px на единицу рисунка. */
function Scale({ lit, k }: { lit: boolean; k: number }) {
  const animal = 200 * speciesSize('hamster') * k;
  const cube = k * CUBE_SIZE;
  const w = CUBE.right - CUBE.left;
  const h = CUBE.bottom - CUBE.top;
  return (
    <div class="g-scale">
      <div style={{ width: `${animal}px`, height: `${animal}px`, marginBottom: `${(ART_POINTS.hamster.standBottom / 200 - 1) * animal}px` }}>
        <Animal species="hamster" coloring="ginger" pose="stand" />
      </div>
      <svg viewBox={`${CUBE.left} ${CUBE.top} ${w} ${h}`} width={w * cube} height={h * cube} style={{ marginBottom: `${-CUBE.bottom * cube}px` }}>
        <Cube lit={lit} />
      </svg>
    </div>
  );
}

function Gallery() {
  return (
    <main class="g">
      <h1>Волшебный куб</h1>
      <p class="g-muted">Только для разработки. Правки в src/art/ видны здесь сразу, без перезагрузки.</p>
      <h2>Рядом с хомяком, в масштабе вольера</h2>
      {[1, 0.5].map((k) => (
        <div key={k} class="g-lawn">
          {STATES.map(({ lit, title }) => (
            <figure key={title}>
              <Scale lit={lit} k={k} />
              <figcaption>{title}</figcaption>
            </figure>
          ))}
        </div>
      ))}
      <h2>Крупно</h2>
      <div class="g-lawn">
        {STATES.map(({ lit, title }) => (
          <figure key={title}>
            <CubePicture lit={lit} size={400} />
            <figcaption>{title}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}

// Один элемент стилей на страницу: при правке файла Vite перезапускает модуль без перезагрузки,
// и новый <style> добавлялся бы к старым.
const style = document.getElementById('gallery-style') ?? Object.assign(document.createElement('style'), { id: 'gallery-style' });
style.textContent = `
  html, body { height: auto; overflow: auto; }
  body { margin: 0; background: #fff8e7; color: #5a3e1b; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  .g { max-width: 1240px; margin: 0 auto; padding: 16px 16px 48px; }
  .g h1 { margin: 0 0 4px; font-size: 24px; }
  .g h2 { margin: 20px 0 0; font-size: 20px; }
  .g-scale { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 20px; }
  .g-scale svg { flex: none; }
  .g-scale > div svg { width: 100%; height: 100%; }
  .g-muted { color: #9a8467; font-size: 13px; margin: 0; }
  .g-lawn { display: flex; justify-content: center; gap: 48px; margin-top: 16px; padding: 16px; border-radius: 16px; background: linear-gradient(180deg, #a8dc8c, #7cc46a); }
  .g-lawn figure { margin: 0; text-align: center; }
  .g-lawn svg { display: block; }
`;
document.head.append(style);

render(<Gallery />, document.getElementById('gallery')!);
