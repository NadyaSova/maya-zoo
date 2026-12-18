// Лежанка — приз за каждые 25 зверьков (SPEC.md, «Лежанка»). Два вида, форма у них общая:
// - королевская: бортик — бордовый бархат со стяжкой пуговицами, подушка алая с золотым кантом, на переднем
//   бортике посередине — корона;
// - клубничная: бортик — клубнично-красный с жёлтыми семечками в ямках, подушка розовая со сливочным кантом,
//   на переднем бортике посередине — зелёный клубничный хвостик, по бокам от него — по белому цветку клубники.
// Снизу у обеих резная рама: у королевской золотая, у клубничной тёмно-зелёная, как тёмные листья клубники. В стиле зверьков: плоская заливка, обводка темнее заливки, тень на траве.
//
// Две части, чтобы зверёк лежал внутри, а не поверх: BedBack (задний бортик и подушка — под зверьком)
// и BedFront (передний бортик — поверх зверька). BedSide — та же лежанка сбоку: так Майя несёт её в сцене.
// Координаты и размеры — BED в src/art/points.ts: единицы рисунка хомяка, начало — точка на подушке,
// куда ложится зверёк.

import type { BedLook } from '../config/prizes';
import { BED } from './points';

/** Цвета бортика, подушки и рамы: у каждого вида свои. */
interface BedColors {
  rim: string;
  rimLight: string;
  rimLine: string;
  cushion: string;
  stitch: string;
  /** Кант по краю подушки. */
  kant: string;
  frame: string;
  /** Бусины резьбы на раме. */
  frameLight: string;
  frameLine: string;
}

const GOLD = '#e2b24c';
const GOLD_LIGHT = '#f7df93';
const GOLD_LINE = '#946414';
/** Клубничная: листики хвостика. */
const LEAF = '#5db843';
const LEAF_LIGHT = '#94dc70';
const LEAF_LINE = '#2e7424';

const COLORS: Record<BedLook, BedColors> = {
  royal: { rim: '#8e1533', rimLight: '#b8304f', rimLine: '#550a1c', cushion: '#c81f3e', stitch: '#9c1330', kant: GOLD, frame: GOLD, frameLight: GOLD_LIGHT, frameLine: GOLD_LINE },
  strawberry: {
    rim: '#e5323d', rimLight: '#ff7270', rimLine: '#981420', cushion: '#ffb3b5', stitch: '#ef7f88', kant: '#fff2e2',
    // Темнее листиков хвостика, чтобы рама не сливалась с травой.
    frame: '#36822a',
    frameLight: '#7cc95c',
    frameLine: '#1d4f16',
  },
};

/** Королевская: пуговица стяжки. */
const BUTTON = '#4a0816';
/** Клубничная: семечки. */
const SEED = '#ffe066';
const SEED_LINE = '#c4901c';
/** Клубничная: цветки по бокам от хвостика. */
const PETAL = '#ffffff';
const PETAL_LINE = '#d9a3a8';
const FLOWER_HEART = '#ffd23f';

type Oval = { cx: number; cy: number; rx: number; ry: number };

/** y на верхней (top) или нижней половине овала при данном x. */
function ovalY(o: Oval, x: number, top: boolean): number {
  const d = o.ry * Math.sqrt(Math.max(0, 1 - (x / o.rx) ** 2));
  return top ? o.cy - d : o.cy + d;
}

/** Внешний край бортика: эллипс вокруг середины лежанки. */
const OUTER: Oval = { cx: 0, cy: -22, rx: 150, ry: 68 };
/** Подушка внутри. */
const CUSHION_OVAL: Oval = { cx: 0, cy: -16, rx: 116, ry: 36 };
/** Рама под бортиком: тот же овал ниже на FRAME_H — видна золотой полосой вдоль низа, как стенка. */
const FRAME_H = 12;
const FRAME: Oval = { ...OUTER, cy: OUTER.cy + FRAME_H };

/**
 * Тень — след плоского дна на траве: овал рамы, чуть ниже и шире. Видна полоской вдоль всего низа,
 * а не пятнышком под нижней точкой — иначе кажется, что низ круглый и лежанка качается.
 */
const SHADOW: Oval = { cx: 0, cy: FRAME.cy + 10, rx: OUTER.rx + 6, ry: OUTER.ry - 4 };

/** Корона — посередине переднего бортика, вместо средней пуговицы. */
const CROWN_SCALE = 1.2;
/** Хвостик клубники — там же, где корона. */
const STEM_SCALE = 1.25;

/** Блик на заднем бортике: ближе к внешнему краю (свет сверху), не задевает ни обводку, ни подушку. */
const BACK_SHEEN: Oval = { cx: 0, cy: -26, rx: 134, ry: 55 };
const SHEEN_END = 100;
const BACK_LIGHT = `M${-SHEEN_END} ${ovalY(BACK_SHEEN, -SHEEN_END, true)} A${BACK_SHEEN.rx} ${BACK_SHEEN.ry} 0 0 1 ${SHEEN_END} ${ovalY(BACK_SHEEN, SHEEN_END, true)}`;
/** Пуговицы стяжки на заднем бортике — ниже блика, посередине бортика. */
const BACK_BUTTONS: Oval = { cx: 0, cy: -18, rx: 132, ry: 50 };

/** Передний бортик: сверху — дуга над подушкой, снизу — нижняя половина внешнего края. */
const FRONT_TOP_Y = 16;
const FRONT = `M${-OUTER.rx} ${OUTER.cy} Q0 ${FRONT_TOP_Y} ${OUTER.rx} ${OUTER.cy} A${OUTER.rx} ${OUTER.ry} 0 0 1 ${-OUTER.rx} ${OUTER.cy} Z`;
/** y верхнего края переднего бортика при данном x (квадратичная кривая FRONT). */
function frontTopY(x: number): number {
  const t = (x / OUTER.rx + 1) / 2;
  return OUTER.cy * (1 - t) ** 2 + 2 * FRONT_TOP_Y * t * (1 - t) + OUTER.cy * t * t;
}
/** Точка на переднем бортике: f — доля пути от его верхнего края до нижнего. */
function frontY(x: number, f: number): number {
  return frontTopY(x) + (ovalY(OUTER, x, false) - frontTopY(x)) * f;
}
/** Золотая полоса рамы: между низом бортика и низом рамы. */
const FRAME_BAND = `M${-OUTER.rx} ${OUTER.cy} A${OUTER.rx} ${OUTER.ry} 0 0 0 ${OUTER.rx} ${OUTER.cy} V${FRAME.cy} A${FRAME.rx} ${FRAME.ry} 0 0 1 ${-FRAME.rx} ${FRAME.cy} Z`;

const BUTTON_XS = [-100, -50, 0, 50, 100];

/**
 * Семечки клубники — рядами в шахматном порядке, как на ягоде. На заднем бортике — два ряда по овалам
 * между бликом и подушкой и по одному с боков; на переднем — два ряда, свободны середина под хвостик
 * и места под цветки.
 */
const BACK_SEED_ROWS: { o: Oval; xs: number[] }[] = [
  { o: { cx: 0, cy: -20, rx: 138, ry: 53 }, xs: [-120, -90, -60, -30, 0, 30, 60, 90, 120] },
  { o: { cx: 0, cy: -18, rx: 126, ry: 43 }, xs: [-105, -75, -45, -15, 15, 45, 75, 105] },
];
const BACK_SEEDS = [
  ...BACK_SEED_ROWS.flatMap(({ o, xs }) => xs.map((x) => ({ x, y: ovalY(o, x, true) }))),
  { x: -140, y: -31 },
  { x: 140, y: -31 },
];
const FRONT_SEEDS = [
  ...[-126, -95, -57, 57, 95, 126].map((x) => ({ x, y: frontY(x, 0.55) })),
  ...[-110, -46, 46, 110].map((x) => ({ x, y: frontY(x, 0.84) })),
];

/** Цветки клубники на переднем бортике: между хвостиком и краем, ниже блика. */
const FLOWER_X = 78;
const FRONT_FLOWERS = [-FLOWER_X, FLOWER_X].map((x) => ({ x, y: frontY(x, 0.68) }));

/** Пуговица стяжки: тёмная пуговка и четыре складки бархата от неё. */
function TuftButton({ x, y }: { x: number; y: number }) {
  const colors = COLORS.royal;
  return (
    <g>
      <path
        d={`M${x - 8} ${y - 5} L${x + 8} ${y + 5} M${x - 8} ${y + 5} L${x + 8} ${y - 5}`}
        stroke={colors.rimLine}
        stroke-width={1.8}
        stroke-linecap="round"
        opacity={0.45}
      />
      <circle cx={x} cy={y} r={3.6} fill={BUTTON} />
      <circle cx={x - 1} cy={y - 1.2} r={1.1} fill={colors.rimLight} />
    </g>
  );
}

/** Семечко клубники: жёлтая капелька острым концом вверх в тёмной ямке. */
function Seed({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 0.6} rx={3.8} ry={4.6} fill={COLORS.strawberry.rimLine} opacity={0.3} />
      <path
        d={`M${x} ${y - 3.8} Q${x + 3} ${y + 0.4} ${x} ${y + 3.2} Q${x - 3} ${y + 0.4} ${x} ${y - 3.8} Z`}
        fill={SEED}
        stroke={SEED_LINE}
        stroke-width={0.9}
      />
    </g>
  );
}

/** Корона: (x, y) — середина её нижнего края; без масштаба — 36 в ширину. */
function Crown({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${CROWN_SCALE})`} stroke={GOLD_LINE} stroke-linejoin="round">
      <path d="M-17 -2 V-14 L-8.5 -6 L0 -19 L8.5 -6 L17 -14 V-2 Z" fill={GOLD} stroke-width={2.2} />
      <rect x={-18} y={-6} width={36} height={7} rx={2.5} fill={GOLD} stroke-width={2} />
      {[-17, 0, 17].map((bx) => (
        <circle key={bx} cx={bx} cy={bx === 0 ? -20 : -15} r={3} fill={GOLD_LIGHT} stroke-width={1.6} />
      ))}
      <circle cx={0} cy={-2.5} r={2.4} fill={COLORS.royal.cushion} stroke="none" />
    </g>
  );
}

/** Листики хвостика: угол (0° — вправо, 90° — вниз), длина и ширина. Сначала боковые, поверх — нижние. */
const LEAVES = [
  { a: 200, l: 22, w: 10 },
  { a: -20, l: 22, w: 10 },
  { a: 145, l: 19, w: 10 },
  { a: 35, l: 19, w: 10 },
  { a: 90, l: 15, w: 9 },
];

/** Листик от середины (0, 0) к кончику: две дуги, острый кончик. */
function leafPath(a: number, l: number, w: number): string {
  const r = (a * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const [tx, ty] = [l * c, l * s];
  const [mx, my] = [tx * 0.5, ty * 0.5];
  const [nx, ny] = [-s * w, c * w];
  return `M0 0 Q${mx + nx} ${my + ny} ${tx} ${ty} Q${mx - nx} ${my - ny} 0 0 Z`;
}

/** Клубничный хвостик: (x, y) — середина, откуда растут листики; черенок загибается вверх. */
function Stem({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${STEM_SCALE})`} stroke-linejoin="round" stroke-linecap="round">
      <path d="M0 -1 Q-1.5 -10 4 -17" fill="none" stroke={LEAF_LINE} stroke-width={6.4} />
      <path d="M0 -1 Q-1.5 -10 4 -17" fill="none" stroke={LEAF} stroke-width={3.6} />
      {LEAVES.map(({ a, l, w }) => (
        <g key={a}>
          <path d={leafPath(a, l, w)} fill={LEAF} stroke={LEAF_LINE} stroke-width={1.8} />
          <path
            d={`M0 0 L${l * 0.7 * Math.cos((a * Math.PI) / 180)} ${l * 0.7 * Math.sin((a * Math.PI) / 180)}`}
            stroke={LEAF_LIGHT}
            stroke-width={1.4}
          />
        </g>
      ))}
      <circle cx={0} cy={0} r={4} fill={LEAF} stroke={LEAF_LINE} stroke-width={1.6} />
    </g>
  );
}

/** Цветок клубники: пять круглых белых лепестков, между ними — кончики чашелистиков, жёлтая серединка. Радиус — 13. */
function Flower({ x, y }: { x: number; y: number }) {
  const turns = [0, 72, 144, 216, 288];
  return (
    <g transform={`translate(${x} ${y})`} stroke-linejoin="round">
      {turns.map((a) => (
        <path key={a} d="M-3 6 L0 13 L3 6 Z" fill={LEAF} stroke={LEAF_LINE} stroke-width={1.2} transform={`rotate(${a})`} />
      ))}
      {turns.map((a) => (
        <circle key={a} cx={0} cy={-7.2} r={5.2} fill={PETAL} stroke={PETAL_LINE} stroke-width={1.2} transform={`rotate(${a})`} />
      ))}
      <circle cx={0} cy={0} r={4} fill={FLOWER_HEART} stroke={SEED_LINE} stroke-width={1.2} />
    </g>
  );
}

/** Задний бортик и подушка: рисуются до зверька. */
export function BedBack({ look = 'royal' }: { look?: BedLook }) {
  const colors = COLORS[look];
  return (
    <g stroke-linejoin="round">
      <ellipse {...SHADOW} fill="#000000" opacity={0.13} />
      <ellipse {...OUTER} fill={colors.rim} stroke={colors.rimLine} stroke-width={4} />
      <path d={BACK_LIGHT} fill="none" stroke={colors.rimLight} stroke-width={8} stroke-linecap="round" />
      {look === 'royal'
        ? BUTTON_XS.map((x) => <TuftButton key={x} x={x * 0.9} y={ovalY(BACK_BUTTONS, x * 0.9, true)} />)
        : BACK_SEEDS.map((p) => <Seed key={`${p.x}:${p.y}`} {...p} />)}
      {/* Подушка с кантом и строчкой. */}
      <ellipse {...CUSHION_OVAL} fill={colors.cushion} stroke={colors.kant} stroke-width={3.4} />
      <ellipse cx={0} cy={-16} rx={92} ry={25} fill="none" stroke={colors.stitch} stroke-width={2.4} stroke-dasharray="7 6" stroke-linecap="round" />
    </g>
  );
}

/** Передний бортик и рама: рисуются поверх зверька. */
export function BedFront({ look = 'royal' }: { look?: BedLook }) {
  const colors = COLORS[look];
  return (
    <g stroke-linejoin="round">
      <path d={FRAME_BAND} fill={colors.frame} stroke={colors.frameLine} stroke-width={3} />
      {/* Резьба рамы: бусины вдоль полосы и розетка посередине. */}
      {[-110, -75, -38, 38, 75, 110].map((x) => (
        <circle key={x} cx={x} cy={(ovalY(OUTER, x, false) + ovalY(FRAME, x, false)) / 2} r={2.3} fill={colors.frameLight} stroke={colors.frameLine} stroke-width={1.2} />
      ))}
      <circle cx={0} cy={OUTER.cy + OUTER.ry + FRAME_H / 2} r={5.5} fill={colors.frameLight} stroke={colors.frameLine} stroke-width={1.8} />
      <path d={FRONT} fill={colors.rim} stroke={colors.rimLine} stroke-width={4} />
      {/* Блик вдоль верха переднего бортика. */}
      <path d="M-112 0 Q0 28 112 0" fill="none" stroke={colors.rimLight} stroke-width={8} stroke-linecap="round" />
      {look === 'royal' ? (
        <>
          {BUTTON_XS.filter((x) => x !== 0).map((x) => (
            <TuftButton key={x} x={x} y={frontY(x, 0.62)} />
          ))}
          <Crown x={0} y={ovalY(OUTER, 0, false) - 9} />
        </>
      ) : (
        <>
          {FRONT_SEEDS.map((p) => (
            <Seed key={`${p.x}:${p.y}`} {...p} />
          ))}
          {FRONT_FLOWERS.map((p) => (
            <Flower key={p.x} {...p} />
          ))}
          <Stem x={0} y={ovalY(OUTER, 0, false) - 22} />
        </>
      )}
    </g>
  );
}

/** Лежанка целиком, без зверька. */
export function Bed({ look = 'royal' }: { look?: BedLook }) {
  return (
    <g>
      <BedBack look={look} />
      <BedFront look={look} />
    </g>
  );
}

/** Сбоку: бортик и рама высотой SIDE_H, дно — на BED.base. */
const SIDE_H = 56;
const SIDE_BOTTOM = BED.base;
const SIDE_TOP = SIDE_BOTTOM - SIDE_H;
const SIDE_FRAME = 14;
const SIDE_SEAM = SIDE_BOTTOM - SIDE_FRAME;
/** Бортик сбоку: пухлый верх, подушки не видно — её закрывает бортик. */
const SIDE_VELVET = `M-150 ${SIDE_SEAM} V${SIDE_TOP + 18} Q-150 ${SIDE_TOP} -126 ${SIDE_TOP} Q0 ${SIDE_TOP - 5} 126 ${SIDE_TOP} Q150 ${SIDE_TOP} 150 ${SIDE_TOP + 18} V${SIDE_SEAM} Z`;
const SIDE_FRAME_PATH = `M-153 ${SIDE_SEAM} H153 V${SIDE_BOTTOM - 6} Q153 ${SIDE_BOTTOM} 147 ${SIDE_BOTTOM} H-147 Q-153 ${SIDE_BOTTOM} -153 ${SIDE_BOTTOM - 6} Z`;
/** Семечки сбоку: два ряда в шахматном порядке, свободны середина под хвостик и места под цветки. */
const SIDE_SEEDS = [
  ...[-128, -99, -57, 57, 99, 128].map((x) => ({ x, y: SIDE_TOP + 17 })),
  ...[-112, -48, 48, 112].map((x) => ({ x, y: SIDE_TOP + 32 })),
];

/** Лежанка сбоку, без тени: Майя несёт её в сцене. */
export function BedSide({ look = 'royal' }: { look?: BedLook }) {
  const colors = COLORS[look];
  return (
    <g stroke-linejoin="round">
      <path d={SIDE_VELVET} fill={colors.rim} stroke={colors.rimLine} stroke-width={4} />
      <path d={`M-118 ${SIDE_TOP + 9} Q0 ${SIDE_TOP + 4} 118 ${SIDE_TOP + 9}`} fill="none" stroke={colors.rimLight} stroke-width={7} stroke-linecap="round" />
      {look === 'royal' ? (
        <>
          {BUTTON_XS.filter((x) => x !== 0).map((x) => (
            <TuftButton key={x} x={x} y={(SIDE_TOP + SIDE_SEAM) / 2 + 5} />
          ))}
          <Crown x={0} y={SIDE_SEAM - 4} />
        </>
      ) : (
        <>
          {SIDE_SEEDS.map((p) => (
            <Seed key={`${p.x}:${p.y}`} {...p} />
          ))}
          {[-FLOWER_X, FLOWER_X].map((x) => (
            <Flower key={x} x={x} y={SIDE_TOP + 27} />
          ))}
          <Stem x={0} y={SIDE_SEAM - 18} />
        </>
      )}
      <path d={SIDE_FRAME_PATH} fill={colors.frame} stroke={colors.frameLine} stroke-width={3} />
      {[-120, -80, -40, 40, 80, 120].map((x) => (
        <circle key={x} cx={x} cy={SIDE_SEAM + SIDE_FRAME / 2} r={2.3} fill={colors.frameLight} stroke={colors.frameLine} stroke-width={1.2} />
      ))}
      <circle cx={0} cy={SIDE_SEAM + SIDE_FRAME / 2} r={5} fill={colors.frameLight} stroke={colors.frameLine} stroke-width={1.8} />
    </g>
  );
}
