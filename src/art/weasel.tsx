// Ласка в SVG, в стиле хомяка (src/art/hamster.tsx; описание стиля — в maya-zoo-plan.md, шаг 10):
// большая круглая голова с маленькими круглыми ушами, длинное гибкое тело, короткие лапки, длинный хвост.
// Вид спереди с лёгким поворотом (мордочка чуть левее середины). Глаза — тёмные бусинки, как у хомяка.
// Раскраска = палитра + слои: светлая «манишка» от подбородка по груди и животу, кончик хвоста своего цвета
// (у белой зимней — чёрный, как у горностая).
// Больной: бледнее, полузакрытые грустные глаза, без румянца, грустный рот, капля пота.
//
// Точки, по которым сцены ставят ласку (нос и середина лежачей, низ стоящей), — в src/art/points.ts.

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Eye, Outlined, Paw, Shadow, SweatDrop, mix, paler, type ArtProps, type EyeKind } from './common';

interface WeaselPalette {
  body: string;
  /** Манишка: подбородок, горло, живот; и светлая мордочка вокруг носа. */
  belly: string;
  earInner: string;
  nose: string;
  /** Лапки. */
  paws: string;
  eye: string;
  cheek: string;
  outline: string;
  tail: string;
  /** Кончик хвоста. */
  tip: string;
}

/** Слои поверх основного рисунка. bib — светлая манишка (у белой ласки не нужна: она и так белая). */
type WeaselLayer = 'bib';

interface WeaselColoring {
  palette: WeaselPalette;
  layers: readonly WeaselLayer[];
}

const PINK = { earInner: '#f6b3ad', nose: '#f294a8', cheek: '#ff9a9a' };

/** Палитры по id раскраски из src/config/species.ts. Новая раскраска в конфиге без палитры здесь — ошибка сборки. */
export const WEASEL_COLORINGS: Record<ColoringId<'weasel'>, WeaselColoring> = {
  brown: {
    palette: {
      ...PINK,
      body: '#c3895a',
      belly: '#fff6ea',
      paws: '#c3895a',
      eye: '#2b1a12',
      outline: '#7d4c2a',
      tail: '#c3895a',
      tip: '#a9703f',
    },
    layers: ['bib'],
  },
  'winter-white': {
    palette: {
      ...PINK,
      body: '#fdfbf7',
      belly: '#ffffff',
      // Чуть кремовые: белые лапки на белой груди читаются как «00».
      paws: '#f1e9df',
      eye: '#2b1a12',
      outline: '#b3a596',
      tail: '#fdfbf7',
      tip: '#3b353d',
    },
    layers: [],
  },
};

const FALLBACK: WeaselColoring = WEASEL_COLORINGS.brown;

function sickPalette(p: WeaselPalette): WeaselPalette {
  return {
    body: paler(p.body),
    belly: paler(p.belly),
    earInner: paler(p.earInner),
    nose: paler(p.nose),
    paws: paler(p.paws),
    eye: p.eye,
    cheek: p.cheek,
    outline: paler(p.outline, true),
    tail: paler(p.tail),
    tip: paler(p.tip),
  };
}

export function Weasel({ coloring, sick, pose }: ArtProps) {
  const c = WEASEL_COLORINGS[coloring as ColoringId<'weasel'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  const look: Look = { p, sick, bib: c.layers.includes('bib'), clipId: `weasel-clip-${useId()}` };
  if (pose === 'lie') return <Lie {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: WeaselPalette;
  sick: boolean;
  bib: boolean;
  /** id для clipPath: на странице много ласок, id не должны совпадать. */
  clipId: string;
}

/** Части позы: уши (за головой), голова с телом (одна обводка), светлые места по силуэту. */
interface Figure {
  /** Уши: [x, y, r]. */
  ears: readonly (readonly [number, number, number])[];
  /** Голова и тело; рисуются несколько раз (обводка, заливка, обрезка), поэтому функция. */
  shape: () => ComponentChildren;
  /** Светлое снизу: живот у всех раскрасок, манишка — только со слоем bib. Обрезается по силуэту. */
  belly: () => ComponentChildren;
  bib: () => ComponentChildren;
}

/** Уши, силуэт с общей обводкой, живот и манишка по силуэту. */
function Silhouette({ look, fig }: { look: Look; fig: Figure }) {
  const { p, bib, clipId } = look;
  return (
    <>
      {fig.ears.map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r} fill={p.body} stroke={p.outline} stroke-width={3} />
          <circle cx={x} cy={y + 1} r={r * 0.55} fill={p.earInner} />
        </g>
      ))}
      <Outlined fill={p.body} stroke={p.outline} draw={fig.shape} />
      <defs>
        <clipPath id={clipId}>{fig.shape()}</clipPath>
      </defs>
      <g clip-path={`url(#${clipId})`} fill={p.belly}>
        {fig.belly()}
        {bib && fig.bib()}
      </g>
    </>
  );
}

// --- Позы ---

/** Стоит столбиком на задних лапах, как ласка, что высматривает: передние лапки у груди, хвост загибается вверх справа. */
function Stand(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [58, 57, 10.5],
      [138, 54, 9.5],
    ],
    shape: () => (
      <>
        <ellipse cx={100} cy={140} rx={33} ry={46} />
        <ellipse cx={98} cy={75} rx={46} ry={35} />
      </>
    ),
    belly: () => <ellipse cx={98} cy={150} rx={22} ry={30} />,
    // Манишка: нижняя половина мордочки от уголков рта и полоса по горлу и груди.
    bib: () => <path d="M54 96 Q76 88 94 92 Q114 88 142 94 Q134 114 120 122 Q126 150 118 184 L78 184 Q70 150 76 122 Q60 114 54 96 Z" />,
  };
  return (
    <g>
      <Shadow cx={104} cy={189} rx={54} />
      <Tail p={p} d="M126 176 C156 188 180 170 177 146" tip="M177 146 C175 130 168 121 158 118" />
      <Silhouette look={look} fig={fig} />
      <Hands p={p} x={98} y={126} />
      <Paw x={82} y={183} rx={12} ry={6.5} toes fill={p.paws} line={p.outline} />
      <Paw x={116} y={183} rx={12} ry={6.5} toes fill={p.paws} line={p.outline} />
      <Face p={p} sick={sick} place={{ x: 94, y: 86, scale: 1 }} eyes={sick ? 'sick' : 'open'} />
    </g>
  );
}

/**
 * Лежит, вытянувшись: длинное низкое тело с ровным низом, голова справа поднята, мордочкой к нам вполоборота
 * вправо; передние лапки под мордочкой, хвост загибается вверх над спиной.
 */
function Lie(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [122, 87, 8.5],
      [177, 86, 8],
    ],
    shape: () => (
      <>
        <path d="M44 160 C20 160 16 132 38 123 C66 113 108 117 134 110 C158 104 172 136 166 160 Z" />
        <ellipse cx={150} cy={106} rx={36} ry={30} />
      </>
    ),
    belly: () => <path d="M0 147 C40 141 80 153 120 150 L200 150 L200 170 L0 170 Z" />,
    // Манишка: подбородок и грудь, снизу сливается с животом.
    bib: () => <ellipse cx={152} cy={136} rx={32} ry={17} />,
  };
  return (
    <g>
      <Shadow cx={100} cy={164} rx={84} />
      <Tail p={p} d="M30 150 C8 149 3 122 18 110" tip="M18 110 C27 102 40 104 43 113" />
      <Silhouette look={look} fig={fig} />
      <Paw x={50} y={159} rx={10} ry={5} fill={p.paws} line={p.outline} />
      <Face p={p} sick={sick} place={{ x: 150, y: 116, scale: 0.85 }} eyes={sick ? 'sick' : 'open'} drop={[-40, -6]} />
      <Paw x={137} y={159} rx={10} ry={5} toes fill={p.paws} line={p.outline} />
      <Paw x={163} y={159} rx={10} ry={5} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

/**
 * Лежит на руках, вытянувшись: голова слева, длинное тело уходит вправо, хвост свисает с правого конца.
 * Лапки — как у лежачей: передние под мордочкой, задняя сзади. Глаза-дуги.
 */
function Held(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [48, 76, 9.5],
      [112, 76, 9],
    ],
    shape: () => (
      <>
        <path d="M62 136 C58 114 92 108 124 110 C152 112 178 118 178 136 C178 154 156 158 124 156 C94 154 66 156 62 136 Z" />
        <ellipse cx={80} cy={96} rx={40} ry={34} />
      </>
    ),
    belly: () => <path d="M0 147 C50 141 120 153 200 145 L200 170 L0 170 Z" />,
    // Манишка: пятно под подбородком.
    bib: () => <path d="M50 112 Q80 104 110 112 Q104 132 80 134 Q56 132 50 112 Z" />,
  };
  return (
    <g>
      <Tail p={p} d="M166 146 C180 152 184 168 178 182" tip="M178 182 C174 190 166 192 160 188" />
      <Silhouette look={look} fig={fig} />
      <Face p={p} sick={sick} place={{ x: 80, y: 104, scale: 0.9 }} eyes={sick ? 'sick' : 'happy'} />
      <Paw x={74} y={152} rx={10} ry={5} toes fill={p.paws} line={p.outline} />
      <Paw x={100} y={155} rx={10} ry={5} toes fill={p.paws} line={p.outline} />
      <Paw x={158} y={155} rx={10} ry={5} fill={p.paws} line={p.outline} />
    </g>
  );
}

// --- Части ---

/** Хвост — толстая линия с обводкой и круглыми концами; tip — кончик, продолжает d своим цветом. */
function Tail({ p, d, tip }: { p: WeaselPalette; d: string; tip: string }) {
  return (
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d={d} stroke={p.outline} stroke-width={19} />
      <path d={tip} stroke={p.outline} stroke-width={19} />
      <path d={d} stroke={p.tail} stroke-width={13} />
      <path d={tip} stroke={p.tip} stroke-width={13} />
    </g>
  );
}

/**
 * Передние лапки, поджатые у груди: (x, y) — между ними. Пальчики внизу, иначе на светлой груди лапки
 * читаются как «00» или вторые глаза.
 */
function Hands({ p, x, y }: { p: WeaselPalette; x: number; y: number }) {
  const edge = mix(p.paws, p.outline, 0.75);
  return (
    <g transform={`translate(${x} ${y})`}>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 6} 0) rotate(${side * 10})`}>
          <ellipse cx={0} cy={0} rx={6} ry={8.5} fill={p.paws} stroke={edge} stroke-width={2} />
          <path d="M-2.4 4.5 v3.6 M2.4 4.5 v3.6" stroke={edge} stroke-width={1.5} stroke-linecap="round" opacity={0.7} />
        </g>
      ))}
    </g>
  );
}

interface FaceProps {
  p: WeaselPalette;
  sick: boolean;
  /** (x, y) — нос, scale — размер относительно стоящей ласки. */
  place: { x: number; y: number; scale: number };
  eyes: EyeKind;
  /** Где капля пота у больной, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: светлая мордочка, щёчки, глаза-бусинки,
 * нос, рот «ω», усы.
 */
function Face({ p, sick, place, eyes, drop = [38, -30] }: FaceProps) {
  return (
    <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
      <ellipse cx={0} cy={5} rx={17} ry={11} fill={p.belly} />
      {/* Румянец только у здоровой. */}
      {!sick && (
        <>
          <ellipse cx={-30} cy={6} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
          <ellipse cx={30} cy={6} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
        </>
      )}
      <Eye x={-19} r={7} kind={eyes} color={p.eye} line={p.outline} />
      <Eye x={19} r={7} kind={eyes} color={p.eye} line={p.outline} />
      <ellipse cx={0} cy={0} rx={5.5} ry={4} fill={p.nose} />
      <ellipse cx={-1.6} cy={-1.3} rx={1.6} ry={1} fill="#ffffff" opacity={0.6} />
      {sick ? (
        <path d="M0 4 L0 7 M-5 11.5 Q0 7.5 5 11.5" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
      ) : (
        <path d="M0 4 L0 8 M-7 8 Q-3.5 12.5 0 8 Q3.5 12.5 7 8" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
      )}
      <path
        d="M-14 3 L-40 -2 M-14 7 L-41 9 M14 3 L40 -2 M14 7 L41 9"
        stroke={p.outline}
        stroke-width={1.4}
        stroke-linecap="round"
        opacity={0.6}
      />
      {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
    </g>
  );
}
