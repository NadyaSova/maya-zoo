// Майя — героиня сцен. Плоский стиль, как у зверьков: заливка, обводка темнее заливки, без теней и градиентов.
// Внешность (SPEC.md, «Сцены с Майей»): круглое лицо, голубые глаза, светлые длинные волосы в косе,
// розовое худи, голубые леггинсы.
//
// Рисунок — группа <g> в своих координатах: ноги стоят на y = 0, середина x = 0, рост около 285.
// Майя смотрит вправо, вполоборота. Поза — набор углов (src/art/mayaRig.ts): позы можно смешивать для
// плавных переходов. Сцена ставит Майю через transform="translate(x y)".

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import {
  ANKLE_Y,
  BACK_SHOULDER_X,
  THIGH,
  bodyDrop,
  FOREARM,
  FRONT_SHOULDER_X,
  HIP_Y,
  ITEM_OFFSET,
  HOLD_SCALE,
  HOLD_SPOT,
  RIGS,
  SHOULDER_Y,
  UPPER_ARM,
  type Leg,
  type MayaPose,
  type MayaRig,
} from './mayaRig';

export { MAYA_POSES, RIGS, mixRig, type MayaPose, type MayaRig } from './mayaRig';

const SKIN = '#ffe2d0';
const SKIN_LINE = '#d69c7c';
const CHEEK = '#ff9fb0';
const HAIR = '#f7d97a';
const HAIR_DARK = '#ecc254';
const HAIR_LINE = '#c39433';
const HOODIE = '#f596bf';
const HOODIE_DARK = '#e97bab';
const HOODIE_LINE = '#c3578b';
const LEGGINGS = '#8fd3f7';
const LEGGINGS_LINE = '#4b93c4';
const SHOE = '#ffffff';
const SHOE_SOLE = '#f596bf';
const SHOE_LINE = '#a58c9a';
const IRIS = '#45a6ef';
const PUPIL = '#1e3a5c';
const MOUTH = '#d9506a';

/** smile — улыбается; joy — радуется: глаза дугами, рот открыт; worry — жалеет: брови домиком, рот грустный. */
export type MayaFace = 'smile' | 'joy' | 'worry';

export interface MayaProps {
  pose?: MayaPose;
  /** Готовые углы вместо позы — для плавных переходов между позами. */
  rig?: MayaRig;
  face?: MayaFace;
  /** Зверёк на руках: рисунок 200×200 (<AnimalArt pose="held">), середина клубка — в точке (100, 112). */
  held?: ComponentChildren;
  /** Где середина зверька на руках, в координатах корпуса (до наклона). По умолчанию — у груди (HOLD_SPOT). Сцена двигает её, когда Майя поднимает зверька с травы. */
  heldAt?: { x: number; y: number };
  /** Предмет в ближней руке (таблетка), с серединой в (0, 0). Остаётся прямым, как бы ни повернулась рука. */
  item?: ComponentChildren;
}

export function Maya({ pose = 'stand', rig, face = 'smile', held, heldAt = HOLD_SPOT, item }: MayaProps) {
  const r = rig ?? RIGS[pose];
  return (
    <g>
      <ellipse cx={6} cy={2} rx={46} ry={7} fill="#000000" opacity={0.14} />
      <g transform={`translate(0 ${bodyDrop(r) - r.lift})`}>
        <LegView x={-3} leg={r.backLeg} back />
        <LegView x={4} leg={r.frontLeg} />
        <g transform={`rotate(${r.bend} 0 ${HIP_Y})`}>
          <ArmView x={BACK_SHOULDER_X} arm={r.backArm} bend={r.bend} back />
          <Torso />
          <Head tilt={r.head} bend={r.bend} face={face} />
          {held && <g transform={`translate(${heldAt.x} ${heldAt.y}) scale(${HOLD_SCALE}) translate(-100 -112)`}>{held}</g>}
          <ArmView x={FRONT_SHOULDER_X} arm={r.frontArm} bend={r.bend} item={item} />
        </g>
      </g>
    </g>
  );
}

/** Майя отдельной картинкой — для демо-страницы и галереи. */
export function MayaPicture(props: MayaProps & { class?: string }) {
  const { class: className, ...rest } = props;
  return (
    <svg class={className} viewBox="-120 -300 260 312" role="img" aria-label="Майя">
      <Maya {...rest} />
    </svg>
  );
}

// --- Части ---

/** Нога в леггинсах и кроссовке: бедро вокруг тазобедренного сустава, голень вокруг колена. Кроссовок всегда ровно, носком вперёд (вправо). */
function LegView({ x, leg, back = false }: { x: number; leg: Leg; back?: boolean }) {
  const kneeY = HIP_Y + THIGH;
  const fill = back ? mixColor(LEGGINGS, LEGGINGS_LINE) : LEGGINGS;
  const a = ANKLE_Y;
  // Бедро и голень рисуются дважды: сначала обводка обеих частей, потом заливка — без шва на колене.
  const parts = (w: number, color: string, shoe: boolean) => (
    <g transform={`rotate(${-leg.hip} ${x} ${HIP_Y})`}>
      <line x1={x} y1={HIP_Y + 6} x2={x} y2={kneeY} stroke={color} stroke-width={w} stroke-linecap="round" />
      <g transform={`rotate(${leg.knee} ${x} ${kneeY})`}>
        <line x1={x} y1={kneeY} x2={x} y2={a} stroke={color} stroke-width={w} stroke-linecap="round" />
        {shoe && (
          <g transform={`rotate(${leg.hip - leg.knee} ${x} ${a})`} stroke-linejoin="round">
            <path
              d={`M${x - 11} ${a - 4} L${x + 6} ${a - 4} C${x + 18} ${a - 4} ${x + 25} ${a + 2} ${x + 25} ${a + 8} L${x + 25} ${a + 12} L${x - 12} ${a + 12} C${x - 13} ${a + 6} ${x - 13} ${a} ${x - 11} ${a - 4} Z`}
              fill={SHOE}
              stroke={SHOE_LINE}
              stroke-width={2.5}
            />
            <path d={`M${x - 12} ${a + 8} L${x + 25} ${a + 8}`} stroke={SHOE_SOLE} stroke-width={5} />
            <path d={`M${x - 12} ${a + 12} L${x + 25} ${a + 12}`} stroke={SHOE_LINE} stroke-width={2.5} stroke-linecap="round" />
          </g>
        )}
      </g>
    </g>
  );
  return (
    <g>
      {parts(26, LEGGINGS_LINE, false)}
      {parts(21, fill, true)}
    </g>
  );
}

/** Немного темнее: дальняя нога и рука — в тени, чтобы не сливались с ближними. */
function mixColor(a: string, b: string): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + ((pb[i] ?? v) - v) * 0.18).toString(16).padStart(2, '0')).join('');
}

/** Рука в рукаве худи. back — дальняя, за телом. Предмет в кисти держится прямо. */
function ArmView({ x, arm, bend, back = false, item }: { x: number; arm: { shoulder: number; elbow: number }; bend: number; back?: boolean; item?: ComponentChildren }) {
  const elbowY = SHOULDER_Y + UPPER_ARM;
  const wristY = elbowY + FOREARM;
  const sleeve = back ? mixColor(HOODIE, HOODIE_LINE) : HOODIE;
  // Рука и предплечье рисуются дважды: сначала обводка обеих частей, потом заливка — без шва на локте.
  const parts = (w: number, color: string) => (
    <g transform={`rotate(${-arm.shoulder} ${x} ${SHOULDER_Y})`}>
      <line x1={x} y1={SHOULDER_Y} x2={x} y2={elbowY} stroke={color} stroke-width={w} stroke-linecap="round" />
      <g transform={`rotate(${-arm.elbow} ${x} ${elbowY})`}>
        <line x1={x} y1={elbowY} x2={x} y2={wristY - 4} stroke={color} stroke-width={w} stroke-linecap="round" />
      </g>
    </g>
  );
  return (
    <g>
      {parts(23, HOODIE_LINE)}
      {parts(18, sleeve)}
      <g transform={`rotate(${-arm.shoulder} ${x} ${SHOULDER_Y})`}>
        <g transform={`rotate(${-arm.elbow} ${x} ${elbowY})`}>
          {/* Манжета и кисть. */}
          <line x1={x - 9} y1={wristY - 5} x2={x + 9} y2={wristY - 5} stroke={HOODIE_DARK} stroke-width={5} stroke-linecap="round" />
          <circle cx={x} cy={wristY + 4} r={8.5} fill={SKIN} stroke={SKIN_LINE} stroke-width={2.5} />
          {item && <g transform={`translate(${x} ${wristY + ITEM_OFFSET}) rotate(${arm.shoulder + arm.elbow - bend})`}>{item}</g>}
        </g>
      </g>
    </g>
  );
}

/**
 * Розовое худи в профиль, как ноги: спина слева, грудь справа. Капюшон лежит на спине горбиком,
 * карман-кенгуру виден спереди, шнурок — один, ближний. Резинка по низу.
 */
function Torso() {
  const y = SHOULDER_Y;
  const h = HIP_Y;
  return (
    <g stroke-linejoin="round">
      <path
        d={`M-8 ${y - 10} C-18 ${y - 9} -23 ${y - 2} -24 ${y + 10} L-26 ${h + 2} Q-26 ${h + 10} -18 ${h + 10} L22 ${h + 10} Q30 ${h + 10} 30 ${h + 2}
            L29 ${y + 30} C29 ${y + 12} 24 ${y - 6} 10 ${y - 10} Q0 ${y - 13} -8 ${y - 10} Z`}
        fill={HOODIE}
        stroke={HOODIE_LINE}
        stroke-width={3}
      />
      {/* Резинка по низу. */}
      <path d={`M-25 ${h + 1} L29 ${h + 1}`} stroke={HOODIE_DARK} stroke-width={6} />
      {/* Карман-кенгуру: спереди, вход в карман — дугой со стороны спины. */}
      <path
        d={`M28.5 ${h - 32} L8 ${h - 32} Q-2 ${h - 19} 4 ${h - 6} L29 ${h - 6}`}
        fill={HOODIE_DARK}
        stroke={HOODIE_LINE}
        stroke-width={2.2}
      />
      {/* Капюшон на спине. */}
      <path
        d={`M-4 ${y - 11} C-26 ${y - 15} -36 ${y + 4} -30 ${y + 24} C-24 ${y + 16} -14 ${y + 6} -2 ${y - 1} Z`}
        fill={HOODIE_DARK}
        stroke={HOODIE_LINE}
        stroke-width={2.5}
      />
      {/* Шнурок. */}
      <path d={`M16 ${y - 4} L19 ${y + 24}`} stroke="#ffffff" stroke-width={3} stroke-linecap="round" />
      <circle cx={19} cy={y + 26} r={2.6} fill="#ffffff" />
    </g>
  );
}

/** Центр лица и шея (точка, вокруг которой наклоняется голова). */
const FACE = { x: 6, y: -228, r: 42 };
const NECK = { x: 2, y: -184 };

/** Волнистый край чёлки справа налево: от правого виска (x + 43, y − 10) до левого (x − 44, y + 2). */
const FRINGE = (x: number, y: number) =>
  `C${x + 36} ${y - 24} ${x + 28} ${y - 28} ${x + 20} ${y - 24} C${x + 14} ${y - 34} ${x + 2} ${y - 36} ${x - 8} ${y - 26} ` +
  `C${x - 18} ${y - 32} ${x - 30} ${y - 26} ${x - 34} ${y - 12} C${x - 38} ${y - 8} ${x - 41} ${y - 3} ${x - 44} ${y + 2}`;

function Head({ tilt, bend, face }: { tilt: number; bend: number; face: MayaFace }) {
  const { x, y, r } = FACE;
  const clipId = `maya-hair-${useId()}`;
  // Коса висит вниз: поворачивается обратно на наклон корпуса и головы (не до конца — она тяжёлая, но не отвес).
  const braidRoot = { x: x - 34, y: y + 14 };
  return (
    <g transform={`rotate(${tilt} ${NECK.x} ${NECK.y})`}>
      {/* Волосы сзади: шире лица, больше видно со стороны затылка (Майя смотрит вправо). */}
      <ellipse cx={x - 6} cy={y - 4} rx={r + 7} ry={r + 6} fill={HAIR} stroke={HAIR_LINE} stroke-width={3} />
      <g transform={`rotate(${-(bend + tilt) * 0.85} ${braidRoot.x} ${braidRoot.y})`}>
        <Braid x={braidRoot.x} y={braidRoot.y} />
      </g>
      <circle cx={x} cy={y} r={r} fill={SKIN} stroke={SKIN_LINE} stroke-width={3} />
      {/* Чёлка: заливка обрезана по волосам сзади (без второй линии по макушке), обводка — только по волнистому
          краю над глазами. Справа, у лица, чёлка короче. */}
      <defs>
        <clipPath id={clipId}>
          <ellipse cx={x - 6} cy={y - 4} rx={r + 5.5} ry={r + 4.5} />
        </clipPath>
      </defs>
      <path d={`M${x - 50} ${y + 4} L${x - 50} ${y - 60} L${x + 50} ${y - 60} L${x + 50} ${y - 10} L${x + 43} ${y - 10} ${FRINGE(x, y)} Z`} fill={HAIR} clip-path={`url(#${clipId})`} />
      <path d={`M${x + 43} ${y - 10} ${FRINGE(x, y)}`} fill="none" stroke={HAIR_LINE} stroke-width={3} stroke-linecap="round" stroke-linejoin="round" />
      <path d={`M${x - 20} ${y - 44} Q${x - 10} ${y - 36} ${x - 8} ${y - 28} M${x + 14} ${y - 47} Q${x + 18} ${y - 36} ${x + 20} ${y - 26}`} fill="none" stroke={HAIR_DARK} stroke-width={2.5} stroke-linecap="round" />
      <Face face={face} />
    </g>
  );
}

/** Коса: звенья сверху вниз, розовая резинка и кисточка на конце. (x, y) — откуда растёт, за ухом. */
function Braid({ x, y }: { x: number; y: number }) {
  const links = [0, 15, 30, 45, 59];
  return (
    <g stroke-linejoin="round">
      {links.map((dy, i) => (
        <ellipse
          key={dy}
          cx={x + (i % 2 ? 2 : -2)}
          cy={y + dy + 8}
          rx={12 - i * 0.8}
          ry={10}
          transform={`rotate(${i % 2 ? -18 : 18} ${x} ${y + dy + 8})`}
          fill={HAIR}
          stroke={HAIR_LINE}
          stroke-width={2.5}
        />
      ))}
      <rect x={x - 7} y={y + 72} width={14} height={7} rx={3} fill={HOODIE} stroke={HOODIE_LINE} stroke-width={2} />
      <path
        d={`M${x - 6} ${y + 79} C${x - 12} ${y + 88} ${x - 8} ${y + 96} ${x} ${y + 100} C${x + 8} ${y + 96} ${x + 12} ${y + 88} ${x + 6} ${y + 79} Z`}
        fill={HAIR}
        stroke={HAIR_LINE}
        stroke-width={2.5}
      />
    </g>
  );
}

/** Где реснички на верхнем веке: угол от горизонтали, ближе к внешнему уголку глаза. */
const LASHES = [62, 38, 14];

/** Лицо: голубые глаза, румянец, носик, улыбка. Черты сдвинуты вправо — Майя смотрит вполоборота. */
function Face({ face }: { face: MayaFace }) {
  const { x, y } = FACE;
  const eyes = [x - 9, x + 21];
  const eyeY = y + 2;
  return (
    <g>
      <ellipse cx={x - 21} cy={y + 18} rx={8} ry={5} fill={CHEEK} opacity={0.6} />
      <ellipse cx={x + 33} cy={y + 18} rx={7} ry={5} fill={CHEEK} opacity={0.6} />
      {eyes.map((ex) =>
        face === 'joy' ? (
          <path key={ex} d={`M${ex - 7} ${eyeY + 2} Q${ex} ${eyeY - 8} ${ex + 7} ${eyeY + 2}`} fill="none" stroke={PUPIL} stroke-width={3.2} stroke-linecap="round" />
        ) : (
          <g key={ex}>
            <ellipse cx={ex} cy={eyeY} rx={7} ry={8.5} fill={IRIS} stroke={PUPIL} stroke-width={2} />
            <ellipse cx={ex + 0.5} cy={eyeY + 1} rx={3.6} ry={4.4} fill={PUPIL} />
            <circle cx={ex + 2.6} cy={eyeY - 3} r={2.4} fill="#ffffff" />
            <circle cx={ex - 2.4} cy={eyeY + 3.6} r={1.1} fill="#ffffff" opacity={0.85} />
            {/* Верхнее веко чуть толще и три реснички к внешнему уголку: у левого глаза — влево, у правого — вправо. */}
            <path d={`M${ex - 7} ${eyeY - 1} A7 8.5 0 0 1 ${ex + 7} ${eyeY - 1}`} fill="none" stroke={PUPIL} stroke-width={2.8} stroke-linecap="round" />
            {LASHES.map((a) => {
              const side = ex < x ? -1 : 1;
              const rad = (a * Math.PI) / 180;
              const cx = ex + side * 7 * Math.cos(rad);
              const cy = eyeY - 8.5 * Math.sin(rad);
              return (
                <path
                  key={a}
                  d={`M${cx} ${cy} l${side * 4.5 * Math.cos(rad - 0.35)} ${-4.5 * Math.sin(rad + 0.15)}`}
                  stroke={PUPIL}
                  stroke-width={1.8}
                  stroke-linecap="round"
                />
              );
            })}
          </g>
        ),
      )}
      {face === 'worry' && (
        <path d={`M${x - 18} ${y - 11} L${x - 5} ${y - 16} M${x + 30} ${y - 11} L${x + 17} ${y - 16}`} fill="none" stroke={HAIR_LINE} stroke-width={3} stroke-linecap="round" />
      )}
      <path d={`M${x + 8} ${y + 12} Q${x + 11} ${y + 15} ${x + 8} ${y + 17}`} fill="none" stroke={SKIN_LINE} stroke-width={2} stroke-linecap="round" />
      {face === 'joy' ? (
        <path d={`M${x - 1} ${y + 23} Q${x + 8} ${y + 36} ${x + 17} ${y + 23} Z`} fill={MOUTH} stroke={MOUTH} stroke-width={2} stroke-linejoin="round" />
      ) : face === 'worry' ? (
        <path d={`M${x + 2} ${y + 28} Q${x + 8} ${y + 23} ${x + 14} ${y + 28}`} fill="none" stroke={MOUTH} stroke-width={2.6} stroke-linecap="round" />
      ) : (
        <path d={`M${x} ${y + 24} Q${x + 8} ${y + 31} ${x + 16} ${y + 24}`} fill="none" stroke={MOUTH} stroke-width={2.6} stroke-linecap="round" />
      )}
    </g>
  );
}
