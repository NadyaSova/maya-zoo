// Змея в SVG, в стиле хомяка (src/art/hamster.tsx; описание стиля — в maya-zoo-plan.md, шаг 10):
// свёрнута кольцами, большая круглая голова поднята над кольцами, мордочкой к нам с лёгким поворотом
// (мордочка чуть левее середины). Ушей и лап нет. Глаза — бусинки. Вместо розового носа — две ноздри,
// рот — широкая улыбка, у здоровой высунут розовый раздвоенный язычок.
// Кольца — отдельные овалы со своей обводкой: верхнее лежит на нижнем, так кольца и читаются.
// У стоящей шея — продолжение спирали: тело поднимается из правого конца среднего кольца, ложится на него,
// заворачивает слева и поднимается в голову (трубка — толстая линия с обводкой, как хвост ласки).
// Среднее кольцо, шея и голова — один силуэт с общей обводкой, без разрывов на стыках.
// Раскраска = палитра + узор: полосы (коралловая) или ромбы (питоны), обрезанные по кольцу; на трубке —
// полосы пунктиром вдоль неё, ромбы — повёрнутые по трубке.
// Больной: бледнее, полузакрытые грустные глаза, без румянца, грустный рот, без язычка, капля пота.
//
// Точки, по которым сцены ставят змею (нос и середина лежачей, низ стоящей), — в src/art/points.ts.

import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Eye, Outlined, Shadow, SweatDrop, paler, type ArtProps, type EyeKind } from './common';

interface SnakePalette {
  body: string;
  /** Светлое брюшко: снизу на кольцах, мордочка вокруг ноздрей. */
  belly: string;
  eye: string;
  cheek: string;
  outline: string;
  tongue: string;
  /** Узор: полосы или пятна. */
  mark: string;
  /** Кайма полос. */
  markEdge: string;
}

/** Узор раскраски. bands — поперечные полосы с каймой, blotches — ромбы, как у питона. */
type SnakePattern = 'none' | 'bands' | 'blotches';

interface SnakeColoring {
  palette: SnakePalette;
  pattern: SnakePattern;
}

const PINK = { cheek: '#ff9a9a', tongue: '#f294a8' };
/** Узора у раскраски нет — его цвета не используются. */
const NO_MARKS = { mark: '#000000', markEdge: '#000000' };

/** Палитры по id раскраски из src/config/species.ts. Новая раскраска в конфиге без палитры здесь — ошибка сборки. */
export const SNAKE_COLORINGS: Record<ColoringId<'snake'>, SnakeColoring> = {
  green: {
    palette: { ...PINK, ...NO_MARKS, body: '#5fbf86', belly: '#dff4c6', eye: '#2b1a12', outline: '#2d6b47' },
    pattern: 'none',
  },
  yellow: {
    palette: { ...PINK, ...NO_MARKS, body: '#f6d45a', belly: '#fff5cf', eye: '#2b1a12', outline: '#b0841c' },
    pattern: 'none',
  },
  'coral-striped': {
    palette: { ...PINK, body: '#f4876c', belly: '#ffe6cf', eye: '#2b1a12', outline: '#ab4b36', mark: '#3d3540', markEdge: '#ffd965' },
    pattern: 'bands',
  },
  // Королевский питон: светло-коричневый с крупными светлыми ромбами.
  'python-brown': {
    palette: { ...PINK, body: '#a3744c', belly: '#f6e8cc', eye: '#2b1a12', outline: '#5e3c22', mark: '#ecd09a', markEdge: '#ecd09a' },
    pattern: 'blotches',
  },
  // Жёлтый питон: кремово-белый с жёлтыми ромбами.
  'python-yellow': {
    palette: { ...PINK, body: '#fffaf0', belly: '#ffffff', eye: '#2b1a12', outline: '#c9ad80', mark: '#f8cf55', markEdge: '#f8cf55' },
    pattern: 'blotches',
  },
};

const FALLBACK: SnakeColoring = SNAKE_COLORINGS.green;

function sickPalette(p: SnakePalette): SnakePalette {
  return {
    body: paler(p.body),
    belly: paler(p.belly),
    eye: p.eye,
    cheek: p.cheek,
    outline: paler(p.outline, true),
    tongue: paler(p.tongue),
    mark: paler(p.mark),
    markEdge: paler(p.markEdge),
  };
}

export function Snake({ coloring, sick, pose }: ArtProps) {
  const c = SNAKE_COLORINGS[coloring as ColoringId<'snake'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  const look: Look = { p, sick, pattern: c.pattern, clipId: `snake-clip-${useId()}` };
  if (pose === 'lie') return <Lie {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: SnakePalette;
  sick: boolean;
  pattern: SnakePattern;
  /** Начало id для clipPath: на странице много змей, id не должны совпадать. */
  clipId: string;
}

/** Кольцо: овал (cx, cy, rx, ry); marks — середины полос или пятен по x. */
interface Ring {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  marks: readonly number[];
}

/** Голова-овал: центр и полуоси. */
interface HeadPlace {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Толщина трубки-шеи (без обводки) и обводки по её краю. */
const TUBE = 28;
const TUBE_LINE = 3;

// --- Позы ---

/**
 * Стоит: два кольца, на среднем лежит тело — выходит из его правого конца, идёт влево по верху кольца,
 * заворачивает и поднимается в голову. Кончик хвоста выглядывает справа внизу.
 */
function Stand(look: Look) {
  const { p, sick } = look;
  const head: HeadPlace = { cx: 96, cy: 66, rx: 50, ry: 37 };
  return (
    <g>
      <Shadow cx={100} cy={189} rx={70} />
      <TailTip p={p} d="M150 170 C168 168 184 175 192 186 C176 188 162 187 150 185 Z" />
      <Coil look={look} n={0} ring={{ cx: 100, cy: 167, rx: 66, ry: 19, marks: [56, 100, 144] }} />
      <Neck
        look={look}
        n={1}
        ring={{ cx: 102, cy: 146, rx: 55, ry: 17, marks: [62, 102] }}
        tube="M143 178 L143 150 C143 130 132 125 110 125 C88 125 62 134 56 118 C50 104 66 90 96 84"
        pattern="M143 150 C143 130 132 125 110 125 C88 125 62 134 56 118 C52 108 56 102 62 99"
        spots={[
          [141, 139, -109],
          [113, 125, 180],
          [79, 127, 177],
          [54, 111, -93],
        ]}
        head={head}
      />
      <Face p={p} sick={sick} place={{ x: 94, y: 78, scale: 1 }} eyes={sick ? 'sick' : 'open'} />
    </g>
  );
}

/** Лежит: два низких широких кольца с ровным низом, голова опущена на кольца справа, мордочкой к нам. */
function Lie(look: Look) {
  const { p, sick } = look;
  return (
    <g>
      <Shadow cx={100} cy={164} rx={86} />
      <TailTip p={p} d="M52 146 C36 145 21 150 13 160 C28 162 42 161 54 159 Z" />
      <Coil look={look} n={0} ring={{ cx: 96, cy: 145, rx: 70, ry: 15, marks: [46, 86, 126] }} />
      <Coil look={look} n={1} ring={{ cx: 90, cy: 129, rx: 52, ry: 13, marks: [66, 104] }} />
      <Head look={look} head={{ cx: 148, cy: 120, rx: 36, ry: 28 }} />
      <Face p={p} sick={sick} place={{ x: 148, y: 128, scale: 0.85 }} eyes={sick ? 'sick' : 'open'} drop={[-40, -8]} />
    </g>
  );
}

/** На руках: два кольца, голова лежит сверху, хвост свисает справа. Глаза-дуги. */
function Held(look: Look) {
  const { p, sick } = look;
  return (
    <g>
      <TailTip p={p} d="M140 132 C158 138 170 152 166 174 C158 160 150 152 136 147 Z" />
      <Coil look={look} n={0} ring={{ cx: 104, cy: 132, rx: 58, ry: 17, marks: [64, 104, 144] }} />
      <Coil look={look} n={1} ring={{ cx: 108, cy: 116, rx: 44, ry: 14, marks: [126] }} />
      <Head look={look} head={{ cx: 86, cy: 92, rx: 40, ry: 31 }} />
      <Face p={p} sick={sick} place={{ x: 86, y: 102, scale: 0.9 }} eyes={sick ? 'sick' : 'happy'} />
    </g>
  );
}

// --- Части ---

/**
 * Кольцо со своей обводкой; светлое брюшко снизу и узор обрезаны по кольцу.
 * n — номер кольца в позе: из него и clipId складывается id обрезки.
 */
function Coil({ look, n, ring }: { look: Look; n: number; ring: Ring }) {
  const { p } = look;
  const { cx, cy, rx, ry } = ring;
  return (
    <>
      <Outlined fill={p.body} stroke={p.outline} draw={() => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} />} />
      <CoilInside look={look} n={n} ring={ring} />
    </>
  );
}

/** Брюшко и узор кольца, обрезанные по кольцу. Обрезка — `${clipId}-${n}`, ею пользуется и шея. */
function CoilInside({ look, n, ring }: { look: Look; n: number; ring: Ring }) {
  const { p, pattern, clipId } = look;
  const { cx, cy, rx, ry } = ring;
  const id = `${clipId}-${n}`;
  return (
    <>
      <defs>
        <clipPath id={id}>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} />
        </clipPath>
      </defs>
      <g clip-path={`url(#${id})`}>
        <ellipse cx={cx} cy={cy + ry * 0.95} rx={rx * 0.92} ry={ry * 0.5} fill={p.belly} />
        {pattern === 'bands' &&
          ring.marks.map((x) => (
            <g key={x}>
              <rect x={x - 9} y={cy - ry - 2} width={18} height={ry * 2 + 4} fill={p.markEdge} />
              <rect x={x - 5} y={cy - ry - 2} width={10} height={ry * 2 + 4} fill={p.mark} />
            </g>
          ))}
        {pattern === 'blotches' &&
          ring.marks.map((x, i) => (
            <Diamond key={x} x={x + 6} y={cy - ry * (i % 2 ? 0.05 : 0.2)} long={i % 2 ? 19 : 17} short={ry * 0.66} fill={p.mark} />
          ))}
      </g>
    </>
  );
}

/**
 * Кольцо, из которого растёт шея, шея-трубка и голова — один силуэт с общей обводкой, без швов на стыках.
 * Трубка начинается под кольцом и поднимается из его правого конца: ниже середины кольца она обрезана по
 * кольцу, поэтому правый край кольца плавно переходит в край шеи. Там, где трубка лежит на кольце, её края
 * обведены (обводка трубки, обрезанная по кольцу): левый край поднимающейся части упирается в нижнюю
 * обводку кольца, нижний край лежащей части — в левую. Конец трубки спрятан в голове.
 * Узор трубки: полосы — пунктир вдоль patternPath (он кончается до головы), пятна — ромбы в точках spots
 * (x, y, угол трубки в этом месте). Голова рисуется ещё раз поверх, чтобы узор не лез на неё.
 */
function Neck({
  look,
  n,
  ring,
  tube,
  pattern: patternPath,
  spots,
  head,
}: {
  look: Look;
  n: number;
  ring: Ring;
  tube: string;
  pattern: string;
  spots: readonly (readonly [number, number, number])[];
  head: HeadPlace;
}) {
  const { p, pattern, clipId } = look;
  const { cx, cy, rx, ry } = ring;
  // Трубка видна выше середины кольца и внутри кольца: с обводкой кольца (outline) или без неё (fill).
  const outlineId = `${clipId}-neck-outline`;
  const fillId = `${clipId}-neck-fill`;
  const upper = () => <rect x={0} y={0} width={200} height={cy} />;
  return (
    <>
      <defs>
        <clipPath id={outlineId}>
          {upper()}
          <ellipse cx={cx} cy={cy} rx={rx + 3} ry={ry + 3} />
        </clipPath>
        <clipPath id={fillId}>
          {upper()}
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} />
        </clipPath>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={p.outline} stroke={p.outline} stroke-width={6} />
      <path d={tube} fill="none" stroke={p.outline} stroke-width={TUBE + TUBE_LINE * 2} clip-path={`url(#${outlineId})`} />
      <ellipse cx={head.cx} cy={head.cy} rx={head.rx} ry={head.ry} fill={p.outline} stroke={p.outline} stroke-width={6} />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={p.body} />
      <CoilInside look={look} n={n} ring={ring} />
      <path d={tube} fill="none" stroke={p.outline} stroke-width={TUBE + TUBE_LINE * 2} clip-path={`url(#${clipId}-${n})`} />
      <g clip-path={`url(#${fillId})`}>
        <path d={tube} fill="none" stroke={p.body} stroke-width={TUBE} />
        {pattern === 'bands' && (
          <g fill="none">
            <path d={patternPath} stroke={p.markEdge} stroke-width={TUBE} stroke-dasharray="18 26" />
            <path d={patternPath} stroke={p.mark} stroke-width={TUBE} stroke-dasharray="10 34" stroke-dashoffset={-4} />
          </g>
        )}
        {pattern === 'blotches' && spots.map(([x, y, angle]) => <Diamond key={`${x}-${y}`} x={x} y={y} angle={angle} long={15} short={10} fill={p.mark} />)}
      </g>
      <HeadFill look={look} head={head} />
    </>
  );
}

/** Радиус скругления углов ромба. */
const DIAMOND_ROUND = 6;

/**
 * Пятно питона — ромб со скруглёнными углами; long — полудлина вдоль тела (по angle), short — поперёк.
 * Скругление — толстая обводка того же цвета с круглыми углами, поэтому сам ромб меньше на её половину.
 */
function Diamond({ x, y, angle = 0, long, short, fill }: { x: number; y: number; angle?: number; long: number; short: number; fill: string }) {
  const a = long - DIAMOND_ROUND;
  const b = short - DIAMOND_ROUND;
  return (
    <polygon
      points={`${-a},0 0,${-b} ${a},0 0,${b}`}
      transform={`translate(${x} ${y}) rotate(${angle})`}
      fill={fill}
      stroke={fill}
      stroke-width={DIAMOND_ROUND * 2}
      stroke-linejoin="round"
    />
  );
}

/** Голова отдельно (лежит, на руках): своя обводка. */
function Head({ look, head }: { look: Look; head: HeadPlace }) {
  const { p } = look;
  return (
    <>
      <ellipse cx={head.cx} cy={head.cy} rx={head.rx} ry={head.ry} fill={p.body} stroke={p.outline} stroke-width={6} />
      <HeadFill look={look} head={head} />
    </>
  );
}

/** Заливка головы без узора: пятно на макушке читалось как шапочка. */
function HeadFill({ look, head }: { look: Look; head: HeadPlace }) {
  return <ellipse cx={head.cx} cy={head.cy} rx={head.rx} ry={head.ry} fill={look.p.body} />;
}

/** Кончик хвоста — сужающийся язычок, выглядывает из-под нижнего кольца. */
function TailTip({ p, d }: { p: SnakePalette; d: string }) {
  return <path d={d} fill={p.body} stroke={p.outline} stroke-width={3} stroke-linejoin="round" />;
}

interface FaceProps {
  p: SnakePalette;
  sick: boolean;
  /** (x, y) — между ноздрями, scale — размер относительно стоящей змеи. */
  place: { x: number; y: number; scale: number };
  eyes: EyeKind;
  /** Где капля пота у больной, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: светлая мордочка, щёчки, глаза-бусинки,
 * ноздри, рот-улыбка, язычок.
 */
function Face({ p, sick, place, eyes, drop = [38, -30] }: FaceProps) {
  return (
    <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
      <ellipse cx={0} cy={5} rx={19} ry={10} fill={p.belly} />
      {/* Румянец только у здоровой. */}
      {!sick && (
        <>
          <ellipse cx={-30} cy={6} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
          <ellipse cx={30} cy={6} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
        </>
      )}
      <Eye x={-19} r={7} kind={eyes} color={p.eye} line={p.outline} />
      <Eye x={19} r={7} kind={eyes} color={p.eye} line={p.outline} />
      <circle cx={-4.5} cy={-1} r={1.8} fill={p.outline} />
      <circle cx={4.5} cy={-1} r={1.8} fill={p.outline} />
      {sick ? (
        <path d="M-7 11 Q0 6 7 11" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
      ) : (
        <>
          <path d="M0 9 L0 17 L-3.5 21.5 M0 17 L3.5 21.5" fill="none" stroke={p.tongue} stroke-width={2.6} stroke-linecap="round" stroke-linejoin="round" />
          <path d="M-13 5 Q0 13 13 5" fill="none" stroke={p.outline} stroke-width={2} stroke-linecap="round" />
        </>
      )}
      {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
    </g>
  );
}
