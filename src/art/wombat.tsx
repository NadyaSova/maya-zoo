// Вомбат в SVG, в стиле хомяка (src/art/hamster.tsx; описание стиля — в maya-zoo-plan.md, шаг 10):
// плотный, почти квадратный, широкая голова с маленькими округлыми ушами, короткие толстые лапы,
// большой круглый нос. Вид спереди с лёгким поворотом (мордочка чуть левее середины). Глаза — бусинки.
// Нос тёмный, а не розовый, как у остальных: большой розовый нос читается как пятачок.
// Раскраска = палитра: коричневый и серый отличаются цветом шерсти. Редкой раскраски нет.
// Больной: бледнее, полузакрытые грустные глаза, без румянца, грустный рот, капля пота.
//
// Точки, по которым сцены ставят вомбата (нос и середина лежачего, низ стоящего), — в src/art/points.ts.

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Eye, Outlined, Paw, Shadow, SweatDrop, paler, type ArtProps, type EyeKind } from './common';

interface WombatPalette {
  body: string;
  /** Светлая грудка, живот и мордочка вокруг носа. */
  belly: string;
  earInner: string;
  /** Большой нос — тёмный. */
  nose: string;
  /** Лапы — чуть темнее шерсти. */
  paws: string;
  eye: string;
  cheek: string;
  outline: string;
}

interface WombatColoring {
  palette: WombatPalette;
}

const PINK = { earInner: '#f6b3ad', cheek: '#ff9a9a' };

/** Палитры по id раскраски из src/config/species.ts. Новая раскраска в конфиге без палитры здесь — ошибка сборки. */
export const WOMBAT_COLORINGS: Record<ColoringId<'wombat'>, WombatColoring> = {
  brown: {
    palette: {
      ...PINK,
      body: '#ad7444',
      belly: '#ebcfab',
      nose: '#4e3226',
      paws: '#955e33',
      eye: '#2b1a12',
      outline: '#663c1c',
    },
  },
  gray: {
    palette: {
      ...PINK,
      body: '#a4a8ad',
      belly: '#dadde1',
      nose: '#44474c',
      paws: '#8d9197',
      eye: '#2b1a12',
      outline: '#5e6369',
    },
  },
};

const FALLBACK: WombatColoring = WOMBAT_COLORINGS.brown;

function sickPalette(p: WombatPalette): WombatPalette {
  return {
    body: paler(p.body),
    belly: paler(p.belly),
    earInner: paler(p.earInner),
    nose: paler(p.nose),
    paws: paler(p.paws),
    eye: p.eye,
    cheek: p.cheek,
    outline: paler(p.outline, true),
  };
}

export function Wombat({ coloring, sick, pose }: ArtProps) {
  const c = WOMBAT_COLORINGS[coloring as ColoringId<'wombat'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  const look: Look = { p, sick, clipId: `wombat-clip-${useId()}` };
  if (pose === 'lie') return <Lie {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: WombatPalette;
  sick: boolean;
  /** id для clipPath: на странице много вомбатов, id не должны совпадать. */
  clipId: string;
}

/** Ухо-овал: центр, полуоси, наклон в градусах (минус — влево). */
type EarPlace = readonly [x: number, y: number, rx: number, ry: number, tilt: number];

/** Части позы: уши (за головой), голова с телом (одна обводка), светлое снизу по силуэту. */
interface Figure {
  ears: readonly EarPlace[];
  /** Голова и тело; рисуются несколько раз (обводка, заливка, обрезка), поэтому функция. */
  shape: () => ComponentChildren;
  /** Светлая грудка или живот; обрезается по силуэту. */
  belly: () => ComponentChildren;
}

/** Уши, силуэт с общей обводкой, светлое пятно по силуэту. */
function Silhouette({ look, fig }: { look: Look; fig: Figure }) {
  const { p, clipId } = look;
  return (
    <>
      {fig.ears.map(([x, y, rx, ry, tilt]) => (
        <g key={`${x}-${y}`} transform={`rotate(${tilt} ${x} ${y})`}>
          <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={p.body} stroke={p.outline} stroke-width={3} />
          <ellipse cx={x} cy={y + 1.5} rx={rx * 0.5} ry={ry * 0.55} fill={p.earInner} />
        </g>
      ))}
      <Outlined fill={p.body} stroke={p.outline} draw={fig.shape} />
      <defs>
        <clipPath id={clipId}>{fig.shape()}</clipPath>
      </defs>
      <g clip-path={`url(#${clipId})`} fill={p.belly}>
        {fig.belly()}
      </g>
    </>
  );
}

// --- Позы ---

/** Стоит мордочкой к нам: широкая голова на квадратном теле, толстые лапы внизу. */
function Stand(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [60, 50, 11, 14, -28],
      [137, 51, 10, 13, 28],
    ],
    shape: () => (
      <>
        <rect x={42} y={92} width={116} height={94} rx={38} />
        <ellipse cx={98} cy={84} rx={56} ry={43} />
      </>
    ),
    belly: () => <ellipse cx={99} cy={156} rx={34} ry={28} />,
  };
  return (
    <g>
      <Shadow cx={100} cy={189} rx={62} />
      <Silhouette look={look} fig={fig} />
      <Paw x={70} y={182} rx={17} ry={8} toes fill={p.paws} line={p.outline} />
      <Paw x={128} y={182} rx={17} ry={8} toes fill={p.paws} line={p.outline} />
      <Face p={p} sick={sick} place={{ x: 94, y: 98, scale: 1 }} eyes={sick ? 'sick' : 'open'} />
    </g>
  );
}

/**
 * Лежит «буханкой», мордочкой к нам вполоборота вправо: почти прямоугольное тело с ровным низом,
 * широкая голова справа, передние лапы под мордочкой, задняя — сзади.
 */
function Lie(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [122, 82, 9.5, 12, -30],
      [172, 80, 9, 11.5, 30],
    ],
    shape: () => (
      <>
        <path d="M40 160 C22 160 19 138 22 122 C25 104 44 95 72 94 C100 93 124 94 140 100 C162 108 172 134 168 160 Z" />
        <ellipse cx={146} cy={109} rx={41} ry={33} />
      </>
    ),
    belly: () => <path d="M0 146 C40 140 80 152 120 150 L200 150 L200 170 L0 170 Z" />,
  };
  return (
    <g>
      <Shadow cx={98} cy={164} rx={84} />
      <Silhouette look={look} fig={fig} />
      <Paw x={46} y={159} rx={12} ry={5.5} fill={p.paws} line={p.outline} />
      <Face p={p} sick={sick} place={{ x: 146, y: 118, scale: 0.85 }} eyes={sick ? 'sick' : 'open'} drop={[-42, -8]} />
      <Paw x={130} y={159} rx={12} ry={5.5} toes fill={p.paws} line={p.outline} />
      <Paw x={162} y={159} rx={12} ry={5.5} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

/** Свернулся на руках: голова на широком круглом теле, лапы поджаты снизу, глаза-дуги. */
function Held(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [60, 64, 10, 13, -28],
      [128, 65, 9.5, 12.5, 28],
    ],
    shape: () => (
      <>
        <ellipse cx={104} cy={128} rx={62} ry={44} />
        <ellipse cx={94} cy={96} rx={50} ry={39} />
      </>
    ),
    belly: () => <ellipse cx={108} cy={164} rx={46} ry={18} />,
  };
  return (
    <g>
      <Silhouette look={look} fig={fig} />
      <Face p={p} sick={sick} place={{ x: 94, y: 108, scale: 0.9 }} eyes={sick ? 'sick' : 'happy'} />
      <Paw x={84} y={167} rx={13} ry={6.5} toes fill={p.paws} line={p.outline} />
      <Paw x={124} y={168} rx={13} ry={6.5} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

// --- Части ---

interface FaceProps {
  p: WombatPalette;
  sick: boolean;
  /** (x, y) — середина носа, scale — размер относительно стоящего вомбата. */
  place: { x: number; y: number; scale: number };
  eyes: EyeKind;
  /** Где капля пота у больного, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: светлая мордочка, щёчки, глаза-бусинки,
 * большой нос, рот «ω», короткие усы.
 */
function Face({ p, sick, place, eyes, drop = [40, -30] }: FaceProps) {
  return (
    <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
      <ellipse cx={0} cy={5} rx={24} ry={15} fill={p.belly} />
      {/* Румянец только у здорового. */}
      {!sick && (
        <>
          <ellipse cx={-32} cy={7} rx={9} ry={6} fill={p.cheek} opacity={0.55} />
          <ellipse cx={32} cy={7} rx={9} ry={6} fill={p.cheek} opacity={0.55} />
        </>
      )}
      <Eye x={-21} y={-16} r={6.5} kind={eyes} color={p.eye} line={p.outline} />
      <Eye x={21} y={-16} r={6.5} kind={eyes} color={p.eye} line={p.outline} />
      {/* Нос широкий, сверху почти прямой, снизу круглый. */}
      <path d="M-11 -2 Q-11 -7 -5 -7 L5 -7 Q11 -7 11 -2 Q11 6 0 7.5 Q-11 6 -11 -2 Z" fill={p.nose} />
      <ellipse cx={-4} cy={-3.5} rx={3} ry={1.5} fill="#ffffff" opacity={0.5} />
      {sick ? (
        <path d="M0 7.5 L0 10 M-5 15 Q0 11 5 15" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
      ) : (
        <path d="M0 7.5 L0 10.5 M-7 10.5 Q-3.5 15 0 10.5 Q3.5 15 7 10.5" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
      )}
      <path d="M-16 4 L-36 1 M-16 8 L-35 10 M16 4 L36 1 M16 8 L35 10" stroke={p.outline} stroke-width={1.4} stroke-linecap="round" opacity={0.55} />
      {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
    </g>
  );
}
