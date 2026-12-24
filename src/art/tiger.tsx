// Тигр в SVG, в стиле хомяка и кошки (src/art/hamster.tsx, src/art/cat.tsx; описание стиля — в maya-zoo-plan.md, шаг 10):
// большая широкая голова с круглыми ушами, грушевидное тело, толстые лапы, хвост с кольцами.
// От кошки отличается круглыми ушами, полосками на лбу и щеках, белыми пятнами над глазами и размером.
// Белые щёки по краям морды чуть-чуть выступают за голову и входят в силуэт с общей обводкой. Большие выпуклые
// щёки читались как хомячьи.
// Раскраски:
// - клубничная, как у настоящих клубничных (золотых) тигров: светлая абрикосово-розоватая шерсть, бледные
//   полосы цвета корицы, почти белые брюхо и морда, розовый нос, светло-зелёные глаза;
// - рыжая: обычный тигр, рыжий с тёмно-коричневыми полосами и бирюзовыми глазами;
// - клубничная голубоглазая: светлее и розовее клубничной, голубые глаза, полосок меньше и они изогнуты,
//   белые лапы и кончик хвоста.
// Больной: бледнее, полузакрытые грустные глаза, без румянца, грустный рот, капля пота.
//
// Точки, по которым сцены ставят тигра (нос и середина лежачего, низ стоящего), — в src/art/points.ts.

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Eye, Paw, Shadow, SweatDrop, mix, paler, type ArtProps, type EyeKind } from './common';

interface TigerPalette {
  body: string;
  /** Брюхо, белые щёки, мордочка вокруг носа, пятна над глазами. */
  white: string;
  earInner: string;
  nose: string;
  paws: string;
  /** Зрачок. */
  eye: string;
  iris: string;
  cheek: string;
  outline: string;
  stripe: string;
  /** Кончик хвоста другого цвета. Без него хвост до конца в кольцах. */
  tailTip?: string;
}

interface TigerColoring {
  palette: TigerPalette;
  /** Узор полосок: straight — частые, прямые на лбу; curved — их меньше, они длиннее и изогнуты. */
  pattern: 'straight' | 'curved';
  /** Полоски поверх румянца: румянец на тёмной полоске выглядит грязным пятном. */
  stripesOverBlush?: boolean;
}

/** Палитры по id раскраски из src/config/species.ts. Новая раскраска в конфиге без палитры здесь — ошибка сборки. */
export const TIGER_COLORINGS: Record<ColoringId<'tiger'>, TigerColoring> = {
  strawberry: {
    palette: {
      body: '#f7c6a3',
      white: '#fff6ee',
      earInner: '#f6b3ad',
      nose: '#f294a8',
      paws: '#fbe1cc',
      eye: '#2e3324',
      iris: '#b3dc8c',
      cheek: '#ff9a9a',
      outline: '#c08462',
      stripe: '#cc8a5e',
    },
    pattern: 'straight',
  },
  ginger: {
    palette: {
      body: '#f79a48',
      white: '#fffaf2',
      earInner: '#f9b9a4',
      nose: '#ee8391',
      paws: '#fde3c8',
      eye: '#2b211c',
      iris: '#3fd0c9',
      cheek: '#ff9a8a',
      outline: '#8a4a22',
      stripe: '#6e3c1e',
    },
    pattern: 'straight',
    stripesOverBlush: true,
  },
  'strawberry-blue-eyed': {
    palette: {
      body: '#fbcfc0',
      white: '#fffaf7',
      earInner: '#f7a9b4',
      nose: '#f0839d',
      paws: '#fffaf7',
      eye: '#24384f',
      iris: '#86cdf7',
      cheek: '#ff93a3',
      outline: '#bd7a6c',
      stripe: '#d98a7c',
      tailTip: '#fffaf7',
    },
    pattern: 'curved',
  },
};

const FALLBACK: TigerColoring = TIGER_COLORINGS.strawberry;

function sickPalette(p: TigerPalette): TigerPalette {
  return {
    body: paler(p.body),
    white: paler(p.white),
    earInner: paler(p.earInner),
    nose: paler(p.nose),
    paws: paler(p.paws),
    eye: p.eye,
    iris: mix(p.iris, '#cfdadf', 0.3),
    cheek: p.cheek,
    outline: paler(p.outline, true),
    stripe: paler(p.stripe),
    tailTip: p.tailTip && paler(p.tailTip),
  };
}

export function Tiger({ coloring, sick, pose }: ArtProps) {
  const c = TIGER_COLORINGS[coloring as ColoringId<'tiger'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  // Лежачий и на руках — с более тонкими тёмными линиями: в этих позах толстые линии делали рисунок грубым.
  const look: Look = { p, pattern: c.pattern, stripesOverBlush: c.stripesOverBlush ?? false, sick, clipId: `tiger-clip-${useId()}`, k: pose === 'stand' ? 1 : 0.75 };
  if (pose === 'lie') return <Lie {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: TigerPalette;
  pattern: TigerColoring['pattern'];
  stripesOverBlush: boolean;
  sick: boolean;
  /** id для clipPath: на странице много тигров, id не должны совпадать. */
  clipId: string;
  /** Толщина тёмных линий (обводка, полоски, рот, усы) относительно сидящего тигра. */
  k: number;
}

type Circle = readonly [number, number, number];
type Oval = readonly [number, number, number, number];

/** Части позы: силуэт (уши, голова, тело — одна обводка), розовое в ушах, белые щёки и полоски по силуэту. */
interface Figure {
  /** Круглые уши: [x, y, r]. */
  ears: readonly Circle[];
  /** Голова и тело; рисуются несколько раз (обводка, заливка, обрезка), поэтому функция. */
  shape: () => ComponentChildren;
  /** Розовое в ушах: [x, y, r], видно только там, где ухо не закрыто головой. */
  innerEars: readonly Circle[];
  /** Белые щёки по краям морды: [x, y, rx, ry]. Часть силуэта: выступают за голову совсем немного (на 3). */
  cheeks: readonly Oval[];
  /** Размер румянца позы: [rx, ry]. */
  blush: readonly [number, number];
  /** Полоски — толстые линии, обрезанные по силуэту. */
  stripes: readonly string[];
}

/** Белая полоска между румянцем и краем белой щеки со стороны носа, в единицах рисунка (200×200). */
const BLUSH_GAP = 1;

/** Силуэт с общей обводкой, белые щёки и полоски по нему, розовое в ушах. */
function Silhouette({ look, fig }: { look: Look; fig: Figure }) {
  const { p, clipId, k, sick, stripesOverBlush } = look;
  const ears = () => fig.ears.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />);
  const cheeks = (fill?: string) =>
    fig.cheeks.map(([cx, cy, rx, ry]) => <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} />);
  /** Голова, тело и щёки — без ушей. */
  const shape = () => (
    <>
      {fig.shape()}
      {cheeks()}
    </>
  );
  const all = () => (
    <>
      {ears()}
      {shape()}
    </>
  );
  const stripes = () =>
    fig.stripes.map((d) => (
      <path key={d} d={lengthen(d, (5.5 - 5.5 * k) / 2)} fill="none" stroke={p.stripe} stroke-width={5.5 * k} stroke-linecap="round" />
    ));
  return (
    <>
      <g fill={p.body} stroke={p.outline} stroke-width={6 * k} stroke-linejoin="round">
        {all()}
      </g>
      <g fill={p.body}>{all()}</g>
      {/* Розовое в ушах видно только на ушах: маска — уши белым, голова и тело чёрным. */}
      <defs>
        <mask id={`${clipId}-ears`}>
          <g fill="#ffffff">{ears()}</g>
          <g fill="#000000">{shape()}</g>
        </mask>
        <clipPath id={clipId}>{shape()}</clipPath>
      </defs>
      <g mask={`url(#${clipId}-ears)`}>
        {fig.innerEars.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={p.earInner} />
        ))}
      </g>
      <g clip-path={`url(#${clipId})`}>
        {cheeks(p.white)}
        {!stripesOverBlush && stripes()}
      </g>
      {/* Румянец только у здорового. Лежит на белой щеке; край со стороны носа идёт вдоль края щеки на расстоянии
          BLUSH_GAP: румянец чуть заходит за этот край и обрезается по щеке, уменьшенной на BLUSH_GAP.
          Первая щека — левая, нос справа от неё. */}
      {!sick &&
        fig.cheeks.map(([cx, cy, rx, ry], i) => {
          const [bx, by] = fig.blush;
          const inner = i === 0 ? cx + rx : cx - rx;
          const x = i === 0 ? inner - 0.55 * bx : inner + 0.55 * bx;
          const id = `${clipId}-cheek-${i}`;
          return (
            <g key={id}>
              <defs>
                <clipPath id={id}>
                  <ellipse cx={cx} cy={cy} rx={rx - BLUSH_GAP} ry={ry - BLUSH_GAP} />
                </clipPath>
              </defs>
              <ellipse cx={x} cy={cy} rx={bx} ry={by} fill={p.cheek} opacity={0.55} clip-path={`url(#${id})`} />
            </g>
          );
        })}
      {stripesOverBlush && <g clip-path={`url(#${clipId})`}>{stripes()}</g>}
    </>
  );
}

// --- Позы ---

/** Сидит: широкая голова на грушевидном теле, толстые передние лапы, хвост загибается вверх справа. */
function Stand(look: Look) {
  const { p, sick, k } = look;
  const fig: Figure = {
    ears: [
      [60, 54, 16],
      [136, 52, 15],
    ],
    shape: () => (
      <>
        <ellipse cx={102} cy={144} rx={50} ry={42} />
        <ellipse cx={98} cy={88} rx={52} ry={42} />
      </>
    ),
    innerEars: [
      [61, 55, 9],
      [135, 53, 8.5],
    ],
    cheeks: [
      [59, 104, 12, 10],
      [137, 104, 12, 10],
    ],
    blush: [8.9, 5.8],
    stripes: look.pattern === 'curved' ? [
      'M85 49 Q92 54 91 64',
      'M98 46 L98 57',
      'M111 49 Q104 54 105 64',
      'M46 84 Q56 82 63 87',
      'M150 82 Q140 80 133 85',
      'M50 102 L62 104',
      'M146 102 L134 104',
      'M52 132 Q66 144 75 132',
      'M53 156 Q66 167 75 155',
      'M152 132 Q140 144 131 132',
      'M152 156 Q140 167 131 155',
    ] : [
      'M90 50 L92 62',
      'M98 47 L98 61',
      'M106 50 L104 62',
      'M48 78 L64 82',
      'M46 90 L61 91',
      'M148 76 L132 80',
      'M150 88 L135 89',
      'M50 101 L62 103',
      'M146 101 L134 103',
      'M54 128 Q67 134 72 126',
      'M52 146 Q66 152 72 144',
      'M57 166 Q68 170 73 162',
      'M152 128 Q139 134 134 126',
      'M154 146 Q140 152 134 144',
      'M149 166 Q137 170 132 162',
    ],
  };
  return (
    <g>
      <Shadow cx={102} cy={189} rx={60} />
      <Tail p={p} k={k} rings={Array(6).fill(6)} d="M140 176 C172 186 192 158 182 126 C178 112 168 104 160 110" />
      <Silhouette look={look} fig={fig} />
      <ellipse cx={98} cy={146} rx={26} ry={30} fill={p.white} />
      <Leg p={p} x={70} />
      <Leg p={p} x={102} />
      <Paw x={82} y={182} rx={15} ry={8} toes fill={p.paws} line={p.outline} />
      <Paw x={114} y={182} rx={15} ry={8} toes fill={p.paws} line={p.outline} />
      <Face p={p} k={k} sick={sick} place={{ x: 94, y: 100, scale: 1.05 }} eyes={sick ? 'sick' : 'open'} />
    </g>
  );
}

/**
 * Лежит «буханкой», мордочкой к нам вполоборота вправо: длинное тело с ровным низом, голова справа
 * поднята, передние лапы под мордочкой, хвост обёрнут вокруг тела спереди.
 */
function Lie(look: Look) {
  const { p, sick, clipId, k } = look;
  const body = () => <path d="M44 160 C22 158 18 122 44 110 C70 98 112 100 136 106 C160 112 170 138 164 160 Z" />;
  const fig: Figure = {
    ears: [
      [120, 74, 13],
      [172, 73, 12],
    ],
    shape: () => (
      <>
        {body()}
        <ellipse cx={146} cy={106} rx={40} ry={34} />
      </>
    ),
    innerEars: [
      [121, 75, 7],
      [171, 74, 6.5],
    ],
    cheeks: [
      [115, 119, 9, 7.5],
      [177, 119, 9, 7.5],
    ],
    blush: [7.2, 4.7],
    stripes: look.pattern === 'curved' ? [
      'M46 112 Q58 124 46 137',
      'M70 105 Q82 118 70 132',
      'M94 102 Q106 115 94 129',
      'M135 78 Q141 82 140 90',
      'M146 75 L146 84',
      'M157 78 Q151 82 152 90',
      'M107 103 Q114 101 120 105',
      'M185 103 Q178 101 172 105',
      'M110 117 L120 118',
      'M182 117 L172 118',
    ] : [
      'M40 116 Q46 126 40 138',
      'M58 110 Q63 121 57 132',
      'M78 104 Q83 117 77 129',
      'M98 102 Q103 115 97 127',
      'M139 79 L141 89',
      'M146 76 L146 88',
      'M153 79 L151 89',
      'M108 98 L120 101',
      'M184 98 L172 101',
      'M110 113 L120 114',
      'M182 113 L172 114',
    ],
  };
  return (
    <g>
      <Shadow cx={100} cy={164} rx={84} />
      <Silhouette look={look} fig={fig} />
      <defs>
        <clipPath id={`${clipId}-belly`}>{body()}</clipPath>
      </defs>
      <path d="M0 142 C40 136 80 150 120 148 L200 148 L200 170 L0 170 Z" fill={p.white} clip-path={`url(#${clipId}-belly)`} />
      {/* Хвост растёт из самой левой точки попы: левый край хвоста совпадает с краем тела. */}
      <Tail p={p} k={k} rings={Array(5).fill(6 * k)} d="M33.5 140 C32 160 50 167 110 163" />
      <Face p={p} k={k} sick={sick} place={{ x: 146, y: 116, scale: 0.85 }} eyes={sick ? 'sick' : 'open'} drop={[-44, -8]} />
      <Paw x={130} y={159} rx={11} ry={5.5} toes fill={p.paws} line={p.outline} width={2.2 * k} />
      <Paw x={160} y={159} rx={11} ry={5.5} toes fill={p.paws} line={p.outline} width={2.2 * k} />
    </g>
  );
}

/** Свернулся клубочком на руках: голова на круглом теле, хвост обёрнут спереди, лапки на хвосте у живота, глаза-дуги. */
function Held(look: Look) {
  const { p, sick, clipId, k } = look;
  const ball = () => <ellipse cx={104} cy={128} rx={58} ry={42} />;
  const fig: Figure = {
    ears: [
      [60, 62, 14],
      [128, 62, 13],
    ],
    shape: () => (
      <>
        {ball()}
        <ellipse cx={94} cy={94} rx={46} ry={38} />
      </>
    ),
    innerEars: [
      [61, 63, 8],
      [127, 63, 7.5],
    ],
    cheeks: [
      [60, 107, 11.5, 9.5],
      [128, 107, 11.5, 9.5],
    ],
    blush: [7.65, 4.95],
    stripes: look.pattern === 'curved' ? [
      'M82 61 Q89 65 88 74',
      'M94 57 L94 67',
      'M106 61 Q99 65 100 74',
      'M48 90 Q55 88 61 92',
      'M140 90 Q133 88 127 92',
      'M50 105 L60 107',
      'M138 105 L128 107',
      'M154 108 Q141 114 146 127',
      'M160 130 Q146 136 150 149',
      'M52 128 Q62 132 64 140',
    ] : [
      'M86 62 L88 72',
      'M94 58 L94 71',
      'M102 62 L100 72',
      'M48 84 L61 87',
      'M140 84 L127 87',
      'M50 104 L60 106',
      'M138 104 L128 106',
      'M150 102 Q140 109 143 119',
      'M159 122 Q147 127 149 138',
      'M154 143 Q144 146 145 155',
      'M52 128 Q62 132 64 140',
    ],
  };
  return (
    <g>
      <Silhouette look={look} fig={fig} />
      <defs>
        <clipPath id={`${clipId}-ball`}>{ball()}</clipPath>
      </defs>
      <ellipse cx={112} cy={162} rx={42} ry={18} fill={p.white} clip-path={`url(#${clipId}-ball)`} />
      <BellyFluff p={p} k={k} />
      <Tail p={p} k={k} rings={Array(7).fill(6 * k)} d="M160 138 C170 170 122 178 82 172 C68 170 60 165 56 158" />
      <Face p={p} k={k} sick={sick} place={{ x: 94, y: 104, scale: 0.9 }} eyes={sick ? 'sick' : 'happy'} />
      {/* Обе лапки касаются живота. Правая раньше сидела ниже, за краем хвоста, и казалась отдельной от тела. */}
      <Paw x={90} y={166} rx={12} ry={6.5} toes fill={p.paws} line={p.outline} width={2.2 * k} />
      <Paw x={121} y={166} rx={12} ry={6.5} toes fill={p.paws} line={p.outline} width={2.2 * k} />
    </g>
  );
}

// --- Части ---

/**
 * Пушистое пузо на руках: крошечные зигзаги рядами — короткий почти белый ряд на белом животе и два ряда
 * чуть темнее шерсти на рыжей части пуза. Ряды — пологие дуги, зигзаги повёрнуты вдоль них, зубцами вверх.
 */
function BellyFluff({ p, k }: { p: TigerPalette; k: number }) {
  return (
    <>
      {/* На белом животе — почти белые, ряд короче рыжих. */}
      <Fluff color={mix(p.white, p.body, 0.45)} k={k} arc={[112, 155, 20, 3]} degs={[-150, -120, -90, -60, -30]} />
      {/* Нижний рыжий ряд, над белым животом. */}
      <Fluff color={mix(p.body, p.stripe, 0.35)} k={k} arc={[110, 146, 38, 10]} degs={[-150, -128, -106, -84, -62, -40]} />
      {/* Второй ряд, ещё выше, — вразбежку с первым. */}
      <Fluff color={mix(p.body, p.stripe, 0.35)} k={k} arc={[108, 135, 36, 10]} degs={[-139, -117, -95, -73, -51]} />
    </>
  );
}

/** Зигзаги по дуге: arc — эллипс [x, y, rx, ry], degs — углы на нём, в градусах. */
function Fluff({ color, k, arc, degs }: { color: string; k: number; arc: readonly [number, number, number, number]; degs: readonly number[] }) {
  const [cx, cy, rx, ry] = arc;
  return (
    <g fill="none" stroke={color} stroke-width={1.3 * k} stroke-linecap="round" stroke-linejoin="round">
      {degs.map((deg) => {
        const t = (deg * Math.PI) / 180;
        const x = cx + rx * Math.cos(t);
        const y = cy + ry * Math.sin(t);
        const angle = (Math.atan2(ry * Math.cos(t), -rx * Math.sin(t)) * 180) / Math.PI;
        return (
          <path
            key={deg}
            d="M-3 0 L-1.5 -1.6 L0 0 L1.5 -1.6 L3 0"
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`}
          />
        );
      })}
    </g>
  );
}

/** Середина первого кольца на хвосте и шаг между кольцами — вдоль хвоста, от основания. */
const RING_START = 13;
const RING_STEP = 18;

/**
 * Хвост — толстая линия с обводкой и кольцами-полосками (пунктир поперёк хвоста). k — толщина обводки,
 * rings — ширина каждого кольца от основания. Середины колец не зависят от ширины: тоньше кольцо — то же место.
 */
function Tail({ p, d, k, rings }: { p: TigerPalette; d: string; k: number; rings: readonly number[] }) {
  // Пунктир начинается с пустого штриха: первый промежуток — до первого кольца.
  const dashes: number[] = [0];
  let at = 0;
  rings.forEach((w, i) => {
    const center = RING_START + RING_STEP * i;
    dashes.push(center - w / 2 - at, w);
    at = center + w / 2;
  });
  dashes.push(1000);
  const { tailTip } = p;
  return (
    <g fill="none" stroke-linejoin="round">
      <path d={d} stroke={p.outline} stroke-width={17 + 6 * k} stroke-linecap="round" />
      <path d={d} stroke={p.body} stroke-width={17} stroke-linecap="round" />
      <path d={d} stroke={p.stripe} stroke-width={17} stroke-dasharray={dashes.join(' ')} />
      {/* Белый кончик: последние 12% длины хвоста, поверх кольца, если оно туда попало. */}
      {tailTip && <path d={d} pathLength={100} stroke={tailTip} stroke-width={17} stroke-linecap="round" stroke-dasharray="12 200" stroke-dashoffset={-88} />}
    </g>
  );
}

/**
 * Удлинить линию на e с каждого конца, по направлению линии у конца. Полоски с круглыми концами при
 * тонкой линии становятся короче (конец — полукруг радиусом в полтолщины); так видимая длина остаётся прежней.
 * d — «M x y L x y» или «M x y Q cx cy x y».
 */
function lengthen(d: string, e: number): string {
  if (e === 0) return d;
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const last = n.length - 2;
  const push = (x: number, y: number, fromX: number, fromY: number) => {
    const len = Math.hypot(x - fromX, y - fromY);
    return [x + ((x - fromX) / len) * e, y + ((y - fromY) / len) * e];
  };
  const [sx, sy] = push(n[0]!, n[1]!, n[2]!, n[3]!);
  const [ex, ey] = push(n[last]!, n[last + 1]!, n[last - 2]!, n[last - 1]!);
  const pts = [sx!, sy!, ...n.slice(2, last), ex!, ey!].map((v) => +v.toFixed(2));
  const cmd = d.includes('Q') ? 'Q' : 'L';
  return `M${pts[0]} ${pts[1]} ${cmd}${pts.slice(2).join(' ')}`;
}

/** Передняя лапа сидящего тигра: от груди до земли, толще кошачьей. x — левый край. */
function Leg({ p, x }: { p: TigerPalette; x: number }) {
  return <rect x={x} y={134} width={24} height={50} rx={12} fill={p.body} stroke={mix(p.body, p.outline, 0.7)} stroke-width={2.2} />;
}

interface FaceProps {
  p: TigerPalette;
  /** Толщина рта и усов относительно сидящего тигра. */
  k: number;
  sick: boolean;
  /** (x, y) — нос, scale — размер относительно сидящего тигра. */
  place: { x: number; y: number; scale: number };
  eyes: EyeKind;
  /** Где капля пота у больного, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: белые пятна над глазами, белая мордочка
 * вокруг носа, глаза, крупный розовый нос, рот «ω», усы.
 */
function Face({ p, k, sick, place, eyes, drop = [42, -30] }: FaceProps) {
  const line = p.outline;
  return (
    <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
      <ellipse cx={-19} cy={-27} rx={7} ry={4} fill={p.white} />
      <ellipse cx={19} cy={-27} rx={7} ry={4} fill={p.white} />
      <ellipse cx={-8.5} cy={6} rx={11} ry={8.5} fill={p.white} />
      <ellipse cx={8.5} cy={6} rx={11} ry={8.5} fill={p.white} />
      <ellipse cx={0} cy={12} rx={8} ry={5} fill={p.white} />
      {/* Румянец — на белых щеках, его рисует Silhouette. */}
      <Eye x={-19} y={-15} r={7.5} kind={eyes} color={p.eye} line={line} iris={p.iris} />
      <Eye x={19} y={-15} r={7.5} kind={eyes} color={p.eye} line={line} iris={p.iris} />
      <path d="M-7 -3 Q0 -5.5 7 -3 Q3.5 3 0 3.5 Q-3.5 3 -7 -3 Z" fill={p.nose} />
      <ellipse cx={-2.2} cy={-2.2} rx={1.8} ry={1} fill="#ffffff" opacity={0.6} />
      {sick ? (
        <path d="M0 3.5 L0 6.5 M-5 11 Q0 7 5 11" fill="none" stroke={line} stroke-width={2 * k} stroke-linecap="round" />
      ) : (
        <path d="M0 3.5 L0 7 M-7.5 7 Q-3.75 11.5 0 7 Q3.75 11.5 7.5 7" fill="none" stroke={line} stroke-width={2 * k} stroke-linecap="round" />
      )}
      <path
        d="M-17 3 L-42 -2 M-17 6.5 L-43 7 M-17 10 L-40 15 M17 3 L42 -2 M17 6.5 L43 7 M17 10 L40 15"
        stroke={line}
        stroke-width={1.4 * k}
        stroke-linecap="round"
        opacity={0.6}
      />
      {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
    </g>
  );
}
