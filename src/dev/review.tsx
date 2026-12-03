// Страница «На рассмотрении»: крупно только то, что сейчас правится. Общая галерея — gallery.html.
// Только для разработки: npm run dev → http://localhost:5180/review.html. В сборку не попадает.
// Сейчас: тигр (шаг 10) и размеры видов друг относительно друга.

import { render } from 'preact';
import { SPECIES } from '../config/species';
import { Animal } from '../art/Animal';
import { POSES, type Pose } from '../art/common';
import { TigerV1 } from './tigerV1';

const POSE_TITLE: Record<Pose, string> = { stand: 'стоит', lie: 'лежит', held: 'на руках' };
/** Вид, который сейчас рисуется. */
const subject = SPECIES.find((s) => s.id === 'tiger')!;
/** Подпись здорового — по роду названия вида. */
const HEALTHY: Record<string, string> = { hamster: 'здоров', cat: 'здорова', weasel: 'здорова', wombat: 'здоров', snake: 'здорова', tiger: 'здоров' };

/** Высота строки «рядом на траве», px: столько занимает хомяк; остальные — в size раз больше. */
const ROW = 150;

function Review() {
  return (
    <main class="r">
      <h1>На рассмотрении: {subject.title.toLowerCase()}</h1>
      <p class="r-muted">Только для разработки. Правки в src/art/ видны здесь сразу, без перезагрузки.</p>

      <section>
        <h2>Рядом на траве, в размерах вольера</h2>
        <div class="r-lawn r-side">
          {SPECIES.flatMap((s) =>
            s.colorings.slice(0, 2).map((c) => (
              <div key={`${s.id}-${c.id}`} style={{ width: `${ROW * s.size}px`, height: `${ROW * s.size}px` }}>
                <Animal species={s.id} coloring={c.id} />
              </div>
            )),
          )}
        </div>
      </section>

      {POSES.map((pose) => (
        <section key={pose}>
          <h2>{POSE_TITLE[pose]}</h2>
          <div class="r-row" style={{ gridTemplateColumns: `repeat(${Math.max(subject.colorings.length * 2, 4)}, 1fr)` }}>
            {subject.colorings.flatMap((c) =>
              [false, true].map((sick) => (
                <figure key={`${c.id}-${sick}`} class="r-cell">
                  <Animal species={subject.id} coloring={c.id} pose={pose} sick={sick} />
                  <figcaption>
                    {c.title}, {sick ? 'болеет' : (HEALTHY[subject.id] ?? 'здоров')}
                  </figcaption>
                </figure>
              )),
            )}
          </div>
        </section>
      ))}

      <section>
        <h2>Прошлый вариант тигра (src/dev/tigerV1.tsx)</h2>
        <div class="r-row" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
          {POSES.flatMap((pose) =>
            [false, true].map((sick) => (
              <figure key={`${pose}-${sick}`} class="r-cell">
                <svg viewBox="0 0 200 200">
                  <TigerV1 coloring="strawberry" pose={pose} sick={sick} />
                </svg>
                <figcaption>
                  {POSE_TITLE[pose]}, {sick ? 'болеет' : 'здоров'}
                </figcaption>
              </figure>
            )),
          )}
        </div>
      </section>

      <section>
        <h2>Как в вольере: 70 px на траве</h2>
        <div class="r-lawn">
          {SPECIES.flatMap((s) =>
            s.colorings.flatMap((c) =>
              [false, true].map((sick) => <Animal key={`${s.id}-${c.id}-${sick}`} class="r-small" species={s.id} coloring={c.id} sick={sick} />),
            ),
          )}
        </div>
      </section>
    </main>
  );
}

// Один элемент стилей на страницу: при правке файла Vite перезапускает модуль без перезагрузки,
// и новый <style> добавлялся бы к старым.
const style = document.getElementById('review-style') ?? Object.assign(document.createElement('style'), { id: 'review-style' });
style.textContent = `
  body { margin: 0; background: #fff8e7; color: #5a3e1b; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  .r { max-width: 1240px; margin: 0 auto; padding: 16px 16px 48px; }
  .r h1 { margin: 0 0 4px; font-size: 24px; }
  .r h2 { margin: 24px 0 8px; font-size: 20px; }
  .r-muted { color: #9a8467; font-size: 13px; margin: 0; }
  .r-row { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; }
  .r-cell { margin: 0; text-align: center; background: #e6f4dc; border-radius: 14px; padding: 4px; }
  .r-cell svg { display: block; width: 100%; height: auto; }
  .r-cell figcaption { font-size: 12px; color: #9a8467; }
  .r-lawn { display: flex; flex-wrap: wrap; gap: 12px; padding: 16px; border-radius: 16px; background: linear-gradient(180deg, #a8dc8c, #7cc46a); }
  .r-side { align-items: flex-end; gap: 0; }
  .r-side svg { display: block; width: 100%; height: 100%; }
  .r-small { width: 70px; height: 70px; }
`;
document.head.append(style);

render(<Review />, document.getElementById('review')!);
