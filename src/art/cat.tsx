// Кошка в SVG, в стиле хомяка (src/art/hamster.tsx; описание стиля — в maya-zoo-plan.md, шаг 10):
// большая круглая голова с треугольными ушами, грушевидное тело, хвост. Вид спереди с лёгким поворотом
// (мордочка чуть левее середины). Глаза с цветной радужкой и вытянутым зрачком, блики — как у хомяка.
// Раскраска = палитра + слои: полоски (серая), пятна (трёхцветная) или тёмные отметины (сиамская).
// У вислоухой своя форма ушей (folded): они сложены вперёд и лежат на голове.
// Больной: бледнее, полузакрытые грустные глаза, без румянца, грустный рот, капля пота.
//
// Точки, по которым сцены ставят кошку (нос и середина лежачей, низ стоящей), — в src/art/points.ts.

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Eye, Paw, Shadow, SweatDrop, mix, paler, type ArtProps, type EyeKind } from './common';

interface CatPalette {
  body: string;
  /** Грудка и светлая полоса живота. */
  belly: string;
  /** Светлые «подушечки» усов вокруг носа. */
  muzzle: string;
  earInner: string;
  nose: string;
  /** Лапки (у рыжей и серой — белые «носочки»). */
  paws: string;
  /** Зрачок. */
  eye: string;
  iris: string;
  cheek: string;
  outline: string;
  /** Рот, усы, брови. Без него — цвет обводки; у чёрной кошки светлее, иначе их не видно. */
  detail?: string;
  stripe: string;
  tail: string;
  /** Пятна трёхцветной: рыжие и тёмные. */
  patchA: string;
  patchB: string;
  /** Тёмные отметины сиамской: уши, маска на мордочке, передние лапы, хвост. */
  point: string;
  /** Передние лапы сидящей; без него — цвет шерсти. */
  legs?: string;
}

/**
 * Слои поверх основного рисунка: stripes — полоски, patches — рыжие и тёмные пятна,
 * points — тёмные уши и маска (лапы и хвост сиамской темнеют через палитру: legs, paws, tail).
 */
type CatLayer = 'stripes' | 'patches' | 'points';

interface CatColoring {
  palette: CatPalette;
  layers: readonly CatLayer[];
  /** Вислоухая: уши сложены вперёд и вниз. */
  folded?: boolean;
}

const PINK = { earInner: '#f6b3ad', nose: '#f294a8', cheek: '#ff9a9a' };

/** Палитры по id раскраски из src/config/species.ts. Новая раскраска в конфиге без палитры здесь — ошибка сборки. */
export const CAT_COLORINGS: Record<ColoringId<'cat'>, CatColoring> = {
  'gray-tabby': {
    palette: {
      ...PINK,
      body: '#b7bcc4',
      belly: '#f4f5f7',
      muzzle: '#f4f5f7',
      paws: '#f4f5f7',
      eye: '#24262b',
      iris: '#c8d660',
      outline: '#6e737d',
      stripe: '#7f858e',
      tail: '#b7bcc4',
      patchA: '#b7bcc4',
      patchB: '#b7bcc4',
      point: '#b7bcc4',
    },
    layers: ['stripes'],
  },
  black: {
    palette: {
      body: '#3c3943',
      belly: '#3c3943',
      muzzle: '#4d4956',
      earInner: '#a07888',
      nose: '#d38aa0',
      paws: '#3c3943',
      eye: '#141318',
      iris: '#f3cd4e',
      cheek: '#ff8fa3',
      outline: '#1c1a20',
      detail: '#c9c3d2',
      stripe: '#3c3943',
      tail: '#3c3943',
      patchA: '#3c3943',
      patchB: '#3c3943',
      point: '#3c3943',
    },
    layers: [],
  },
  'gray-fold': {
    palette: {
      body: '#8f98a6',
      belly: '#9ea6b3',
      muzzle: '#adb5c0',
      earInner: '#8f98a6',
      nose: '#4d535f',
      paws: '#9ea6b3',
      eye: '#24262b',
      iris: '#35cfc4',
      cheek: '#ff9a9a',
      outline: '#555c69',
      stripe: '#8f98a6',
      tail: '#8f98a6',
      patchA: '#8f98a6',
      patchB: '#8f98a6',
      point: '#8f98a6',
    },
    layers: [],
    folded: true,
  },
  calico: {
    palette: {
      ...PINK,
      body: '#fffaf4',
      belly: '#ffffff',
      muzzle: '#ffffff',
      paws: '#ffffff',
      eye: '#2b1a12',
      iris: '#9ad064',
      outline: '#b3a596',
      stripe: '#fffaf4',
      tail: '#f3a04e',
      patchA: '#f3a04e',
      patchB: '#4a454f',
      point: '#fffaf4',
    },
    layers: ['patches'],
  },
  siamese: {
    palette: {
      body: '#f7ecdc',
      belly: '#fdf6ec',
      muzzle: '#b08a70',
      earInner: '#c39a92',
      nose: '#7a5242',
      paws: '#a07a62',
      eye: '#1d2a3a',
      iris: '#6fb8ec',
      cheek: '#ff9a9a',
      outline: '#8f7058',
      detail: '#eadccb',
      stripe: '#f7ecdc',
      tail: '#a07a62',
      patchA: '#f7ecdc',
      patchB: '#f7ecdc',
      point: '#a07a62',
      legs: '#a07a62',
    },
    layers: ['points'],
  },
};

const FALLBACK: CatColoring = CAT_COLORINGS['gray-tabby'];

function sickPalette(p: CatPalette): CatPalette {
  return {
    body: paler(p.body),
    belly: paler(p.belly),
    muzzle: paler(p.muzzle),
    earInner: paler(p.earInner),
    nose: paler(p.nose),
    paws: paler(p.paws),
    eye: p.eye,
    iris: mix(p.iris, '#cfdadf', 0.3),
    cheek: p.cheek,
    outline: paler(p.outline, true),
    // Светлые усы чёрной кошки не бледнеют: на бледном теле их и так видно хуже.
    detail: p.detail,
    stripe: paler(p.stripe),
    tail: paler(p.tail),
    patchA: paler(p.patchA),
    patchB: paler(p.patchB),
    point: paler(p.point),
    legs: p.legs && paler(p.legs),
  };
}

export function Cat({ coloring, sick, pose }: ArtProps) {
  const c = CAT_COLORINGS[coloring as ColoringId<'cat'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  const look: Look = {
    p,
    sick,
    stripes: c.layers.includes('stripes'),
    patches: c.layers.includes('patches'),
    points: c.layers.includes('points'),
    folded: c.folded ?? false,
    clipId: `cat-clip-${useId()}`,
  };
  if (pose === 'lie') return <Lie {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: CatPalette;
  sick: boolean;
  stripes: boolean;
  patches: boolean;
  points: boolean;
  folded: boolean;
  /** id для clipPath: на странице много кошек, id не должны совпадать. */
  clipId: string;
}

/** Части позы: силуэт (уши, голова, тело — одна обводка), розовое в ушах, полоски и пятна по силуэту. */
interface Figure {
  /** Уши — треугольники силуэта. Отдельно: у сиамской они тёмные. */
  ears: readonly string[];
  /** Голова: середина и размер относительно сидящей. По ней ставятся уши вислоухой. */
  head: readonly [x: number, y: number, scale: number];
  /** Голова и тело; рисуются несколько раз (обводка, заливка, обрезка), поэтому функция. */
  shape: () => ComponentChildren;
  /** Маска сиамской вокруг носа: [x, y, rx, ry]. */
  mask: readonly [number, number, number, number];
  /** Розовое в ушах: треугольники чуть выше края головы, чтобы голова их не перекрывала. */
  innerEars: readonly string[];
  /** Полоски — толстые линии, обрезанные по силуэту. */
  stripes: readonly string[];
  /** Пятна трёхцветной: [x, y, rx, ry, цвет A или B]. */
  patches: readonly (readonly [number, number, number, number, 'A' | 'B'])[];
}

/**
 * Сложенные уши вислоухой: маленькие плоские треугольники по углам головы, немного выступают уголками, но не свисают по бокам.
 * ear — само ухо, rim — его нижний край (сверху ухо переходит в голову без линии). side: −1 — левое, 1 — правое.
 * Координаты внутри — от середины головы сидящей кошки.
 */
function foldedEar([cx, cy, scale]: Figure['head'], side: -1 | 1): { ear: string; rim: string } {
  const at = (x: number, y: number) => `${(cx + side * x * scale).toFixed(1)} ${(cy + y * scale).toFixed(1)}`;
  const edge = `C${at(45.4, -17.1)} ${at(36.4, -16.8)} ${at(29.9, -21.8)} C${at(27.2, -23.9)} ${at(25.5, -26.4)} ${at(24.7, -29.4)}`;
  return {
    ear: `M${at(22, -40)} C${at(28, -43.5)} ${at(36, -43)} ${at(41.5, -37.5)} C${at(46.5, -32.5)} ${at(49, -27.5)} ${at(49.5, -21.5)} ${edge} L${at(22, -40)} Z`,
    // Начало линии чуть за кончиком уха, под обводкой: иначе внутри уха виден бугорок.
    rim: `M${at(50.4, -20.3)} ${edge}`,
  };
}

/** Голова. У вислоухой она шире и с высокой круглой макушкой: она выше ушей, иначе верх кажется плоским. */
function Head({ folded, cx, cy, rx, ry }: { folded: boolean; cx: number; cy: number; rx: number; ry: number }) {
  return folded ? <ellipse cx={cx} cy={cy - ry * 0.05} rx={rx * 1.08} ry={ry * 1.08} /> : <ellipse cx={cx} cy={cy} rx={rx} ry={ry} />;
}

/** Силуэт с общей обводкой, полоски или пятна по нему, розовое в ушах. */
function Silhouette({ look, fig }: { look: Look; fig: Figure }) {
  const { p, stripes, patches, points, folded, clipId } = look;
  const foldedEars = folded ? [foldedEar(fig.head, -1), foldedEar(fig.head, 1)] : [];
  const earPaths = folded ? foldedEars.map((e) => e.ear) : fig.ears;
  const ears = (fill?: string) => earPaths.map((d) => <path key={d} d={d} fill={fill} />);
  const all = () => (
    <>
      {ears()}
      {fig.shape()}
    </>
  );
  return (
    <>
      <g fill={p.body} stroke={p.outline} stroke-width={6} stroke-linejoin="round">
        {all()}
      </g>
      {/* Уши заливаются отдельно, до головы: тёмные уши сиамской голова прикрывает снизу. */}
      {ears(points ? p.point : p.body)}
      <g fill={p.body}>{fig.shape()}</g>
      <defs>
        <clipPath id={clipId}>{all()}</clipPath>
      </defs>
      <g clip-path={`url(#${clipId})`}>
        {stripes &&
          fig.stripes.map((d) => <path key={d} d={d} fill="none" stroke={p.stripe} stroke-width={5} stroke-linecap="round" />)}
        {patches &&
          fig.patches.map(([cx, cy, rx, ry, k]) => (
            <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={k === 'A' ? p.patchA : p.patchB} />
          ))}
        {/* Маска в два тона: по краю светлее, у носа темнее — без градиента, но и без резкого «окошка». */}
        {points && (
          <>
            <ellipse cx={fig.mask[0]} cy={fig.mask[1] - 2} rx={fig.mask[2] + 9} ry={fig.mask[3] + 8} fill={mix(p.body, p.point, 0.4)} />
            <ellipse cx={fig.mask[0]} cy={fig.mask[1]} rx={fig.mask[2]} ry={fig.mask[3]} fill={p.point} />
          </>
        )}
      </g>
      {folded ? (
        // Сложенные уши лежат поверх головы, розового не видно.
        <>
          {ears(p.body)}
          {/* Край уха мягче обводки, ближе к цвету шерсти; обрезан по силуэту, чтобы не лечь на обводку светлым пятном. */}
          <g clip-path={`url(#${clipId})`} fill="none" stroke={mix(p.body, p.outline, 0.25)} stroke-width={2.8} stroke-linecap="round">
            {foldedEars.map((e) => (
              <path key={e.rim} d={e.rim} />
            ))}
          </g>
        </>
      ) : (
        <>
          {/* Розовое в ушах видно только на ушах: маска — уши белым, голова и тело чёрным. */}
          <defs>
            <mask id={`${clipId}-ears`}>
              <g fill="#ffffff">{ears()}</g>
              <g fill="#000000">{fig.shape()}</g>
            </mask>
          </defs>
          <g mask={`url(#${clipId}-ears)`}>
            {fig.innerEars.map((d) => (
              <path key={d} d={d} fill={p.earInner} stroke-linejoin="round" />
            ))}
          </g>
        </>
      )}
    </>
  );
}

// --- Позы ---

/** Сидит: голова на грушевидном теле, передние лапы прямо, хвост загибается вверх справа. */
function Stand(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: ['M55.6 69.8 L58.1 32.9 Q59.7 25.5 65.4 29.6 L88.4 49.2 Z', 'M109.4 48.2 L131.6 30.9 Q138.1 26 138.9 33.4 L140.6 67.8 Z'],
    shape: () => (
      <>
        <ellipse cx={102} cy={142} rx={48} ry={44} />
        <Head folded={look.folded} cx={98} cy={86} rx={48} ry={41} />
      </>
    ),
    head: [98, 86, 1],
    mask: [94, 96, 31, 25],
    innerEars: ['M62.2 57.5 L63.8 35.3 L78.6 47.6 Z', 'M118.4 46.5 L133.2 35.9 L134.8 57.2 Z'],
    stripes: [
      'M86 52 L88 63',
      'M98 48 L98 61',
      'M110 52 L108 63',
      'M51 88 L63 90',
      'M53 98 L64 98',
      'M145 86 L133 88',
      'M143 96 L132 96',
      'M55 128 Q66 133 70 126',
      'M54 147 Q66 152 70 145',
      'M58 166 Q68 169 72 162',
      'M149 128 Q138 133 134 126',
      'M150 147 Q138 152 134 145',
      'M146 166 Q136 169 132 162',
    ],
    patches: [
      [60, 50, 24, 26, 'A'],
      [140, 54, 20, 22, 'B'],
      [146, 150, 20, 30, 'A'],
      [58, 162, 14, 18, 'B'],
    ],
  };
  return (
    <g>
      <Shadow cx={102} cy={189} rx={56} />
      <Tail p={p} d="M138 176 C170 186 190 160 180 128 C176 114 166 106 158 112" />
      <Silhouette look={look} fig={fig} />
      <ellipse cx={96} cy={140} rx={26} ry={30} fill={p.belly} />
      <Leg p={p} x={72} />
      <Leg p={p} x={100} />
      <Paw x={82} y={182} rx={13} ry={7} toes fill={p.paws} line={p.outline} />
      <Paw x={110} y={182} rx={13} ry={7} toes fill={p.paws} line={p.outline} />
      {/* У вислоухой капля ниже: на обычном месте она закрывала бы сложенное ухо. */}
      <Face p={p} sick={sick} bigSmile={look.folded} place={{ x: 94, y: 99, scale: 1 }} eyes={sick ? 'sick' : 'open'} drop={look.folded ? [43, -15] : undefined} />
    </g>
  );
}

/**
 * Лежит «буханкой», мордочкой к нам вполоборота вправо: длинное тело с ровным низом, голова справа
 * поднята, передние лапки под мордочкой, хвост обёрнут вокруг тела спереди.
 */
function Lie(look: Look) {
  const { p, sick, clipId } = look;
  const body = () => <path d="M44 160 C22 158 18 122 44 110 C70 98 112 100 136 106 C160 112 170 138 164 160 Z" />;
  const fig: Figure = {
    ears: ['M114.5 92.2 L113.7 60.2 Q114.5 52.8 120.3 56.1 L137.5 75.8 Z', 'M158.3 76 L171.5 57.9 Q177.2 53 178.8 60.4 L179.7 94 Z'],
    shape: () => (
      <>
        {body()}
        <Head folded={look.folded} cx={146} cy={106} rx={38} ry={33} />
      </>
    ),
    head: [146, 106, 0.8],
    mask: [146, 113, 27, 21],
    innerEars: ['M118.6 82.4 L119.4 61.9 L130.9 73.3 Z', 'M164.1 73.5 L173.9 62 L175.6 83.4 Z'],
    stripes: [
      'M58 110 Q63 121 57 132',
      'M78 104 Q83 117 77 129',
      'M98 102 Q103 115 97 127',
      'M138 78 L140 88',
      'M147 76 L147 87',
      'M156 78 L154 88',
      'M184 104 L174 106',
      'M183 113 L174 113',
    ],
    patches: [
      [68, 114, 30, 18, 'A'],
      [104, 106, 14, 11, 'B'],
      [116, 62, 18, 20, 'A'],
      [178, 68, 16, 18, 'B'],
    ],
  };
  return (
    <g>
      <Shadow cx={100} cy={164} rx={82} />
      <Silhouette look={look} fig={fig} />
      <defs>
        <clipPath id={`${clipId}-belly`}>{body()}</clipPath>
      </defs>
      <path d="M0 142 C40 136 80 150 120 148 L200 148 L200 170 L0 170 Z" fill={p.belly} clip-path={`url(#${clipId}-belly)`} />
      {/* Хвост растёт из самой левой точки попы (x ≈ 26, y ≈ 139): левый край хвоста совпадает с краем тела,
          дальше хвост идёт вниз вдоль попы и вперёд по траве. */}
      <Tail p={p} d="M33.5 140 C32 160 50 167 110 163" />
      <Face p={p} sick={sick} bigSmile={look.folded} place={{ x: 146, y: 116, scale: 0.85 }} eyes={sick ? 'sick' : 'open'} drop={[-42, -8]} />
      <Paw x={132} y={159} rx={10} ry={5} toes fill={p.paws} line={p.outline} />
      <Paw x={158} y={159} rx={10} ry={5} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

/** Свернулась клубочком на руках: голова на круглом теле, хвост обёрнут спереди, глаза-дуги. */
function Held(look: Look) {
  const { p, sick, clipId } = look;
  const ball = () => <ellipse cx={104} cy={128} rx={58} ry={42} />;
  const fig: Figure = {
    ears: ['M56.9 83.7 L56.1 46.8 Q56.9 39.4 62.6 42.7 L83.1 62.3 Z', 'M106.9 60.3 L123.3 43.1 Q129 38.2 130.7 45.6 L133.1 81.7 Z'],
    shape: () => (
      <>
        {ball()}
        <Head folded={look.folded} cx={94} cy={94} rx={44} ry={38} />
      </>
    ),
    head: [94, 94, 0.92],
    mask: [94, 101, 28, 22],
    innerEars: ['M61 69.7 L61.8 46.8 L75.7 58.2 Z', 'M113.4 57.9 L124.9 48 L128.2 70.2 Z'],
    stripes: [
      'M84 62 L86 72',
      'M94 58 L94 70',
      'M104 62 L102 72',
      'M150 102 Q140 109 143 119',
      'M159 122 Q147 127 149 138',
      'M154 143 Q144 146 145 155',
    ],
    patches: [
      [60, 52, 22, 24, 'A'],
      [128, 52, 18, 20, 'B'],
      [150, 130, 22, 26, 'A'],
      [54, 140, 14, 18, 'B'],
    ],
  };
  return (
    <g>
      <Silhouette look={look} fig={fig} />
      <defs>
        <clipPath id={`${clipId}-ball`}>{ball()}</clipPath>
      </defs>
      <ellipse cx={112} cy={162} rx={42} ry={18} fill={p.belly} clip-path={`url(#${clipId}-ball)`} />
      <Tail p={p} d="M160 138 C170 170 122 178 82 172 C68 170 60 165 56 158" />
      {/* У вислоухой капля ниже: на обычном месте она закрывала бы сложенное ухо. */}
      <Face p={p} sick={sick} bigSmile={look.folded} place={{ x: 94, y: 104, scale: 0.9 }} eyes={sick ? 'sick' : 'happy'} drop={look.folded ? [41, -14] : undefined} />
      {/* Передние лапки лежат на хвосте. Под мордочкой они читались как пятачок. */}
      <Paw x={90} y={168} rx={11} ry={6} toes fill={p.paws} line={p.outline} />
      <Paw x={122} y={168} rx={11} ry={6} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

// --- Части ---

/** Хвост — толстая линия с обводкой и круглыми концами. */
function Tail({ p, d }: { p: CatPalette; d: string }) {
  return (
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d={d} stroke={p.outline} stroke-width={21} />
      <path d={d} stroke={p.tail} stroke-width={15} />
    </g>
  );
}

/** Передняя лапа сидящей кошки: от груди до земли. x — левый край. */
function Leg({ p, x }: { p: CatPalette; x: number }) {
  const fill = p.legs ?? p.body;
  return <rect x={x} y={134} width={20} height={50} rx={10} fill={fill} stroke={mix(fill, p.outline, 0.7)} stroke-width={2.2} />;
}

interface FaceProps {
  p: CatPalette;
  sick: boolean;
  /** (x, y) — нос, scale — размер относительно сидящей кошки. */
  place: { x: number; y: number; scale: number };
  eyes: EyeKind;
  /** Широкая улыбка потемнее: у вислоухой обычный рот в размере вольера не виден, и она кажется грустной. */
  bigSmile?: boolean;
  /** Где капля пота у больного, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: светлые подушечки усов, щёчки, глаза,
 * нос треугольником, рот «ω», усы.
 */
function Face({ p, sick, place, eyes, bigSmile, drop = [40, -30] }: FaceProps) {
  const line = p.detail ?? p.outline;
  return (
    <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
      <ellipse cx={-7.5} cy={6} rx={9.5} ry={7} fill={p.muzzle} />
      <ellipse cx={7.5} cy={6} rx={9.5} ry={7} fill={p.muzzle} />
      {/* Румянец только у здоровой. */}
      {!sick && (
        <>
          <ellipse cx={-30} cy={5} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
          <ellipse cx={30} cy={5} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
        </>
      )}
      <Eye x={-19} y={-15} r={7.5} kind={eyes} color={p.eye} line={line} iris={p.iris} />
      <Eye x={19} y={-15} r={7.5} kind={eyes} color={p.eye} line={line} iris={p.iris} />
      <path d="M-5.5 -2.5 Q0 -4.5 5.5 -2.5 Q3 2.5 0 3 Q-3 2.5 -5.5 -2.5 Z" fill={p.nose} />
      <ellipse cx={-1.8} cy={-1.8} rx={1.6} ry={0.9} fill="#ffffff" opacity={0.6} />
      {sick ? (
        <path d="M0 3 L0 6 M-5 10.5 Q0 6.5 5 10.5" fill="none" stroke={line} stroke-width={2} stroke-linecap="round" />
      ) : bigSmile ? (
        <path d="M0 3 L0 7 M-12.5 4 Q-7.5 14.5 0 7 Q7.5 14.5 12.5 4" fill="none" stroke={mix(line, p.eye, 0.6)} stroke-width={2.8} stroke-linecap="round" stroke-linejoin="round" />
      ) : (
        <path d="M0 3 L0 6.5 M-7 6.5 Q-3.5 11 0 6.5 Q3.5 11 7 6.5" fill="none" stroke={line} stroke-width={2} stroke-linecap="round" />
      )}
      <path
        d="M-15 3 L-40 -2 M-15 6.5 L-41 7 M-15 10 L-38 15 M15 3 L40 -2 M15 6.5 L41 7 M15 10 L38 15"
        stroke={line}
        stroke-width={1.4}
        stroke-linecap="round"
        opacity={0.6}
      />
      {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
    </g>
  );
}
