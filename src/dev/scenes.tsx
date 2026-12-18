// Демо сцен с Майей: выбор зверька, три кнопки сцен, позы Майи, раскадровка.
// Только для разработки: npm run dev → http://localhost:5180/scenes.html. В сборку не попадает (сборка берёт index.html).
// Адрес с ?play=adopt (medicine, heal, bed, cube) сразу запускает сцену; &species=cat — вид, &coloring=gray-triangle — раскраска,
// &slow=4 — замедление.

import { render } from 'preact';
import { useState } from 'preact/hooks';
import { AnimalArt } from '../art/Animal';
import { MAYA_POSES, MayaPicture, type MayaPose } from '../art/maya';
import { Bed } from '../art/bed';
import { Medkit, Pill } from '../art/medkit';
import { BED } from '../art/points';
import { SPECIES, isRare as isRareColoring, type SpeciesId } from '../config/species';
import { Scene, SceneStage, type SceneAnimal } from '../ui/Scene';
import { SCENE_DURATION, SCENE_TYPES, sceneFrame, type SceneType } from '../ui/sceneTimeline';
import '../styles.css';

const SCENE_TITLE: Record<SceneType, string> = {
  adopt: 'Новый друг',
  medicine: 'Лекарство',
  heal: 'Лечение',
  bed: 'Лежанка',
  cube: 'Волшебный куб',
};

/** Сцены без зверька. */
const NO_ANIMAL: readonly SceneType[] = ['medicine', 'bed', 'cube'];

const POSE_TITLE: Record<MayaPose, string> = {
  stand: 'stand — стоит',
  walk1: 'walk — шаг 1',
  walk2: 'walk — шаг 2',
  bend: 'bend — наклонилась',
  hold: 'hold — держит зверька',
  reach: 'reach — тянется в аптечку',
  give: 'give — протягивает таблетку',
};

const SPEEDS = [1, 2, 4];
/** Раскадровка: кадр каждые STORY_STEP мс. */
const STORY_STEP = 500;

const params = new URLSearchParams(location.search);

function Demo() {
  const [species, setSpecies] = useState<SpeciesId>((SPECIES.find((s) => s.id === params.get('species')) ?? SPECIES[0]!).id);
  const speciesConfig = SPECIES.find((s) => s.id === species) ?? SPECIES[0]!;
  const [coloring, setColoring] = useState(params.get('coloring') ?? speciesConfig.colorings[0]!.id);
  const [slow, setSlow] = useState(Number(params.get('slow')) || 1);
  const playParam = params.get('play');
  const [playing, setPlaying] = useState<{ type: SceneType; n: number } | null>(
    SCENE_TYPES.includes(playParam as SceneType) ? { type: playParam as SceneType, n: 0 } : null,
  );
  const [log, setLog] = useState<string[]>([]);

  const animal: SceneAnimal = { species, coloring };
  const play = (type: SceneType) => setPlaying({ type, n: Date.now() });

  return (
    <main class="d">
      <h1>Сцены с Майей</h1>
      <p class="d-muted">Только для разработки. Нажатие во время сцены — сразу к концу.</p>

      <section class="d-controls">
        <label>
          Вид{' '}
          <select
            value={species}
            onChange={(e) => {
              const id = (e.currentTarget as HTMLSelectElement).value as SpeciesId;
              setSpecies(id);
              setColoring(SPECIES.find((s) => s.id === id)!.colorings[0]!.id);
            }}
          >
            {SPECIES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <div class="d-row">
          {speciesConfig.colorings.map((c) => (
            <button key={c.id} type="button" class={c.id === coloring ? 'd-on' : ''} onClick={() => setColoring(c.id)}>
              {c.title}
              {c.rarity === 'very-rare' ? ' ⭐⭐' : c.rarity === 'rare' ? ' ⭐' : ''}
            </button>
          ))}
        </div>
        <div class="d-row">
          Скорость:
          {SPEEDS.map((s) => (
            <button key={s} type="button" class={s === slow ? 'd-on' : ''} onClick={() => setSlow(s)}>
              {s === 1 ? 'как в приложении' : `в ${s} раза медленнее`}
            </button>
          ))}
        </div>
        <div class="d-row">
          {SCENE_TYPES.map((type) => (
            <button key={type} type="button" class="d-big" onClick={() => play(type)}>
              {SCENE_TITLE[type]}
            </button>
          ))}
        </div>
        {log.length > 0 && <p class="d-muted d-log">{log.join(' · ')}</p>}
      </section>

      <section>
        <h2>Позы Майи</h2>
        <div class="d-grid">
          {MAYA_POSES.map((pose) => (
            <figure key={pose} class="d-cell">
              <MayaPicture
                pose={pose}
                held={pose === 'hold' ? <AnimalArt species={species} coloring={coloring} pose="held" /> : undefined}
                item={pose === 'give' || pose === 'reach' ? <Pill /> : undefined}
              />
              <figcaption>{POSE_TITLE[pose]}</figcaption>
            </figure>
          ))}
          <figure class="d-cell">
            <MayaPicture pose="hold" face="joy" held={<AnimalArt species={species} coloring={coloring} pose="held" />} />
            <figcaption>hold, радуется</figcaption>
          </figure>
          <figure class="d-cell">
            <svg viewBox="-90 -130 180 142">
              <Medkit />
            </svg>
            <figcaption>аптечка закрыта</figcaption>
          </figure>
          <figure class="d-cell">
            <svg viewBox="-90 -130 180 142">
              <Medkit lid={1} />
            </svg>
            <figcaption>аптечка открыта</figcaption>
          </figure>
          <figure class="d-cell">
            <svg viewBox={`${BED.left - 10} ${BED.top - 60} ${BED.right - BED.left + 20} ${BED.bottom - BED.top + 70}`}>
              <Bed />
            </svg>
            <figcaption>лежанка</figcaption>
          </figure>
        </div>
      </section>

      <section>
        <h2>Раскадровка</h2>
        <p class="d-muted">Кадр каждые {STORY_STEP / 1000} с.</p>
        {SCENE_TYPES.map((type) => (
          <div key={type}>
            <h3>
              {SCENE_TITLE[type]} — {(SCENE_DURATION[type] / 1000).toFixed(1)} с
            </h3>
            <div class="d-story">
              {storyTimes(type).map((t) => (
                <figure key={t} class="d-frame">
                  <SceneStage frame={sceneFrame(type, t, { rare: isRare(animal), species })} animal={NO_ANIMAL.includes(type) ? null : animal} />
                  <figcaption>{(t / 1000).toFixed(1)} с</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </section>

      {playing && (
        <Scene
          key={playing.n}
          type={playing.type}
          animal={NO_ANIMAL.includes(playing.type) ? null : animal}
          slow={slow}
          onDone={() => {
            setLog((l) => [...l.slice(-4), `${SCENE_TITLE[playing.type]}: onDone`]);
            setPlaying(null);
          }}
        />
      )}
    </main>
  );
}

function storyTimes(type: SceneType): number[] {
  const times: number[] = [];
  for (let t = 0; t < SCENE_DURATION[type]; t += STORY_STEP) times.push(t);
  times.push(SCENE_DURATION[type]);
  return times;
}

function isRare(a: SceneAnimal): boolean {
  return isRareColoring(SPECIES.find((s) => s.id === a.species)?.colorings.find((c) => c.id === a.coloring)?.rarity);
}

// Один элемент стилей на страницу: при правке файла Vite перезапускает модуль без перезагрузки.
const style = document.getElementById('scenes-style') ?? Object.assign(document.createElement('style'), { id: 'scenes-style' });
style.textContent = `
  html, body { height: auto; overflow: auto; }
  body { margin: 0; background: #fff8e7; color: #5a3e1b; }
  .d { max-width: 1240px; margin: 0 auto; padding: 16px 16px 48px; }
  .d h1 { margin: 0 0 4px; font-size: 24px; }
  .d h2 { margin: 24px 0 8px; font-size: 20px; }
  .d h3 { margin: 16px 0 6px; font-size: 16px; }
  .d-muted { color: #9a8467; font-size: 13px; margin: 0; }
  .d-log { margin-top: 8px; }
  .d-controls { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
  .d-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .d button, .d select { font: inherit; font-size: 16px; padding: 8px 14px; border: 2px solid #e8d9b5; border-radius: 12px; background: #fff; color: inherit; cursor: pointer; }
  .d button.d-on { border-color: #f0b44c; background: #fff1cf; font-weight: 700; }
  .d button.d-big { min-height: 72px; min-width: 200px; font-size: 22px; font-weight: 800; border: 4px solid #f0b44c; box-shadow: 0 4px 0 #f0b44c; }
  .d-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; }
  .d-cell { margin: 0; text-align: center; background: #e6f4dc; border-radius: 12px; padding: 6px; }
  .d-cell svg { display: block; width: 100%; height: 220px; }
  .d-cell figcaption { font-size: 12px; color: #9a8467; }
  .d-story { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
  .d-frame { margin: 0; }
  .d-frame svg { display: block; width: 100%; height: auto; border-radius: 10px; }
  .d-frame figcaption { font-size: 12px; color: #9a8467; text-align: center; }
`;
document.head.append(style);

render(<Demo />, document.getElementById('scenes')!);
