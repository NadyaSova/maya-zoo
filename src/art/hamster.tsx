// Хомяк в SVG: круглый, мультяшный, вид спереди с лёгким поворотом (мордочка чуть левее середины).
// Рисунок собран из слоёв с цветами палитры. Раскраска = палитра + дополнительные слои (серый треугольник).
// Больной: бледнее, полузакрытые грустные глаза, без румянца, капля пота.

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Outlined, SweatDrop, mix, paler, type ArtProps } from './common';

interface HamsterPalette {
  body: string;
  belly: string;
  /** Внешняя сторона ушей. */
  ear: string;
  earInner: string;
  nose: string;
  /** Лапки. */
  paws: string;
  eye: string;
  cheek: string;
  outline: string;
  /** Цвет пятна-слоя (серый треугольник). */
  mark: string;
  /** Цвет пятна у больного, если обычное «бледнее» делает его неразличимым на бледном теле. */
  sickMark?: string;
}

/** Дополнительные слои поверх основного рисунка. triangle — серый треугольник от носа к ушам. */
type HamsterLayer = 'triangle';

interface HamsterColoring {
  palette: HamsterPalette;
  layers: readonly HamsterLayer[];
}

const PINK = { earInner: '#f6b3ad', nose: '#f294a8', paws: '#f8c6bb', cheek: '#ff9a9a' };

/** Палитры по id раскраски из src/config/species.ts. Новая раскраска в конфиге без палитры здесь — ошибка сборки. */
export const HAMSTER_COLORINGS: Record<ColoringId<'hamster'>, HamsterColoring> = {
  ginger: {
    palette: { ...PINK, body: '#f2a65a', belly: '#fff3df', ear: '#e08b42', eye: '#2b1a12', outline: '#a45f28', mark: '#f2a65a' },
    layers: [],
  },
  white: {
    palette: { ...PINK, body: '#fdfbf7', belly: '#ffffff', ear: '#f1e9df', eye: '#2b1a12', outline: '#b3a596', mark: '#fdfbf7' },
    layers: [],
  },
  'gray-triangle': {
    palette: { ...PINK, body: '#fdfbf7', belly: '#ffffff', ear: '#ffffff', eye: '#2b1a12', outline: '#b3a596', mark: '#d6d4da', sickMark: '#c5c8ce' },
    layers: ['triangle'],
  },
};

const FALLBACK: HamsterColoring = HAMSTER_COLORINGS.ginger;

function sickPalette(p: HamsterPalette): HamsterPalette {
  return {
    body: paler(p.body),
    belly: paler(p.belly),
    ear: paler(p.ear),
    earInner: paler(p.earInner),
    nose: paler(p.nose),
    paws: paler(p.paws),
    eye: p.eye,
    cheek: p.cheek,
    outline: paler(p.outline, true),
    mark: p.sickMark ?? paler(p.mark),
  };
}

/**
 * Варианты лежачей позы, пока выбираем: side — вытянулся, вид сбоку; loaf — пухлый «хлебушек», мордочкой к нам.
 * Приложение берёт LIE_VARIANT; страница review.html показывает оба.
 */
export type LieVariant = 'side' | 'loaf';
const LIE_VARIANT: LieVariant = 'loaf';

export function Hamster({ coloring, sick, pose, lieVariant = LIE_VARIANT }: ArtProps & { lieVariant?: LieVariant }) {
  const c = HAMSTER_COLORINGS[coloring as ColoringId<'hamster'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  const clipId = `hamster-clip-${useId()}`;
  const look: Look = { p, sick, triangle: c.layers.includes('triangle'), clipId };
  if (pose === 'lie') return lieVariant === 'side' ? <LieSide {...look} /> : <LieLoaf {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: HamsterPalette;
  sick: boolean;
  triangle: boolean;
  /** id для clipPath: на странице много хомяков, id не должны совпадать. */
  clipId: string;
}

/** Где мордочка: (x, y) — нос, scale — размер относительно стоящего хомяка. */
interface FacePlace {
  x: number;
  y: number;
  scale: number;
}

/** Левое и правое ухо: центр и радиус. */
type Ears = readonly [EarPlace, EarPlace];

interface EarPlace {
  x: number;
  y: number;
  r: number;
}

// --- Позы ---

/** Сидит столбиком: голова и толстое тело грушей, передние лапки у груди. */
function Stand({ p, sick, triangle, clipId }: Look) {
  const face = { x: 94, y: 100, scale: 1 };
  const ears: Ears = [
    { x: 64, y: 52, r: 15 },
    { x: 134, y: 48, r: 13.5 },
  ];
  const head = () => <ellipse cx={100} cy={84} rx={50} ry={44} />;
  return (
    <g>
      <Shadow cx={100} cy={188} rx={56} />
      <Ear p={p} {...ears[0]} />
      <Ear p={p} {...ears[1]} />
      <Outlined
        fill={p.body}
        stroke={p.outline}
        draw={() => (
          <>
            <ellipse cx={100} cy={132} rx={60} ry={52} />
            {head()}
          </>
        )}
      />
      <ellipse cx={96} cy={146} rx={38} ry={33} fill={p.belly} />
      <Hands p={p} x={94} y={128} />
      <Face p={p} sick={sick} place={face} eyes={sick ? 'sick' : 'open'} triangle={triangle} clipId={clipId} clipShape={head} />
      <Paw p={p} x={74} y={181} rx={14} ry={7} toes />
      <Paw p={p} x={124} y={181} rx={14} ry={7} toes />
    </g>
  );
}

/**
 * Силуэт лежащего хомяка (вид сбоку, нос слева): круглая голова, спина прогнута ямкой, круглый зад.
 * Нижний край ровный — лежит на животе.
 */
const LIE_BODY =
  'M18 138 C16 118 36 98 62 97 C82 96 94 106 108 108 C124 110 134 96 154 98 C178 100 190 128 180 150 C176 158 160 160 140 160 L60 160 C40 160 22 154 18 138 Z';

/**
 * Лежит на животе, вытянувшись, вид сбоку: нос слева, видно один глаз. Светлый живот полосой снизу,
 * передние лапки вытянуты вперёд, задние — назад. Серый треугольник — клин от носа к ушам.
 */
function LieSide({ p, sick, triangle, clipId }: Look) {
  const body = () => <path d={LIE_BODY} />;
  return (
    <g>
      <Shadow cx={102} cy={164} rx={88} />
      {/* Лапки — под телом, торчат только кончики. */}
      <Paw p={p} x={28} y={157} rx={13} ry={4.5} />
      <Paw p={p} x={52} y={159} rx={11} ry={4} />
      <Paw p={p} x={166} y={159} rx={11} ry={4} />
      <Paw p={p} x={186} y={153} rx={12} ry={4.5} />
      {/* Дальнее ухо — за головой, выглядывает над макушкой. */}
      <Ear p={p} x={60} y={95} r={9} />
      <Outlined fill={p.body} stroke={p.outline} draw={body} />
      <defs>
        <clipPath id={clipId}>{body()}</clipPath>
      </defs>
      <g clip-path={`url(#${clipId})`}>
        <path d="M10 141 C40 146 70 134 100 139 C130 144 160 136 196 142 L196 170 L10 170 Z" fill={p.belly} />
        {triangle && <path d="M19 137 L50 60 L92 94 Z" fill={p.mark} />}
      </g>
      {/* Ближнее ухо — на боку головы, целиком внутри силуэта, чуть наклонено назад. */}
      <g transform="rotate(-20 84 117)">
        <ellipse cx={84} cy={117} rx={10} ry={12} fill={p.ear} stroke={p.outline} stroke-width={3} />
        <ellipse cx={84} cy={118} rx={5.5} ry={7} fill={p.earInner} />
      </g>
      {!sick && <ellipse cx={36} cy={138} rx={7} ry={4.5} fill={p.cheek} opacity={0.55} />}
      {/* Глаз: Eye рисует его на 15 выше точки, переданной в translate. */}
      <g transform="translate(46 137)">
        <Eye p={p} x={0} kind={sick ? 'sick' : 'open'} />
      </g>
      <ellipse cx={20} cy={137} rx={5} ry={4} fill={p.nose} />
      <ellipse cx={18.6} cy={135.8} rx={1.5} ry={1} fill="#ffffff" opacity={0.6} />
      <path
        d={sick ? 'M22 149 Q25.5 146 29 149' : 'M22 146 Q25.5 149.5 29 146'}
        fill="none"
        stroke={p.outline}
        stroke-width={2}
        stroke-linecap="round"
      />
      <path d="M26 140 L6 134 M26 143 L6 147" stroke={p.outline} stroke-width={1.4} stroke-linecap="round" opacity={0.55} />
      {/* Капля — на лбу, между глазом и ухом. */}
      {sick && <SweatDrop x={64} y={104} />}
    </g>
  );
}

/**
 * Силуэт «хлебушка» (мордочка справа): круглый зад слева, спина поднимается к голове, голова справа
 * переходит в тело без шеи, нижний край ровный.
 */
const LOAF_BODY =
  'M50 160 C34 158 32 130 46 112 C60 94 86 86 112 86 C136 86 160 88 176 104 C190 118 194 140 186 152 C182 158 176 160 168 160 Z';

/**
 * Серый треугольник «хлебушка», ориентиры как у стоящего: вершина на носу (158, 134), стороны выгнуты дугой
 * и чуть заходят под внутренние края глаз. Левая сторона кончается у ближнего уха (под ним), правая — у
 * дальнего, на краю головы. Верх — дуга от уха к уху.
 */
const LOAF_MARK = 'M158 134 Q140 124 139 103 A22 22 0 0 1 172 100 Q179 124 158 134 Z';

/**
 * Лежит пухлым «хлебушком», мордочкой к нам вполоборота вправо. Нижняя половина светлая. Уши — полукруги с зеркальным
 * наклоном: ближнее (левое) целиком на теле, дальнее (правое) выглядывает из-за склона головы.
 * Обе передние лапки подогнуты под мордочкой у переднего края, задняя торчит сзади.
 */
function LieLoaf({ p, sick, triangle, clipId }: Look) {
  const face = { x: 158, y: 134, scale: 0.85 };
  // Ближнее ухо — полукруг: (x, y) — середина прямого края, наклон — градусы, минус — назад, от мордочки.
  const nearEar = { x: 130, y: 106, r: 14, tilt: -25 };
  // Дальнее — такой же полукруг, наклон зеркальный, вперёд; прямой край спрятан за головой.
  const farEar = { x: 167, y: 101, r: 14, tilt: 28 };
  const body = () => <path d={LOAF_BODY} />;
  // Силуэт LOAF_BODY начинается с x = 32, а не с 12, поэтому весь рисунок сдвинут на 10 влево — к середине.
  return (
    <g transform="translate(-10 0)">
      <Shadow cx={112} cy={164} rx={78} />
      <Paw p={p} x={44} y={157} rx={10} ry={5} />
      <HalfEar p={p} {...farEar} />
      <Outlined fill={p.body} stroke={p.outline} draw={body} />
      <defs>
        <clipPath id={`${clipId}-loaf`}>{body()}</clipPath>
      </defs>
      <path d="M0 134 C40 126 80 144 118 142 C140 141 156 150 200 142 L200 170 L0 170 Z" fill={p.belly} clip-path={`url(#${clipId}-loaf)`} />
      {/* Капля — под левым глазом, у щеки; может чуть прикрыть кончик усика. */}
      <Face
        p={p}
        sick={sick}
        place={face}
        eyes={sick ? 'sick' : 'open'}
        triangle={triangle}
        mark={LOAF_MARK}
        clipId={clipId}
        clipShape={body}
        drop={[-40, -6]}
      />
      {/* Ближнее ухо — внутри силуэта, под краем спины, поверх треугольника. */}
      <HalfEar p={p} {...nearEar} />
      {/* Передние лапки — под мордочкой, у переднего края тела. */}
      <Paw p={p} x={146} y={158} rx={11} ry={5} toes />
      <Paw p={p} x={172} y={157} rx={11} ry={5} toes />
    </g>
  );
}

/** Свернулся клубочком на руках: круглый комок, лапки поджаты, ножки торчат снизу. */
function Held({ p, sick, triangle, clipId }: Look) {
  const face = { x: 94, y: 116, scale: 0.9 };
  const ears: Ears = [
    { x: 70, y: 64, r: 13 },
    { x: 128, y: 60, r: 12 },
  ];
  const ball = () => <ellipse cx={100} cy={112} rx={60} ry={54} />;
  return (
    <g>
      <Ear p={p} {...ears[0]} />
      <Ear p={p} {...ears[1]} />
      <Outlined fill={p.body} stroke={p.outline} draw={ball} />
      <defs>
        <clipPath id={`${clipId}-ball`}>{ball()}</clipPath>
      </defs>
      <ellipse cx={96} cy={150} rx={42} ry={22} fill={p.belly} clip-path={`url(#${clipId}-ball)`} />
      <path d="M146 82 Q163 112 146 142" fill="none" stroke={p.outline} stroke-width={2.5} stroke-linecap="round" opacity={0.35} />
      <Hands p={p} x={94} y={140} scale={0.9} />
      <Face p={p} sick={sick} place={face} eyes={sick ? 'sick' : 'happy'} triangle={triangle} clipId={clipId} clipShape={ball} />
      <Paw p={p} x={72} y={164} rx={11} ry={6} toes />
      <Paw p={p} x={124} y={165} rx={11} ry={6} toes />
    </g>
  );
}

// --- Части ---

function Shadow({ cx, cy, rx }: { cx: number; cy: number; rx: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={7} fill="#000000" opacity={0.12} />;
}

/** Круглое ухо. inner = false — ухо видно сбоку, розового внутри не видно. */
function Ear({ p, x, y, r, inner = true }: { p: HamsterPalette; x: number; y: number; r: number; inner?: boolean }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={p.ear} stroke={p.outline} stroke-width={3} />
      {inner && <circle cx={x} cy={y + 1} r={r * 0.55} fill={p.earInner} />}
    </g>
  );
}

/**
 * Ухо полукругом, прижатое к голове: (x, y) — середина прямого края, tilt — наклон в градусах.
 * Обведена только дуга: прямой край сливается с головой.
 */
function HalfEar({ p, x, y, r, tilt }: { p: HamsterPalette; x: number; y: number; r: number; tilt: number }) {
  const ri = r * 0.55;
  const arc = (rr: number) => `M${x - rr} ${y} A${rr} ${rr} 0 0 1 ${x + rr} ${y}`;
  return (
    <g transform={`rotate(${tilt} ${x} ${y})`}>
      <path d={`${arc(r)} Z`} fill={p.ear} />
      <path d={`${arc(ri)} Z`} fill={p.earInner} />
      <path d={arc(r)} fill="none" stroke={p.outline} stroke-width={3} stroke-linecap="round" />
    </g>
  );
}

function Paw({ p, x, y, rx, ry, toes }: { p: HamsterPalette; x: number; y: number; rx: number; ry: number; toes?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={p.paws} stroke={p.outline} stroke-width={2.2} />
      {toes && (
        <path
          d={`M${x - rx * 0.35} ${y - ry * 0.6} v${ry * 0.7} M${x + rx * 0.35} ${y - ry * 0.6} v${ry * 0.7}`}
          stroke={p.outline}
          stroke-width={1.6}
          stroke-linecap="round"
          opacity={0.6}
        />
      )}
    </g>
  );
}

/** Передние лапки, сложенные у груди: (x, y) — между ними. Без тёмной обводки, иначе читаются как вторые глаза. */
function Hands({ p, x, y, scale = 1 }: { p: HamsterPalette; x: number; y: number; scale?: number }) {
  const edge = mix(p.paws, p.outline, 0.45);
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={p.paws} stroke={edge} stroke-width={1.8}>
      <ellipse cx={-6} cy={0} rx={5} ry={7.5} transform="rotate(-22 -6 0)" />
      <ellipse cx={6} cy={0} rx={5} ry={7.5} transform="rotate(22 6 0)" />
    </g>
  );
}

type Eyes = 'open' | 'happy' | 'sick';

interface FaceProps {
  p: HamsterPalette;
  sick: boolean;
  place: FacePlace;
  eyes: Eyes;
  /** Есть ли у раскраски серый треугольник. */
  triangle: boolean;
  /**
   * Свой контур серого треугольника, в координатах рисунка. Без него — форма стоящего хомяка, в координатах
   * мордочки.
   */
  mark?: string;
  clipId: string;
  /** Голова (или весь клубок): серый треугольник обрезается по ней. */
  clipShape: () => ComponentChildren;
  /** Где капля пота у больного, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: светлая мордочка, серый треугольник,
 * щёчки, глаза, нос, рот, усы.
 */
function Face({ p, sick, place, eyes, triangle, mark, clipId, clipShape, drop = [38, -30] }: FaceProps) {
  const at = `translate(${place.x} ${place.y}) scale(${place.scale})`;
  return (
    <g>
      <ellipse transform={at} cx={0} cy={5} rx={21} ry={14} fill={p.belly} />
      {triangle && (
        <>
          <defs>
            <clipPath id={clipId}>{clipShape()}</clipPath>
          </defs>
          {/* Вершина на носу, прямые боковые стороны — к серединам ушей стоящего хомяка. В других позах
              форма та же (в координатах мордочки), чтобы треугольник не сужался. Он продлён за край головы,
              а clipPath срезает его по голове: верхняя сторона совпадает с краем головы, уши не закрашены. */}
          <g clip-path={`url(#${clipId})`}>
            {mark ? (
              <path d={mark} fill={p.mark} />
            ) : (
              // Стороны чуть выгнуты дугой, как у буквы U.
              <path transform={at} d="M0 0 Q-31 -31 -45 -72 L60 -78 Q38 -33 0 0 Z" fill={p.mark} />
            )}
          </g>
        </>
      )}
      <g transform={at}>
        {/* Румянец только у здорового. */}
        {!sick && (
          <>
            <ellipse cx={-31} cy={7} rx={9} ry={6} fill={p.cheek} opacity={0.55} />
            <ellipse cx={31} cy={7} rx={9} ry={6} fill={p.cheek} opacity={0.55} />
          </>
        )}
        <Eye p={p} x={-20} kind={eyes} />
        <Eye p={p} x={20} kind={eyes} />
        <ellipse cx={0} cy={0} rx={5.5} ry={4} fill={p.nose} />
        <ellipse cx={-1.6} cy={-1.3} rx={1.6} ry={1} fill="#ffffff" opacity={0.6} />
        {sick ? (
          <path d="M0 4 L0 7 M-5 11.5 Q0 7.5 5 11.5" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
        ) : (
          <path d="M0 4 L0 8 M-7 8 Q-3.5 12.5 0 8 Q3.5 12.5 7 8" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
        )}
        <path
          d="M-15 4 L-36 0 M-15 8 L-36 10 M15 4 L36 0 M15 8 L36 10"
          stroke={p.outline}
          stroke-width={1.4}
          stroke-linecap="round"
          opacity={0.55}
        />
        {/* Капля пота — на виске, у глаза. */}
        {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
      </g>
    </g>
  );
}

/** Глаз с центром (x, −15) от носа. open — бусинка с бликом, happy — довольная дуга, sick — полузакрытый с грустной бровью. */
function Eye({ p, x, kind }: { p: HamsterPalette; x: number; kind: Eyes }) {
  const y = -15;
  if (kind === 'happy') {
    return <path d={`M${x - 6.5} ${y + 1} Q${x} ${y - 7} ${x + 6.5} ${y + 1}`} fill="none" stroke={p.eye} stroke-width={3} stroke-linecap="round" />;
  }
  if (kind === 'sick') {
    // Бровь: внутренний конец (ближе к носу) выше — грустное лицо.
    const inner = x < 0 ? x + 7 : x - 7;
    const outer = x < 0 ? x - 7 : x + 7;
    return (
      <g>
        <path d={`M${x - 6.5} ${y} A6.5 6.5 0 0 0 ${x + 6.5} ${y} Z`} fill={p.eye} />
        <path d={`M${x - 8} ${y - 0.5} L${x + 8} ${y - 0.5}`} stroke={p.outline} stroke-width={2.6} stroke-linecap="round" />
        <path d={`M${outer} ${y - 9} L${inner} ${y - 14}`} stroke={p.outline} stroke-width={2.4} stroke-linecap="round" />
      </g>
    );
  }
  return (
    <g>
      <circle cx={x} cy={y} r={6.5} fill={p.eye} />
      <circle cx={x + 2.2} cy={y - 2.4} r={2.3} fill="#ffffff" />
      <circle cx={x - 2} cy={y + 2.2} r={1} fill="#ffffff" opacity={0.8} />
    </g>
  );
}
