// Сцены с Майей (SPEC.md, «Сцены с Майей»): поп-ап поверх экрана на затемнённом фоне, 5–7 секунд.
// <Scene type animal bedLook onDone onCue />: в конце вызывает onDone. Нажатие — сразу последний кадр и закрытие.
//
// Что где в каждый момент, решает src/ui/sceneTimeline.ts (чистая функция от времени). Здесь — только
// рисунок кадра (<SceneStage>) и часы: requestAnimationFrame двигает время, Preact перерисовывает кадр.

import { useEffect, useRef, useState } from 'preact/hooks';
import { AnimalArt } from '../art/Animal';
import { Bed, BedSide } from '../art/bed';
import { Cube } from '../art/cube';
import { HEART_PATH } from '../art/heart';
import { Maya } from '../art/maya';
import { HOLD_SCALE } from '../art/mayaRig';
import { Medkit, Pill } from '../art/medkit';
import { ART_POINTS, HELD_CENTER } from '../art/points';
import { Star } from '../art/star';
import type { BedLook, PrizeKind } from '../config/prizes';
import { findColoring, isRare, type SpeciesId } from '../config/species';
import { ANIMAL_SCALE, GROUND, PRIZE_SCALE, PRIZE_SHAPE, SCENE_CUE, SCENE_DURATION, STAGE, sceneFrame, type SceneFrame, type SceneType } from './sceneTimeline';

export type { SceneType } from './sceneTimeline';

export interface SceneAnimal {
  species: SpeciesId;
  coloring: string;
  /** Кубический (лечат кубического зверька). */
  blocky?: boolean;
}

interface SceneProps {
  type: SceneType;
  /** Зверёк сцены: новый (adopt) или больной (heal). Для medicine не нужен. */
  animal?: SceneAnimal | null;
  /** Вид лежанки в сцене приза (bed). */
  bedLook?: BedLook;
  onDone: () => void;
  /** Главный момент сцены (SCENE_CUE) — для звука. Один раз; при промотке — сразу. */
  onCue?: () => void;
  /** Замедление для демо-страницы: 1 — как в приложении, 4 — вчетверо медленнее. */
  slow?: number;
}

/** Сколько показывать последний кадр после нажатия, прежде чем закрыть, мс. */
const SKIP_CLOSE_MS = 250;

export function Scene({ type, animal = null, bedLook = 'royal', onDone, onCue, slow = 1 }: SceneProps) {
  const duration = SCENE_DURATION[type];
  const [t, setT] = useState(0);
  const done = useRef(false);
  const cued = useRef(false);
  const doneCb = useRef(onDone);
  doneCb.current = onDone;
  const cueCb = useRef(onCue);
  cueCb.current = onCue;

  const cue = () => {
    if (cued.current) return;
    cued.current = true;
    cueCb.current?.();
  };

  const finish = () => {
    if (done.current) return;
    done.current = true;
    doneCb.current();
  };

  useEffect(() => {
    let start: number | null = null;
    let frame = 0;
    const tick = (now: number) => {
      start ??= now;
      const elapsed = (now - start) / slow;
      setT(elapsed);
      if (elapsed >= SCENE_CUE[type]) cue();
      if (elapsed >= duration) finish();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [type, duration, slow]);

  const skip = () => {
    if (done.current) return;
    setT(duration);
    cue();
    setTimeout(finish, SKIP_CLOSE_MS);
  };

  const rare = animal ? isRare(findColoring(animal.species, animal.coloring)?.rarity) : false;
  const f = sceneFrame(type, t, { rare, species: animal?.species });

  return (
    <div class="scene-backdrop" onPointerDown={skip}>
      <div class="scene-card" role="dialog" aria-modal="true" aria-label={SCENE_TITLE[type]}>
        <SceneStage frame={f} animal={animal} bedLook={bedLook} />
      </div>
    </div>
  );
}

const SCENE_TITLE: Record<SceneType, string> = { adopt: 'Новый друг', medicine: 'Лекарство', heal: 'Лечение', bed: 'Лежанка', cube: 'Волшебный куб' };

/** Один кадр сцены — SVG STAGE.width × STAGE.height. Отдельно от часов: демо-страница рисует раскадровку. */
export function SceneStage({ frame: f, animal, bedLook = 'royal' }: { frame: SceneFrame; animal: SceneAnimal | null; bedLook?: BedLook }) {
  return (
    <svg class="scene-stage" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}>
      {f.evening ? <EveningBackdrop clear={f.evening.clear} /> : <Backdrop />}
      {f.medkit && (
        <g transform={`translate(${f.medkit.x} ${GROUND})`}>
          <Medkit lid={f.medkit.lid} />
        </g>
      )}
      {f.prize && <GroundPrize {...f.prize} bedLook={bedLook} />}
      {f.animal && animal && <GroundAnimal {...f.animal} animal={animal} s={f.animalScale} />}
      <g transform={`translate(${f.maya.x} ${GROUND})`}>
        <Maya
          rig={f.maya.rig}
          face={f.maya.face}
          item={f.maya.pill ? <Pill /> : undefined}
          held={
            f.maya.held && f.maya.carries ? (
              <HeldPrize kind={f.maya.carries} bend={f.maya.rig.bend} bedLook={bedLook} />
            ) : f.maya.held && animal ? (
              <HeldAnimal animal={animal} sick={f.maya.heldSick} scale={f.animalScale / ANIMAL_SCALE} />
            ) : undefined
          }
          heldAt={f.maya.held ?? undefined}
        />
      </g>
      {f.flyingPill && f.flyingPill.opacity > 0 && (
        <g transform={`translate(${f.flyingPill.x} ${f.flyingPill.y}) scale(${f.flyingPill.scale})`} opacity={f.flyingPill.opacity}>
          <Pill />
        </g>
      )}
      {f.evening && <Rain {...f.evening} />}
      {f.sparkles && <Sparkles {...f.sparkles} />}
      {f.hearts && <Hearts {...f.hearts} />}
      {f.star && <RareStar {...f.star} />}
      {f.plusOne && <PlusOne {...f.plusOne} />}
    </svg>
  );
}

/** Небо, дальние холмы, трава. Плоско, в цветах вольера. */
function Backdrop() {
  return (
    <g>
      <rect width={STAGE.width} height={STAGE.height} fill="#dff3ff" />
      <circle cx={92} cy={70} r={30} fill="#fff4b8" />
      <g fill="#ffffff" opacity={0.9}>
        <ellipse cx={420} cy={70} rx={46} ry={16} />
        <ellipse cx={452} cy={58} rx={30} ry={16} />
        <ellipse cx={230} cy={110} rx={34} ry={11} />
      </g>
      <path d={`M0 ${GROUND - 70} Q160 ${GROUND - 120} 330 ${GROUND - 78} T640 ${GROUND - 90} V${STAGE.height} H0 Z`} fill="#b6e39d" />
      <rect y={GROUND - 30} width={STAGE.width} height={STAGE.height - GROUND + 30} fill="#a8dc8c" />
      <rect y={GROUND + 14} width={STAGE.width} height={STAGE.height - GROUND} fill="#93d07a" />
      <g stroke="#5aa548" stroke-width={3} stroke-linecap="round" fill="none">
        {[40, 180, 300, 560, 610].map((x) => (
          <path key={x} d={`M${x} ${GROUND + 26} l-6 -12 M${x + 4} ${GROUND + 26} l0 -15 M${x + 8} ${GROUND + 26} l6 -12`} />
        ))}
      </g>
    </g>
  );
}

/** Звёзды вечернего неба: x, y, радиус. */
const STARS = [
  [48, 52, 2.4], [150, 34, 1.8], [214, 88, 2.2], [292, 44, 2.6], [352, 104, 1.8], [420, 30, 2], [604, 118, 2.2], [92, 128, 1.8],
] as const;

/** Сумрачный вечер: тучи, голое дерево, тёмная мокрая трава, лужи. clear 0..1 — тучи расходятся, видны луна и звёзды. */
function EveningBackdrop({ clear }: { clear: number }) {
  return (
    <g>
      <rect width={STAGE.width} height={STAGE.height} fill="#6f7c9c" />
      <rect y={GROUND - 170} width={STAGE.width} height={150} fill="#8b91ad" />
      {/* Распогодилось: небо синее и чище. */}
      <rect width={STAGE.width} height={STAGE.height} fill="#5b76b4" opacity={clear * 0.75} />
      <g opacity={clear}>
        <circle cx={92} cy={70} r={42} fill="#fff4b8" opacity={0.25} />
        <circle cx={92} cy={70} r={28} fill="#fff4b8" />
        {STARS.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#fffbe0" />
        ))}
      </g>
      <path d={`M0 ${GROUND - 70} Q160 ${GROUND - 120} 330 ${GROUND - 78} T640 ${GROUND - 90} V${STAGE.height} H0 Z`} fill="#5f7f74" />
      {/* Голое дерево на холме. */}
      <g transform={`translate(196 ${GROUND - 34})`} fill="none" stroke="#4a4654" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 0 C4 -40 -4 -70 2 -108" stroke-width={13} />
        <path d="M1 -62 C-14 -84 -32 -92 -48 -118 M2 -84 C16 -104 34 -108 48 -134 M2 -106 C0 -124 -10 -138 -12 -156" stroke-width={7} />
        <path d="M-29 -94 C-42 -96 -52 -94 -62 -98 M28 -110 C40 -108 50 -110 60 -106 M-6 -132 C2 -142 8 -148 10 -160" stroke-width={4} />
      </g>
      <rect y={GROUND - 30} width={STAGE.width} height={STAGE.height - GROUND + 30} fill="#5d8a6c" />
      <rect y={GROUND + 14} width={STAGE.width} height={STAGE.height - GROUND} fill="#4d785d" />
      <g fill="#8fa9c4" stroke="#7690b0" stroke-width={2}>
        <ellipse cx={562} cy={GROUND + 8} rx={46} ry={7} />
        <ellipse cx={250} cy={GROUND + 30} rx={58} ry={8} />
      </g>
      <g stroke="#36604a" stroke-width={3} stroke-linecap="round" fill="none">
        {[40, 150, 350, 500, 610].map((x) => (
          <path key={x} d={`M${x} ${GROUND + 30} l-9 -8 M${x + 4} ${GROUND + 30} l-3 -13 M${x + 8} ${GROUND + 30} l8 -7`} />
        ))}
      </g>
      {/* Тучи расходятся в стороны и тают. */}
      <g opacity={1 - clear}>
        <g transform={`translate(${-90 * clear} 0)`} fill="#4f5975">
          <ellipse cx={70} cy={36} rx={110} ry={34} />
          <ellipse cx={170} cy={24} rx={96} ry={36} />
          <ellipse cx={130} cy={58} rx={70} ry={20} fill="#5c6785" />
        </g>
        <g transform={`translate(${90 * clear} 0)`} fill="#4f5975">
          <ellipse cx={340} cy={22} rx={120} ry={32} />
          <ellipse cx={470} cy={34} rx={110} ry={36} />
          <ellipse cx={600} cy={24} rx={90} ry={40} />
          <ellipse cx={420} cy={60} rx={76} ry={18} fill="#5c6785" />
        </g>
      </g>
    </g>
  );
}

/** Сколько капель и за сколько мс капля пролетает сцену. */
const DROPS = 60;
const DROP_MS = 900;

/** Дробь 0..1 для капли i: на вид случайная, но всегда одна и та же. */
function scatter(i: number, salt: number): number {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Дождь и сумрак поверх зверька и Майи: когда распогоживается, дождь редеет, а сумрак светлеет. */
function Rain({ clear, fall }: { clear: number; fall: number }) {
  return (
    <g>
      <rect width={STAGE.width} height={STAGE.height} fill="#2c3a66" opacity={0.2 * (1 - clear)} />
      <g stroke="#cfe0f5" stroke-width={2} stroke-linecap="round" opacity={0.65 * (1 - clear)}>
        {Array.from({ length: DROPS }, (_, i) => {
          // Капли раскиданы без случайности: кадр зависит только от времени.
          const y = (((scatter(i, 1) + fall / DROP_MS) % 1) * (STAGE.height + 40)) - 30;
          const x = scatter(i, 2) * (STAGE.width + 80) - y * 0.16;
          return <path key={i} d={`M${x} ${y} l-3 18`} />;
        })}
      </g>
    </g>
  );
}

/** Зверёк на руках у Майи: Майя держит хомяка, зверёк другого вида крупнее в scale раз (вокруг середины клубка). */
function HeldAnimal({ animal, sick, scale }: { animal: SceneAnimal; sick: boolean; scale: number }) {
  const { x, y } = HELD_CENTER;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) translate(${-x} ${-y})`}>
      <AnimalArt {...animal} pose="held" sick={sick} />
    </g>
  );
}

/**
 * Приз на руках у Майи; лежанка — вид сбоку. Рука кладёт «зверька» в координатах 200×200 серединой (HELD_CENTER) в точку heldAt,
 * в масштабе HOLD_SCALE; приз — точкой grip туда же, в масштабе сцены. Наклон корпуса отменяется: приз
 * несут ровно, и на траву он встаёт ровно.
 */
function HeldPrize({ kind, bend, bedLook }: { kind: PrizeKind; bend: number; bedLook: BedLook }) {
  const { x, y } = HELD_CENTER;
  const { grip } = PRIZE_SHAPE[kind];
  return (
    <g transform={`translate(${x} ${y}) rotate(${-bend}) scale(${PRIZE_SCALE / HOLD_SCALE}) translate(${-grip.x} ${-grip.y})`}>
      {kind === 'cube' ? <Cube shadow={false} /> : <BedSide look={bedLook} />}
    </g>
  );
}

/** Приз на траве: дно на GROUND. Примятый — чуть ниже и шире. */
function GroundPrize({ kind, x, squish, lit, bedLook }: NonNullable<SceneFrame['prize']> & { bedLook: BedLook }) {
  const sx = PRIZE_SCALE * (1 + 0.04 * squish);
  const sy = PRIZE_SCALE * (1 - 0.09 * squish);
  return (
    <g transform={`translate(${x} ${GROUND}) scale(${sx} ${sy}) translate(0 ${-PRIZE_SHAPE[kind].base})`}>
      {kind === 'cube' ? <Cube lit={lit} /> : <Bed look={bedLook} />}
    </g>
  );
}

function GroundAnimal({ x, pose, sick, hop, animal, s }: NonNullable<SceneFrame['animal']> & { animal: SceneAnimal; s: number }) {
  const pts = ART_POINTS[animal.species];
  // Лежачий — мордочкой к Майе (рисунок развёрнут), стоящий — как в вольере.
  const transform =
    pose === 'lie'
      ? `translate(${x} ${GROUND}) scale(${-s} ${s}) translate(-100 ${-pts.lieBottom})`
      : `translate(${x} ${GROUND - hop}) scale(${s}) translate(-100 ${-pts.standBottom})`;
  return (
    <g transform={transform}>
      <AnimalArt {...animal} pose={pose} sick={sick} />
    </g>
  );
}

/** Четырёхконечная звёздочка-искорка с серединой в (0, 0), радиус r. */
function sparkPath(r: number): string {
  const q = r * 0.28;
  return `M0 ${-r} Q${q} ${-q} ${r} 0 Q${q} ${q} 0 ${r} Q${-q} ${q} ${-r} 0 Q${-q} ${-q} 0 ${-r} Z`;
}

/** Искорки разлетаются кольцом и гаснут. */
function Sparkles({ x, y, k }: { x: number; y: number; k: number }) {
  const n = 8;
  const radius = 24 + 62 * k;
  const size = 14 * Math.sin(Math.PI * Math.min(k * 1.3, 1));
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + k * 0.8;
        return (
          <path
            key={i}
            transform={`translate(${x + Math.cos(a) * radius} ${y + Math.sin(a) * radius * 0.75})`}
            d={sparkPath(Math.max(size * (i % 2 ? 0.7 : 1), 0.01))}
            fill={i % 2 ? '#ffffff' : '#ffe066'}
            stroke="#f0b400"
            stroke-width={1.2}
          />
        );
      })}
    </g>
  );
}

/** Три сердечка всплывают и тают. */
function Hearts({ x, y, k }: { x: number; y: number; k: number }) {
  const hearts = [
    { dx: -26, delay: 0, s: 1.3 },
    { dx: 22, delay: 0.2, s: 1 },
    { dx: -2, delay: 0.4, s: 1.6 },
  ];
  return (
    <g>
      {hearts.map(({ dx, delay, s }, i) => {
        const h = Math.min(Math.max((k - delay) / 0.6, 0), 1);
        if (h <= 0) return null;
        return (
          <path
            key={i}
            transform={`translate(${x + dx + Math.sin(h * 6) * 4} ${y - h * 60}) scale(${s})`}
            d={HEART_PATH}
            fill="#ff6f91"
            stroke="#d94a72"
            stroke-width={1.2}
            opacity={h < 0.7 ? 1 : (1 - h) / 0.3}
          />
        );
      })}
    </g>
  );
}

/** Золотая звёздочка и «Редкий!»: звёздочка вырастает с поворотом и чуть перескакивает размер. */
function RareStar({ x, y, k }: { x: number; y: number; k: number }) {
  const grow = k < 0.7 ? (k / 0.7) * 1.2 : 1.2 - ((k - 0.7) / 0.3) * 0.2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`rotate(${(1 - k) * -90}) scale(${grow})`}>
        <Star />
      </g>
      <text
        x={40}
        y={12}
        opacity={Math.min(k * 2, 1)}
        font-size={34}
        font-weight={800}
        fill="#ffc21a"
        stroke="#8a5a00"
        stroke-width={5}
        paint-order="stroke"
        font-family="system-ui, sans-serif"
      >
        Редкий!
      </text>
    </g>
  );
}

/** Значок аптечки в углу сцены и «+1» над ним. */
function PlusOne({ x, y, k }: { x: number; y: number; k: number }) {
  const bump = 1 + Math.sin(Math.PI * k) * 0.25;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`scale(${0.42 * bump}) translate(0 42)`}>
        <Medkit />
      </g>
      <text
        x={-36}
        y={30 - k * 8}
        text-anchor="end"
        opacity={Math.min(k * 3, 1)}
        font-size={44}
        font-weight={800}
        fill="#ffffff"
        stroke="#c23e48"
        stroke-width={5}
        paint-order="stroke"
        font-family="system-ui, sans-serif"
      >
        +1
      </text>
    </g>
  );
}
