// Страница «На рассмотрении»: крупно только то, что сейчас правится. Общая галерея — gallery.html.
// Только для разработки: npm run dev → http://localhost:5180/review.html. В сборку не попадает.

import { render } from 'preact';
import { SPECIES } from '../config/species';
import { Animal } from '../art/Animal';
import { POSES, type Pose } from '../art/common';
import { Hamster, type LieVariant } from '../art/hamster';

const POSE_TITLE: Record<Pose, string> = { stand: 'стоит', lie: 'лежит', held: 'на руках' };
const hamster = SPECIES.find((s) => s.id === 'hamster')!;

const LIE_VARIANTS: { id: LieVariant; title: string }[] = [
  { id: 'loaf', title: 'Лежит, вариант 1: пухлый «хлебушек», мордочкой к нам, уши полукругами, лапки под мордочкой' },
  { id: 'side', title: 'Лежит, вариант 2: вытянулся, вид сбоку' },
];

function Review() {
  return (
    <main class="r">
      <h1>На рассмотрении</h1>
      <p class="r-muted">Только для разработки. Правки в src/art/ видны здесь сразу, без перезагрузки.</p>

      {LIE_VARIANTS.map((v) => (
        <section key={v.id}>
          <h2>{v.title}</h2>
          <div class="r-row">
            {hamster.colorings.flatMap((c) =>
              [false, true].map((sick) => (
                <figure key={`${c.id}-${sick}`} class="r-cell">
                  <svg viewBox="0 0 200 200">
                    <Hamster coloring={c.id} pose="lie" sick={sick} lieVariant={v.id} />
                  </svg>
                  <figcaption>
                    {c.title}, {sick ? 'болеет' : 'здоров'}
                  </figcaption>
                </figure>
              )),
            )}
          </div>
        </section>
      ))}

      <section>
        <h2>Капля пота у мордочки: стоит и на руках</h2>
        <div class="r-row">
          {hamster.colorings.flatMap((c) =>
            (['stand', 'held'] as const).map((pose) => (
              <figure key={`${c.id}-${pose}`} class="r-cell">
                <Animal species="hamster" coloring={c.id} pose={pose} sick />
                <figcaption>
                  {c.title}, {POSE_TITLE[pose]}
                </figcaption>
              </figure>
            )),
          )}
        </div>
      </section>

      <section>
        <h2>Серый треугольник: одна ширина во всех позах, светлее у здорового</h2>
        <div class="r-row">
          {POSES.flatMap((pose) =>
            [false, true].map((sick) => (
              <figure key={`${pose}-${sick}`} class="r-cell">
                <Animal species="hamster" coloring="gray-triangle" pose={pose} sick={sick} />
                <figcaption>
                  {POSE_TITLE[pose]}, {sick ? 'болеет' : 'здоров'}
                </figcaption>
              </figure>
            )),
          )}
        </div>
      </section>

      <section>
        <h2>Больные без румянца</h2>
        <div class="r-row">
          {hamster.colorings.flatMap((c) =>
            [false, true].map((sick) => (
              <figure key={`${c.id}-${sick}`} class="r-cell">
                <Animal species="hamster" coloring={c.id} sick={sick} />
                <figcaption>
                  {c.title}, {sick ? 'болеет' : 'здоров'}
                </figcaption>
              </figure>
            )),
          )}
        </div>
      </section>

      <section>
        <h2>Как в вольере: 70 px на траве</h2>
        <div class="r-lawn">
          {hamster.colorings.flatMap((c) =>
            [false, true].map((sick) => <Animal key={`${c.id}-${sick}`} class="r-small" species="hamster" coloring={c.id} sick={sick} />),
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
  .r-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
  .r-cell { margin: 0; text-align: center; background: #e6f4dc; border-radius: 14px; padding: 6px; }
  .r-cell svg { display: block; width: 100%; height: auto; }
  .r-cell figcaption { font-size: 13px; color: #9a8467; }
  .r-lawn { display: flex; flex-wrap: wrap; gap: 12px; padding: 16px; border-radius: 16px; background: linear-gradient(180deg, #a8dc8c, #7cc46a); }
  .r-small { width: 70px; height: 70px; }
`;
document.head.append(style);

render(<Review />, document.getElementById('review')!);
