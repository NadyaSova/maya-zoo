// Лежанка — приз за каждые 25 зверьков (SPEC.md, «Лежанка»). Королевская: круглая, бортик — бордовый бархат
// со стяжкой пуговицами, подушка алая с золотым кантом, снизу золотая резная рама, на переднем бортике
// посередине — корона. В стиле зверьков: плоская заливка, обводка темнее заливки, тень на траве.
//
// Две части, чтобы зверёк лежал внутри, а не поверх: BedBack (задний бортик и подушка — под зверьком)
// и BedFront (передний бортик — поверх зверька). BedSide — та же лежанка сбоку: так Майя несёт её в сцене.
// Координаты и размеры — BED в src/art/points.ts: единицы рисунка хомяка, начало — точка на подушке,
// куда ложится зверёк.

import { BED } from './points';

/** Бархат бортика — бордовый. */
const RIM = '#8e1533';
const RIM_LIGHT = '#b8304f';
const RIM_LINE = '#550a1c';
/** Подушка — алая. */
const CUSHION = '#c81f3e';
const STITCH = '#9c1330';
const BUTTON = '#4a0816';
const GOLD = '#e2b24c';
const GOLD_LIGHT = '#f7df93';
const GOLD_LINE = '#946414';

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
/** Рама под бархатом: тот же овал ниже на FRAME_H — видна золотой полосой вдоль низа, как стенка. */
const FRAME_H = 12;
const FRAME: Oval = { ...OUTER, cy: OUTER.cy + FRAME_H };

/**
 * Тень — след плоского дна на траве: овал рамы, чуть ниже и шире. Видна полоской вдоль всего низа,
 * а не пятнышком под нижней точкой — иначе кажется, что низ круглый и лежанка качается.
 */
const SHADOW: Oval = { cx: 0, cy: FRAME.cy + 10, rx: OUTER.rx + 6, ry: OUTER.ry - 4 };

/** Корона — посередине переднего бортика, вместо средней пуговицы. */
const CROWN_SCALE = 1.2;

/** Блик бархата на заднем бортике: ближе к внешнему краю (свет сверху), не задевает ни обводку, ни подушку. */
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
/** Золотая полоса рамы: между низом бархата и низом рамы. */
const FRAME_BAND = `M${-OUTER.rx} ${OUTER.cy} A${OUTER.rx} ${OUTER.ry} 0 0 0 ${OUTER.rx} ${OUTER.cy} V${FRAME.cy} A${FRAME.rx} ${FRAME.ry} 0 0 1 ${-FRAME.rx} ${FRAME.cy} Z`;

const BUTTON_XS = [-100, -50, 0, 50, 100];

/** Пуговица стяжки: тёмная пуговка и четыре складки бархата от неё. */
function TuftButton({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        d={`M${x - 8} ${y - 5} L${x + 8} ${y + 5} M${x - 8} ${y + 5} L${x + 8} ${y - 5}`}
        stroke={RIM_LINE}
        stroke-width={1.8}
        stroke-linecap="round"
        opacity={0.45}
      />
      <circle cx={x} cy={y} r={3.6} fill={BUTTON} />
      <circle cx={x - 1} cy={y - 1.2} r={1.1} fill={RIM_LIGHT} />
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
      <circle cx={0} cy={-2.5} r={2.4} fill={CUSHION} stroke="none" />
    </g>
  );
}

/** Задний бортик и подушка: рисуются до зверька. */
export function BedBack() {
  return (
    <g stroke-linejoin="round">
      <ellipse {...SHADOW} fill="#000000" opacity={0.13} />
      <ellipse {...OUTER} fill={RIM} stroke={RIM_LINE} stroke-width={4} />
      <path d={BACK_LIGHT} fill="none" stroke={RIM_LIGHT} stroke-width={8} stroke-linecap="round" />
      {BUTTON_XS.map((x) => (
        <TuftButton key={x} x={x * 0.9} y={ovalY(BACK_BUTTONS, x * 0.9, true)} />
      ))}
      {/* Подушка с золотым кантом и строчкой. */}
      <ellipse {...CUSHION_OVAL} fill={CUSHION} stroke={GOLD} stroke-width={3.4} />
      <ellipse cx={0} cy={-16} rx={92} ry={25} fill="none" stroke={STITCH} stroke-width={2.4} stroke-dasharray="7 6" stroke-linecap="round" />
    </g>
  );
}

/** Передний бортик и рама: рисуются поверх зверька. */
export function BedFront() {
  return (
    <g stroke-linejoin="round">
      <path d={FRAME_BAND} fill={GOLD} stroke={GOLD_LINE} stroke-width={3} />
      {/* Резьба рамы: бусины вдоль полосы и розетка посередине. */}
      {[-110, -75, -38, 38, 75, 110].map((x) => (
        <circle key={x} cx={x} cy={(ovalY(OUTER, x, false) + ovalY(FRAME, x, false)) / 2} r={2.3} fill={GOLD_LIGHT} stroke={GOLD_LINE} stroke-width={1.2} />
      ))}
      <circle cx={0} cy={OUTER.cy + OUTER.ry + FRAME_H / 2} r={5.5} fill={GOLD_LIGHT} stroke={GOLD_LINE} stroke-width={1.8} />
      <path d={FRONT} fill={RIM} stroke={RIM_LINE} stroke-width={4} />
      {/* Блик бархата вдоль верха переднего бортика. */}
      <path d="M-112 0 Q0 28 112 0" fill="none" stroke={RIM_LIGHT} stroke-width={8} stroke-linecap="round" />
      {BUTTON_XS.filter((x) => x !== 0).map((x) => (
        <TuftButton key={x} x={x} y={frontTopY(x) + (ovalY(OUTER, x, false) - frontTopY(x)) * 0.62} />
      ))}
      <Crown x={0} y={ovalY(OUTER, 0, false) - 9} />
    </g>
  );
}

/** Лежанка целиком, без зверька. */
export function Bed() {
  return (
    <g>
      <BedBack />
      <BedFront />
    </g>
  );
}

/** Сбоку: бархат и рама высотой SIDE_H, дно — на BED.base. */
const SIDE_H = 56;
const SIDE_BOTTOM = BED.base;
const SIDE_TOP = SIDE_BOTTOM - SIDE_H;
const SIDE_FRAME = 14;
const SIDE_SEAM = SIDE_BOTTOM - SIDE_FRAME;
/** Бархат сбоку: пухлый верх, подушки не видно — её закрывает бортик. */
const SIDE_VELVET = `M-150 ${SIDE_SEAM} V${SIDE_TOP + 18} Q-150 ${SIDE_TOP} -126 ${SIDE_TOP} Q0 ${SIDE_TOP - 5} 126 ${SIDE_TOP} Q150 ${SIDE_TOP} 150 ${SIDE_TOP + 18} V${SIDE_SEAM} Z`;
const SIDE_FRAME_PATH = `M-153 ${SIDE_SEAM} H153 V${SIDE_BOTTOM - 6} Q153 ${SIDE_BOTTOM} 147 ${SIDE_BOTTOM} H-147 Q-153 ${SIDE_BOTTOM} -153 ${SIDE_BOTTOM - 6} Z`;

/** Лежанка сбоку, без тени: Майя несёт её в сцене. */
export function BedSide() {
  return (
    <g stroke-linejoin="round">
      <path d={SIDE_VELVET} fill={RIM} stroke={RIM_LINE} stroke-width={4} />
      <path d={`M-118 ${SIDE_TOP + 9} Q0 ${SIDE_TOP + 4} 118 ${SIDE_TOP + 9}`} fill="none" stroke={RIM_LIGHT} stroke-width={7} stroke-linecap="round" />
      {BUTTON_XS.filter((x) => x !== 0).map((x) => (
        <TuftButton key={x} x={x} y={(SIDE_TOP + SIDE_SEAM) / 2 + 5} />
      ))}
      <Crown x={0} y={SIDE_SEAM - 4} />
      <path d={SIDE_FRAME_PATH} fill={GOLD} stroke={GOLD_LINE} stroke-width={3} />
      {[-120, -80, -40, 40, 80, 120].map((x) => (
        <circle key={x} cx={x} cy={SIDE_SEAM + SIDE_FRAME / 2} r={2.3} fill={GOLD_LIGHT} stroke={GOLD_LINE} stroke-width={1.2} />
      ))}
      <circle cx={0} cy={SIDE_SEAM + SIDE_FRAME / 2} r={5} fill={GOLD_LIGHT} stroke={GOLD_LINE} stroke-width={1.8} />
    </g>
  );
}
