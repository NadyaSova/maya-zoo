// Страница «На рассмотрении»: крупно только то, что сейчас правится. Общая галерея — gallery.html.
// Только для разработки: npm run dev → http://localhost:5180/review.html. В сборку не попадает.
// Сейчас: волшебный куб и кубические зверьки; лежанка (шаг 12) — каждый вид лежит в ней в размерах вольера; ниже — тигр и размеры видов.

import { render } from 'preact';
import { SPECIES } from '../config/species';
import { Animal, AnimalArt } from '../art/Animal';
import { Bed, BedBack, BedFront, BedSide } from '../art/bed';
import type { BedLook } from '../config/prizes';
import { POSES, type Pose } from '../art/common';
import { HeartShape } from '../art/heart';
import { ART_POINTS, BED, bedHeartSpot } from '../art/points';
import { Cube } from '../art/cube';

const POSE_TITLE: Record<Pose, string> = { stand: 'стоит', lie: 'лежит', held: 'на руках' };
/** Вид, который сейчас рисуется. */
const subject = SPECIES.find((s) => s.id === 'tiger')!;
/** Подпись здорового — по роду названия вида. */
const HEALTHY: Record<string, string> = { hamster: 'здоров', cat: 'здорова', weasel: 'здорова', wombat: 'здоров', snake: 'здорова', tiger: 'здоров' };

/** Высота строки «рядом на траве», px: столько занимает хомяк; остальные — в size раз больше. */
const ROW = 150;

/** Лежанка со зверьком (или пустая) своим <svg>: hamster — сколько px хомяк, как в вольере. */
function BedPicture({
  species,
  coloring,
  hamster,
  heart = true,
  look = 'strawberry',
  blocky = false,
}: {
  species?: (typeof SPECIES)[number];
  coloring?: string;
  hamster: number;
  heart?: boolean;
  look?: BedLook;
  /** Кубический зверёк вместо обычного. */
  blocky?: boolean;
}) {
  const w = BED.right - BED.left;
  const top = BED.top - 130;
  const h = BED.bottom - top;
  const k = hamster / 200;
  const pts = species && ART_POINTS[species.id];
  const spot = species && bedHeartSpot(species.id);
  return (
    <svg viewBox={`${BED.left} ${top} ${w} ${h}`} style={{ width: `${w * k}px`, height: `${h * k}px` }}>
      {species && pts ? (
        <>
          <BedBack look={look} />
          <g transform={`scale(${species.size}) translate(${-pts.lieCenter.x} ${-pts.lieBottom})`}>
            <AnimalArt species={species.id} coloring={coloring ?? species.colorings[0]!.id} pose="lie" blocky={blocky} />
          </g>
          <BedFront look={look} />
          {heart && spot && (
            <g transform={`translate(${spot.x} ${spot.y}) scale(1.4)`}>
              <HeartShape />
            </g>
          )}
        </>
      ) : (
        <Bed look={look} />
      )}
    </svg>
  );
}

/** Лежанка сбоку, как её несёт Майя. */
function BedSidePicture({ look, hamster }: { look: BedLook; hamster: number }) {
  const k = hamster / 200;
  return (
    <svg viewBox="-160 -10 320 72" style={{ width: `${320 * k}px`, height: `${72 * k}px` }}>
      <BedSide look={look} />
    </svg>
  );
}

/**
 * Кубические зверьки (src/art/blocky.tsx): по видам и позам — обычный для сравнения, кубические во всех
 * раскрасках и больной в первой раскраске.
 */
function BlockyReview() {
  return (
    <>
      <h1>Волшебный куб и кубические зверьки</h1>
      <div class="r-lawn r-beds">
        {[false, true].map((lit) => (
          <svg key={String(lit)} viewBox="-80 -140 160 150" style={{ width: '240px', height: '225px' }}>
            <Cube lit={lit} />
          </svg>
        ))}
        <Animal class="r-cube-size" species="hamster" coloring="ginger" />
        <Animal class="r-cube-size" species="tiger" coloring="strawberry" blocky />
      </div>
      <p class="r-muted">Первый в каждой строке — обычный, для сравнения.</p>
      {SPECIES.map((s) =>
        POSES.map((pose) => (
          <section key={`${s.id}-${pose}`}>
            <h2>
              {s.title}: {POSE_TITLE[pose]}
            </h2>
            <div class="r-row">
              <figure class="r-cell r-plain">
                <Animal species={s.id} coloring={s.colorings[0]!.id} pose={pose} />
                <figcaption>обычный</figcaption>
              </figure>
              {s.colorings.map((c) => (
                <figure key={c.id} class="r-cell">
                  <Animal blocky species={s.id} coloring={c.id} pose={pose} />
                  <figcaption>{c.title}</figcaption>
                </figure>
              ))}
              <figure class="r-cell">
                <Animal blocky species={s.id} coloring={s.colorings[0]!.id} pose={pose} sick />
                <figcaption>{s.colorings[0]!.title}, болеет</figcaption>
              </figure>
            </div>
          </section>
        )),
      )}

      <section>
        <h2>В лежанке и на траве, как в вольере: 70 px хомяк</h2>
        <div class="r-lawn r-beds">
          {SPECIES.map((s) => [
            <BedPicture key={`${s.id}-plain`} species={s} hamster={70} />,
            <BedPicture key={`${s.id}-blocky`} species={s} hamster={70} blocky />,
          ])}
        </div>
        <div class="r-lawn r-beds" style={{ marginTop: '12px' }}>
          {SPECIES.flatMap((s) =>
            s.colorings.map((c) => (
              <div key={`${s.id}-${c.id}`} style={{ display: 'flex' }}>
                <Animal class="r-small" species={s.id} coloring={c.id} />
                <Animal blocky class="r-small" species={s.id} coloring={c.id} />
              </div>
            )),
          )}
        </div>
      </section>
    </>
  );
}

function Review() {
  return (
    <main class="r">
      <BlockyReview />

      <h1 style={{ marginTop: '32px' }}>На рассмотрении: клубничная лежанка</h1>
      <p class="r-muted">Только для разработки. Правки в src/art/ видны здесь сразу, без перезагрузки.</p>

      <section>
        <h2>Королевская и клубничная, крупно</h2>
        <div class="r-lawn r-beds">
          <BedPicture look="royal" hamster={300} />
          <BedPicture hamster={300} />
          <BedSidePicture look="royal" hamster={300} />
          <BedSidePicture look="strawberry" hamster={300} />
        </div>
      </section>

      <section>
        <h2>В лежанке, крупно</h2>
        <div class="r-lawn r-beds">
          <BedPicture hamster={ROW} />
          {SPECIES.map((s) => (
            <BedPicture key={s.id} species={s} hamster={ROW} />
          ))}
        </div>
      </section>

      <section>
        <h2>В лежанке, как в вольере: 70 px хомяк</h2>
        <div class="r-lawn r-beds">
          <BedPicture look="royal" hamster={70} />
          <BedPicture look="royal" species={SPECIES[0]} hamster={70} />
          <BedPicture hamster={70} />
          {SPECIES.flatMap((s) =>
            s.colorings.slice(0, 2).map((c) => <BedPicture key={`${s.id}-${c.id}`} species={s} coloring={c.id} hamster={70} />),
          )}
          {SPECIES.map((s) => (
            <Animal key={s.id} class="r-small" species={s.id} coloring={s.colorings[0]!.id} />
          ))}
        </div>
      </section>

      <h1 style={{ marginTop: '32px' }}>{subject.title}</h1>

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
  .r-plain { background: #f3ead2; }
  .r-lawn { display: flex; flex-wrap: wrap; gap: 12px; padding: 16px; border-radius: 16px; background: linear-gradient(180deg, #a8dc8c, #7cc46a); }
  .r-side { align-items: flex-end; gap: 0; }
  .r-side svg { display: block; width: 100%; height: 100%; }
  .r-small { width: 70px; height: 70px; }
  .r-cube-size { width: 300px; height: 300px; }
  .r-beds { align-items: flex-end; }
  .r-beds svg { display: block; }
`;
document.head.append(style);

render(<Review />, document.getElementById('review')!);
