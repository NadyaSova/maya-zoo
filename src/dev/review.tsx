// Страница «На рассмотрении»: крупно только то, что сейчас правится. Общая галерея — gallery.html.
// Только для разработки: npm run dev → http://localhost:5180/review.html. В сборку не попадает.
// Сейчас: жильцы в лежанке — каждый вид лежит и сидит клубочком, обычный и кубический, с сердечком над головой.

import { render } from 'preact';
import { SPECIES, speciesSize, type SpeciesId } from '../config/species';
import { AnimalArt } from '../art/Animal';
import { BedBack, BedFront } from '../art/bed';
import type { Pose } from '../art/common';
import { HeartShape } from '../art/heart';
import { ART_POINTS, BED, bedHeartSpot } from '../art/points';
import type { BedLook } from '../config/prizes';

const POSES: { pose: Pose; title: string }[] = [
  { pose: 'lie', title: 'лежит' },
  { pose: 'held', title: 'клубочком' },
];

/** Жилец между бортиками: низ позы — на точке подушки, как в вольере (Enclosure.tsx). */
function Resident({ species, pose, blocky, look }: { species: SpeciesId; pose: Pose; blocky: boolean; look: BedLook }) {
  const p = ART_POINTS[species];
  const heart = bedHeartSpot(species, pose);
  const bottom = pose === 'lie' ? p.lieBottom : p.heldBottom;
  return (
    <svg viewBox={`${BED.left} -240 ${BED.right - BED.left} ${240 + BED.bottom}`}>
      <BedBack look={look} />
      <g transform={`scale(${speciesSize(species)}) translate(-100 ${-bottom})`}>
        <AnimalArt species={species} coloring={SPECIES.find((s) => s.id === species)!.colorings[0]!.id} pose={pose} blocky={blocky} />
      </g>
      <BedFront look={look} />
      <g transform={`translate(${heart.x} ${heart.y}) scale(1.6)`}>
        <HeartShape />
      </g>
    </svg>
  );
}

function Review() {
  return (
    <main class="r">
      <h1>Жильцы в лежанке</h1>
      <p class="r-muted">Только для разработки. Правки в src/art/ видны здесь сразу, без перезагрузки.</p>
      {[false, true].flatMap((blocky) =>
        POSES.map(({ pose, title }) => (
          <section key={`${pose}-${blocky}`}>
            <h2>
              {title}
              {blocky && ', кубические'}
            </h2>
            <div class="r-row">
              {SPECIES.map((s, i) => (
                <figure key={s.id} class="r-cell">
                  <Resident species={s.id} pose={pose} blocky={blocky} look={i % 2 ? 'strawberry' : 'royal'} />
                  <figcaption>{s.title}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )),
      )}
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
  .r h2 { margin: 12px 0 4px; font-size: 20px; }
  .r-muted { color: #9a8467; font-size: 13px; margin: 0; }
  .r-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
  .r-cell { margin: 0; text-align: center; background: #a8dc8c; border-radius: 14px; padding: 4px; }
  .r-cell svg { display: block; width: 100%; height: auto; }
  .r-cell figcaption { font-size: 12px; }
`;
document.head.append(style);

render(<Review />, document.getElementById('review')!);
