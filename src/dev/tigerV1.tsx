// Первый вариант тигра (02.12.2026), сохранён для сравнения на review.html. В приложении не используется.
// Тигр в SVG, в стиле хомяка и кошки (src/art/hamster.tsx, src/art/cat.tsx; описание стиля — в maya-zoo-plan.md, шаг 10):
// большая широкая голова с круглыми ушами и белыми «бакенбардами» по бокам, грушевидное тело, толстые лапы,
// хвост с кольцами. От кошки отличается круглыми ушами, бакенбардами, полосками на лбу и щеках и размером.
// Раскраска одна — «клубничная», как у настоящих клубничных (золотых) тигров: светлая абрикосово-розоватая
// шерсть, бледные полосы цвета корицы, почти белые брюхо и морда, розовый нос, светло-зелёные глаза.
// Больной: бледнее, полузакрытые грустные глаза, без румянца, грустный рот, капля пота.
//
// Точки, по которым сцены ставят тигра (нос и середина лежачего, низ стоящего), — в src/art/points.ts.

import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { ColoringId } from '../config/species';
import { Eye, Paw, Shadow, SweatDrop, mix, paler, type ArtProps, type EyeKind } from '../art/common';

interface TigerPalette {
  body: string;
  /** Брюхо, бакенбарды, мордочка вокруг носа, пятна над глазами. */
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
}

interface TigerColoring {
  palette: TigerPalette;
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
  };
}

export function TigerV1({ coloring, sick, pose }: ArtProps) {
  const c = TIGER_COLORINGS[coloring as ColoringId<'tiger'>] ?? FALLBACK;
  const p = sick ? sickPalette(c.palette) : c.palette;
  const look: Look = { p, sick, clipId: `tiger-clip-${useId()}` };
  if (pose === 'lie') return <Lie {...look} />;
  if (pose === 'held') return <Held {...look} />;
  return <Stand {...look} />;
}

interface Look {
  p: TigerPalette;
  sick: boolean;
  /** id для clipPath: на странице много тигров, id не должны совпадать. */
  clipId: string;
}

type Circle = readonly [number, number, number];
type Oval = readonly [number, number, number, number];

/** Части позы: силуэт (уши, голова, бакенбарды, тело — одна обводка), розовое в ушах, белое и полоски по силуэту. */
interface Figure {
  /** Круглые уши: [x, y, r]. */
  ears: readonly Circle[];
  /** Голова, бакенбарды и тело; рисуются несколько раз (обводка, заливка, обрезка), поэтому функция. */
  shape: () => ComponentChildren;
  /** Розовое в ушах: [x, y, r], видно только там, где ухо не закрыто головой. */
  innerEars: readonly Circle[];
  /** Белые бакенбарды по бокам мордочки: [x, y, rx, ry]. */
  ruffs: readonly Oval[];
  /** Полоски — толстые линии, обрезанные по силуэту. */
  stripes: readonly string[];
}

/** Силуэт с общей обводкой, белое и полоски по нему, розовое в ушах. */
function Silhouette({ look, fig }: { look: Look; fig: Figure }) {
  const { p, clipId } = look;
  const ears = () => fig.ears.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />);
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
      <g fill={p.body}>{all()}</g>
      {/* Розовое в ушах видно только на ушах: маска — уши белым, голова и тело чёрным. */}
      <defs>
        <mask id={`${clipId}-ears`}>
          <g fill="#ffffff">{ears()}</g>
          <g fill="#000000">{fig.shape()}</g>
        </mask>
        <clipPath id={clipId}>{fig.shape()}</clipPath>
      </defs>
      <g mask={`url(#${clipId}-ears)`}>
        {fig.innerEars.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={p.earInner} />
        ))}
      </g>
      <g clip-path={`url(#${clipId})`}>
        {fig.ruffs.map(([cx, cy, rx, ry]) => (
          <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={p.white} />
        ))}
        {fig.stripes.map((d) => (
          <path key={d} d={d} fill="none" stroke={p.stripe} stroke-width={5.5} stroke-linecap="round" />
        ))}
      </g>
    </>
  );
}

// --- Позы ---

/** Сидит: широкая голова с бакенбардами на грушевидном теле, толстые передние лапы, хвост загибается вверх справа. */
function Stand(look: Look) {
  const { p, sick } = look;
  const fig: Figure = {
    ears: [
      [60, 54, 16],
      [136, 52, 15],
    ],
    shape: () => (
      <>
        <ellipse cx={102} cy={144} rx={50} ry={42} />
        <ellipse cx={98} cy={88} rx={52} ry={42} />
        <ellipse cx={54} cy={106} rx={16} ry={14} />
        <ellipse cx={142} cy={106} rx={16} ry={14} />
      </>
    ),
    innerEars: [
      [61, 55, 9],
      [135, 53, 8.5],
    ],
    ruffs: [
      [58, 108, 22, 15],
      [138, 108, 22, 15],
    ],
    stripes: [
      'M90 50 L92 62',
      'M98 47 L98 61',
      'M106 50 L104 62',
      'M48 78 L64 82',
      'M46 90 L61 91',
      'M148 76 L132 80',
      'M150 88 L135 89',
      'M38 106 Q50 104 58 110',
      'M158 106 Q146 104 138 110',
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
      <Tail p={p} d="M140 176 C172 186 192 158 182 126 C178 112 168 104 160 110" />
      <Silhouette look={look} fig={fig} />
      <ellipse cx={98} cy={146} rx={26} ry={30} fill={p.white} />
      <Leg p={p} x={70} />
      <Leg p={p} x={102} />
      <Paw x={82} y={182} rx={15} ry={8} toes fill={p.paws} line={p.outline} />
      <Paw x={114} y={182} rx={15} ry={8} toes fill={p.paws} line={p.outline} />
      <Face p={p} sick={sick} place={{ x: 94, y: 100, scale: 1.05 }} eyes={sick ? 'sick' : 'open'} />
    </g>
  );
}

/**
 * Лежит «буханкой», мордочкой к нам вполоборота вправо: длинное тело с ровным низом, голова справа
 * поднята, передние лапы под мордочкой, хвост обёрнут вокруг тела спереди.
 */
function Lie(look: Look) {
  const { p, sick, clipId } = look;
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
        <ellipse cx={113} cy={121} rx={13} ry={11} />
        <ellipse cx={179} cy={121} rx={13} ry={11} />
      </>
    ),
    innerEars: [
      [121, 75, 7],
      [171, 74, 6.5],
    ],
    ruffs: [
      [118, 123, 17, 12],
      [174, 123, 17, 12],
    ],
    stripes: [
      'M40 116 Q46 126 40 138',
      'M58 110 Q63 121 57 132',
      'M78 104 Q83 117 77 129',
      'M98 102 Q103 115 97 127',
      'M139 79 L141 89',
      'M146 76 L146 88',
      'M153 79 L151 89',
      'M108 98 L120 101',
      'M184 98 L172 101',
      'M102 120 Q110 118 118 123',
      'M190 120 Q182 118 174 123',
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
      <Tail p={p} d="M33.5 140 C32 160 50 167 110 163" />
      <Face p={p} sick={sick} place={{ x: 146, y: 116, scale: 0.85 }} eyes={sick ? 'sick' : 'open'} drop={[-44, -8]} />
      <Paw x={130} y={159} rx={11} ry={5.5} toes fill={p.paws} line={p.outline} />
      <Paw x={160} y={159} rx={11} ry={5.5} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

/** Свернулся клубочком на руках: голова с бакенбардами на круглом теле, хвост обёрнут спереди, глаза-дуги. */
function Held(look: Look) {
  const { p, sick, clipId } = look;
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
        <ellipse cx={54} cy={108} rx={13} ry={11} />
        <ellipse cx={134} cy={108} rx={13} ry={11} />
      </>
    ),
    innerEars: [
      [61, 63, 8],
      [127, 63, 7.5],
    ],
    ruffs: [
      [59, 110, 18, 12],
      [129, 110, 18, 12],
    ],
    stripes: [
      'M86 62 L88 72',
      'M94 58 L94 71',
      'M102 62 L100 72',
      'M48 84 L61 87',
      'M140 84 L127 87',
      'M42 107 Q51 105 58 111',
      'M146 107 Q137 105 130 111',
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
      <Tail p={p} d="M160 138 C170 170 122 178 82 172 C68 170 60 165 56 158" />
      <Face p={p} sick={sick} place={{ x: 94, y: 104, scale: 0.9 }} eyes={sick ? 'sick' : 'happy'} />
      <Paw x={90} y={168} rx={12} ry={6.5} toes fill={p.paws} line={p.outline} />
      <Paw x={122} y={169} rx={12} ry={6.5} toes fill={p.paws} line={p.outline} />
    </g>
  );
}

// --- Части ---

/** Хвост — толстая линия с обводкой и кольцами-полосками (пунктир поперёк хвоста). */
function Tail({ p, d }: { p: TigerPalette; d: string }) {
  return (
    <g fill="none" stroke-linejoin="round">
      <path d={d} stroke={p.outline} stroke-width={23} stroke-linecap="round" />
      <path d={d} stroke={p.body} stroke-width={17} stroke-linecap="round" />
      <path d={d} stroke={p.stripe} stroke-width={17} stroke-dasharray="6 12" stroke-dashoffset={-10} />
    </g>
  );
}

/** Передняя лапа сидящего тигра: от груди до земли, толще кошачьей. x — левый край. */
function Leg({ p, x }: { p: TigerPalette; x: number }) {
  return <rect x={x} y={134} width={24} height={50} rx={12} fill={p.body} stroke={mix(p.body, p.outline, 0.7)} stroke-width={2.2} />;
}

interface FaceProps {
  p: TigerPalette;
  sick: boolean;
  /** (x, y) — нос, scale — размер относительно сидящего тигра. */
  place: { x: number; y: number; scale: number };
  eyes: EyeKind;
  /** Где капля пота у больного, в координатах мордочки (от носа). По умолчанию — на виске у правого глаза. */
  drop?: readonly [number, number];
}

/**
 * Мордочка. Координаты внутри — от носа (0, 0). Слои снизу вверх: белые пятна над глазами, белая мордочка
 * вокруг носа, щёчки, глаза, крупный розовый нос, рот «ω», усы.
 */
function Face({ p, sick, place, eyes, drop = [42, -30] }: FaceProps) {
  const line = p.outline;
  return (
    <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
      <ellipse cx={-19} cy={-27} rx={7} ry={4} fill={p.white} />
      <ellipse cx={19} cy={-27} rx={7} ry={4} fill={p.white} />
      <ellipse cx={-8.5} cy={6} rx={11} ry={8.5} fill={p.white} />
      <ellipse cx={8.5} cy={6} rx={11} ry={8.5} fill={p.white} />
      <ellipse cx={0} cy={12} rx={8} ry={5} fill={p.white} />
      {/* Румянец только у здорового. */}
      {!sick && (
        <>
          <ellipse cx={-30} cy={5} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
          <ellipse cx={30} cy={5} rx={8.5} ry={5.5} fill={p.cheek} opacity={0.55} />
        </>
      )}
      <Eye x={-19} y={-15} r={7.5} kind={eyes} color={p.eye} line={line} iris={p.iris} />
      <Eye x={19} y={-15} r={7.5} kind={eyes} color={p.eye} line={line} iris={p.iris} />
      <path d="M-7 -3 Q0 -5.5 7 -3 Q3.5 3 0 3.5 Q-3.5 3 -7 -3 Z" fill={p.nose} />
      <ellipse cx={-2.2} cy={-2.2} rx={1.8} ry={1} fill="#ffffff" opacity={0.6} />
      {sick ? (
        <path d="M0 3.5 L0 6.5 M-5 11 Q0 7 5 11" fill="none" stroke={line} stroke-width={2} stroke-linecap="round" />
      ) : (
        <path d="M0 3.5 L0 7 M-7.5 7 Q-3.75 11.5 0 7 Q3.75 11.5 7.5 7" fill="none" stroke={line} stroke-width={2} stroke-linecap="round" />
      )}
      <path
        d="M-17 3 L-42 -2 M-17 6.5 L-43 7 M-17 10 L-40 15 M17 3 L42 -2 M17 6.5 L43 7 M17 10 L40 15"
        stroke={line}
        stroke-width={1.4}
        stroke-linecap="round"
        opacity={0.6}
      />
      {sick && <SweatDrop x={drop[0]} y={drop[1]} />}
    </g>
  );
}
