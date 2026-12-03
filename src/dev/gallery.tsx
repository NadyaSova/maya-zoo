// Галерея зверьков: все раскраски всех видов во всех позах, здоровые и больные.
// Только для разработки: npm run dev → http://localhost:5180/gallery.html. В сборку не попадает (сборка берёт index.html).

import { Fragment, render } from 'preact';
import { RARITY_WEIGHT, SPECIES } from '../config/species';
import { Animal } from '../art/Animal';
import { POSES, type Pose } from '../art/common';
import { ART_POINTS, poseDrop } from '../art/points';
import { addTestAnimals, makeSick } from '../logic/debug';
import { createRng } from '../logic/rng';
import { createInitialState } from '../model/state';
import { Enclosure } from '../ui/Enclosure';
import '../styles.css';

/** Вольеры с разным числом зверьков, каждый пятый болеет. Сид постоянный — раскладка та же при каждом открытии. */
const ZOO_NOW = new Date(2026, 11, 1, 12, 0).getTime();
const CROWDS = [5, 10, 20].map((n) => {
  const rng = createRng(n);
  const state = makeSick(addTestAnimals(createInitialState(ZOO_NOW), n, ZOO_NOW, rng), n / 5, ZOO_NOW, rng);
  return { n, animals: state.animals };
});

const POSE_TITLE: Record<Pose, string> = { stand: 'стоит', lie: 'лежит', held: 'на руках' };
const RARITY_TITLE = { common: 'обычная', rare: 'редкая', 'very-rare': 'очень редкая' } as const;

function Gallery() {
  return (
    <main class="g">
      <h1>Галерея зверьков</h1>
      <p class="g-muted">Только для разработки. Правки в src/art/ видны здесь сразу, без перезагрузки.</p>

      {SPECIES.map((s) => (
        <section key={s.id}>
          <h2>{s.title}</h2>
          <div class="g-table" style={{ gridTemplateColumns: `150px repeat(${POSES.length * 2}, 1fr)` }}>
            <div />
            {POSES.map((pose) => (
              <div key={pose} class="g-head" style={{ gridColumn: 'span 2' }}>
                {POSE_TITLE[pose]}
              </div>
            ))}
            {s.colorings.map((c) => (
              <Fragment key={c.id}>
                <div class="g-label">
                  <b>{c.title}</b>
                  <span class={c.rarity === 'common' ? 'g-muted' : 'g-rare'}>
                    {RARITY_TITLE[c.rarity]}, вес {RARITY_WEIGHT[c.rarity]}
                  </span>
                </div>
                {POSES.flatMap((pose) =>
                  [false, true].map((sick) => (
                    <figure key={`${c.id}-${pose}-${sick}`} class="g-cell">
                      <Animal species={s.id} coloring={c.id} pose={pose} sick={sick} />
                      <figcaption>{sick ? 'болеет' : 'здоров'}</figcaption>
                    </figure>
                  )),
                )}
              </Fragment>
            ))}
          </div>
        </section>
      ))}

      <section>
        <h2>Как в вольере: 70 px на траве</h2>
        <p class="g-muted">Самый мелкий размер в вольере. Больного должно быть видно с расстояния вытянутой руки.</p>
        <div class="g-lawn">
          {SPECIES.flatMap((s) =>
            s.colorings.flatMap((c) =>
              [false, true].map((sick) => <Animal key={`${s.id}-${c.id}-${sick}`} class="g-small" species={s.id} coloring={c.id} sick={sick} />),
            ),
          )}
        </div>
      </section>

      <section>
        <h2>Позы на траве, как в вольере</h2>
        <p class="g-muted">
          Зверёк стоит по лапам стоящего (линия); лежачий и клубочек опущены на poseDrop из src/art/points.ts. Нижний край
          каждой позы должен лежать на линии.
        </p>
        <div class="g-ground">
          {SPECIES.flatMap((s) =>
            POSES.map((pose) => (
              <div key={`${s.id}-${pose}`} class="g-ground-cell">
                <div style={{ height: '100%', transform: `translateY(${poseDrop(ART_POINTS[s.id], pose) / 2}%)` }}>
                  <Animal species={s.id} coloring={s.colorings[0]!.id} pose={pose} />
                </div>
                <div class="g-ground-line" style={{ top: `${(ART_POINTS[s.id].standBottom / 200) * 100}%` }} />
              </div>
            )),
          )}
        </div>
      </section>

      <section>
        <h2>Вольер: 5, 10, 20 зверьков</h2>
        <p class="g-muted">
          Размер как на планшете 1280×800 (вольер 960×800). Каждый пятый болеет. Зверьки бродят; нажатие на здорового — прыжок
          или другая поза.
        </p>
        {CROWDS.map(({ n, animals }) => (
          <figure key={n} class="g-zoo">
            <figcaption>
              {n} зверьков, из них больных {n / 5}
            </figcaption>
            <div class="g-zoo-box">
              <Enclosure animals={animals} />
            </div>
          </figure>
        ))}
      </section>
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
  .g h2 { margin: 20px 0 8px; font-size: 20px; }
  .g-muted { color: #9a8467; font-size: 13px; margin: 0; }
  .g-rare { color: #c98a00; font-weight: 700; font-size: 13px; }
  .g-table { display: grid; gap: 6px; align-items: center; }
  .g-head { text-align: center; font-weight: 700; padding: 4px; border-bottom: 2px solid #e8d9b5; }
  .g-label { display: flex; flex-direction: column; gap: 2px; }
  .g-cell { margin: 0; text-align: center; background: #e6f4dc; border-radius: 12px; padding: 4px; }
  .g-cell svg { display: block; width: 100%; height: auto; }
  .g-cell figcaption { font-size: 12px; color: #9a8467; }
  .g-lawn { display: flex; flex-wrap: wrap; gap: 12px; padding: 16px; border-radius: 16px; background: linear-gradient(180deg, #a8dc8c, #7cc46a); }
  .g-small { width: 70px; height: 70px; }
  .g-ground { display: flex; flex-wrap: wrap; gap: 0 8px; padding: 8px 16px; border-radius: 16px; background: #a8dc8c; }
  .g-ground-cell { position: relative; width: 120px; height: 120px; }
  .g-ground-cell svg { display: block; width: 100%; height: 100%; }
  .g-ground-line { position: absolute; left: 0; right: 0; border-top: 1px solid #c0392b; }
  .g-zoo { margin: 0 0 24px; }
  .g-zoo figcaption { font-weight: 700; margin: 0 0 6px; }
  .g-zoo-box { display: grid; width: 960px; height: 800px; max-width: 100%; border-radius: 16px; overflow: hidden; }
`;
document.head.append(style);

render(<Gallery />, document.getElementById('gallery')!);
