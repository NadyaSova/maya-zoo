// Зимний вольер: снег на заборе, крышах, кустах и камнях, мишура, венки, шары, снеговик, снегопад и следы на снегу.
// SPEC.md, раздел «Зима». Белый фон — .enclosure.winter в src/styles.css. Предметы, на которых лежит снег, — в lawn.tsx,
// house.tsx и bell.tsx: здесь только то, что добавляется к ним зимой, в координатах их рисунков.

import { createRng } from '../logic/rng';

/** Шары, коробки и ленты: цвет и обводка. */
const BALLS = [
  ['#e8505b', '#a32a3a'],
  ['#ffd45c', '#b27a14'],
  ['#5aa9e0', '#2b6596'],
  ['#57ba80', '#22633f'],
  ['#8a7be0', '#4c3fa0'],
  ['#ffffff', '#8fb2d1'],
] as const;

/** Снежная шапка или сугроб. Цвета — .snow в src/styles.css: в новогодний вечер они другие. */
function Snow({ d, w = 4, transform }: { d: string; w?: number; transform?: string }) {
  return <path class="snow" d={d} stroke-width={w} stroke-linejoin="round" transform={transform} />;
}

/** Ёлочный шар: середина, радиус, номер цвета в BALLS. */
type BallAt = readonly [x: number, y: number, r: number, color: 0 | 1 | 2 | 3 | 4];

function Balls({ list }: { list: readonly BallAt[] }) {
  return (
    <>
      {list.map(([x, y, r, color]) => {
        const [fill, line] = BALLS[color];
        return (
          <g key={`${x},${y}`} transform={`translate(${x} ${y}) scale(${r / 10})`}>
            <rect x={-2.8} y={-13.5} width={5.6} height={5} fill="#ffd45c" stroke="#a87418" stroke-width={1.4} />
            <circle r={10} fill={fill} stroke={line} stroke-width={2.5} />
            <ellipse cx={-3.5} cy={-3.8} rx={2.8} ry={2} fill="#ffffff" opacity={0.85} transform="rotate(-35 -3.5 -3.8)" />
          </g>
        );
      })}
    </>
  );
}

/** Бант (обычно красный), узел — в начале координат. */
export function Bow({ transform, fill = '#e8505b', line = '#a32a3a' }: { transform: string; fill?: string; line?: string }) {
  return (
    <g transform={transform} fill={fill} stroke={line} stroke-width={2.6} stroke-linejoin="round">
      <path d="M-3 3 L-13 22 L-6 20 L-2 25 L2 5 Z" />
      <path d="M3 3 L13 22 L6 20 L2 25 L-2 5 Z" />
      <path d="M0 0 Q-10 -14 -21 -9 Q-25 0 -21 9 Q-10 12 0 0 Z" />
      <path d="M0 0 Q10 -14 21 -9 Q25 0 21 9 Q10 12 0 0 Z" />
      <circle r={5} />
    </g>
  );
}

// ---------- забор ----------

/** Рисунок забора зимой: ширина и высота в px вольера на планшете 1204×681. */
const FENCE = { w: 1011, h: 68.1 };
/** Середина столбика (столбики — как в lawn.tsx, Fence). */
const postX = (i: number) => ((20 + i * 68.5) * FENCE.w) / 1000;
const POSTS = Array.from({ length: 15 }, (_, i) => i);
const RAILS = [23, 43.5];

const n1 = (n: number) => +n.toFixed(1);
const TINSEL_TOP = 25;
const TINSEL_SAG = 20;
/** Длина иголок мишуры. */
const NEEDLE = 11.5;

/**
 * Пушистая мишура вдоль всего забора, верх волны — на каждом втором столбике: плотная середина и иголки поперёк неё
 * в обе стороны, у половины — серебряные кончики. Считается один раз, когда впервые понадобилась.
 */
function makeTinsel() {
  const rng = createRng(7);
  const span = postX(2) - postX(0);
  const wave = (x: number) => {
    const a = ((x - postX(0)) / span) * Math.PI * 2;
    const slope = (TINSEL_SAG / 2) * Math.sin(a) * ((Math.PI * 2) / span);
    return { x, y: TINSEL_TOP + (TINSEL_SAG / 2) * (1 - Math.cos(a)), normal: Math.atan(slope) + Math.PI / 2 };
  };
  const needles = ['', ''];
  let tips = '';
  const count = 560;
  for (let i = 0; i < count; i++) {
    const p = wave(-12 + (i * (FENCE.w + 25)) / count);
    for (const side of [1, -1]) {
      const r = NEEDLE + rng() * 3.5;
      const a = p.normal + (rng() - 0.5) * 0.7;
      const end = (len: number) => `${n1(p.x + side * len * Math.cos(a))} ${n1(p.y + side * len * Math.sin(a))}`;
      needles[i % 2] += `M${n1(p.x)} ${n1(p.y)}L${end(r)}`;
      if (i % 2) tips += `M${end(r - 4)}L${end(r)}`;
    }
  }
  const core = Array.from({ length: 105 }, (_, i) => wave(-12 + i * 10)).map((p) => `${n1(p.x)} ${n1(p.y)}`);
  return { core: `M${core.join('L')}`, dark: needles[0]!, light: needles[1]!, tips };
}
let tinsel: ReturnType<typeof makeTinsel> | undefined;

/** Снег на заборе и зелёная с серебром мишура с красными бантами. Растягивается вместе с забором. */
export function WinterFence() {
  const t = (tinsel ??= makeTinsel());
  return (
    <svg class="lawn-fence winter-fence" viewBox={`0 0 ${FENCE.w} ${FENCE.h}`} preserveAspectRatio="none">
      {POSTS.slice(1).flatMap((i) =>
        RAILS.map((y) => {
          const [a, b] = [postX(i - 1), postX(i)];
          return <Snow key={`${i}:${y}`} w={2} d={`M${a + 12} ${y + 1} Q${a + 20} ${y - 6} ${a + 34} ${y - 4} T${b - 12} ${y + 1} Z`} />;
        }),
      )}
      {POSTS.map((i) => (
        <Snow key={i} w={2.4} transform={`translate(${postX(i)} 0)`} d="M-14 15 Q-13 1 0 -3 Q13 1 14 15 Q9 21 5 14 Q0 9 -4 16 Q-10 22 -14 15 Z" />
      ))}
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d={t.core} stroke="#1f6a3c" stroke-width={NEEDLE * 1.3} />
        <path d={t.dark} stroke="#23743f" stroke-width={2.2} />
        <path d={t.light} stroke="#46b06a" stroke-width={1.7} />
        <path d={t.tips} stroke="#f2faff" stroke-width={1.8} />
      </g>
      {POSTS.filter((i) => i % 2 === 0).map((i) => (
        <Bow key={i} transform={`translate(${postX(i)} 24) scale(0.72)`} />
      ))}
    </svg>
  );
}

// ---------- кусты и камни ----------

/** Снег и шары на кусте в углу (lawn.tsx, Bush). */
export function BushWinter() {
  return (
    <>
      <Snow w={5} d="M12 68 Q16 36 50 36 Q64 5 100 5 Q138 5 152 36 Q184 36 190 68 Q179 80 168 66 Q158 58 148 68 Q138 80 128 58 Q118 44 104 54 Q92 65 80 52 Q70 44 62 62 Q52 79 40 64 Q28 56 12 68 Z" />
      <Balls list={[[36, 92, 10, 0], [70, 88, 10, 1], [98, 104, 10, 2], [124, 82, 10, 0], [160, 94, 10, 1]]} />
    </>
  );
}

/** Снег на камне (lawn.tsx, Rock). */
export function RockSnow() {
  return <Snow d="M14 48 Q24 17 56 15 Q96 14 110 48 Q100 56 90 46 Q78 37 68 46 Q56 55 46 44 Q30 38 14 48 Z" />;
}

/** Снег на листьях куста с колокольчиком: место и масштаб. */
const BELL_BUSH_SNOW = [
  [160, 40, 1.15],
  [102, 58, 0.95],
  [218, 58, 0.95],
  [58, 104, 0.8],
  [262, 104, 0.8],
  [130, 92, 0.75],
  [190, 92, 0.75],
] as const;

/** Снег и шары на кусте с колокольчиком и фонариком (bell.tsx, BellBush). */
export function BellBushWinter() {
  return (
    <>
      {BELL_BUSH_SNOW.map(([x, y, s]) => (
        <Snow
          key={`${x},${y}`}
          w={3.4}
          transform={`translate(${x} ${y}) scale(${s})`}
          d="M-34 6 Q-30 -14 -10 -14 Q2 -24 16 -13 Q34 -12 34 7 Q26 16 18 7 Q8 0 0 9 Q-10 18 -18 7 Q-26 2 -34 6 Z"
        />
      ))}
      <Balls
        list={[
          [120, 132, 12, 0],
          [200, 134, 12, 1],
          [160, 122, 11, 2],
          [160, 176, 13, 0],
          [106, 188, 11, 1],
          [214, 190, 11, 2],
          [60, 150, 10, 2],
          [260, 150, 10, 0],
          [140, 214, 10, 3],
          [186, 216, 10, 3],
        ]}
      />
    </>
  );
}

// ---------- новогодняя ёлка ----------

/** Ярусы ёлки снизу вверх: верхушка, полуширина, низ, цвет. */
const TIERS = [
  { apex: 110, w: 138, y: 206, fill: '#3f9a62' },
  { apex: 74, w: 116, y: 150, fill: '#46a56b' },
  { apex: 40, w: 90, y: 98, fill: '#4eb076' },
  { apex: 14, w: 56, y: 56, fill: '#57ba80' },
];
/** Нити гирлянды и лампочки на них. */
const STRINGS = ['M112 58 Q160 84 208 58', 'M80 98 Q160 140 240 98', 'M56 150 Q160 196 264 150', 'M34 204 Q160 258 286 204'];
const BULB_COLORS = ['#ffd45c', '#ff7b86', '#7fe0a4', '#8fd0ff', '#ffb163'];
const BULBS = [
  [136, 64], [160, 71], [184, 64],
  [104, 104], [132, 115], [160, 119], [188, 115], [216, 104],
  [104, 162], [132, 170], [160, 173], [188, 170], [216, 162],
  [58, 214], [84, 223], [112, 228], [142, 231], [178, 231], [208, 228], [236, 223], [262, 214],
] as const;

/** Подарок: место (середина низа), ширина и высота коробки, цвета коробки и ленты — номера в BALLS. */
type GiftAt = readonly [x: number, y: number, w: number, h: number, box: keyof typeof BALLS & number, ribbon: keyof typeof BALLS & number];
/** Подарки у ёлки, от дальних к ближним. */
const GIFTS: readonly GiftAt[] = [
  [36, 240, 48, 52, 4, 1],
  [286, 240, 48, 48, 0, 1],
  [112, 244, 44, 42, 2, 1],
  [212, 244, 44, 40, 3, 0],
  [162, 250, 50, 46, 0, 1],
  [2, 254, 40, 32, 3, 1],
  [322, 254, 40, 34, 2, 1],
  [78, 260, 48, 32, 1, 0],
  [246, 260, 48, 32, 4, 1],
];

function Gift({ at: [x, y, w, h, box, ribbon] }: { at: GiftAt }) {
  const [fill, line] = BALLS[box]!;
  const [tape, tapeLine] = BALLS[ribbon]!;
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx={w * 0.62} ry={4.5} fill="#33557a" opacity={0.18} />
      <g fill={fill} stroke={line} stroke-width={3} stroke-linejoin="round">
        <rect x={-w / 2} y={-h} width={w} height={h} />
        <rect x={-w / 2 - 3} y={-h - 3} width={w + 6} height={10} rx={2} />
      </g>
      <rect x={-4.5} y={-h - 3} width={9} height={h + 3} fill={tape} stroke={tapeLine} stroke-width={1.8} />
      <Bow transform={`translate(0 ${-h - 5}) scale(0.75)`} fill={tape} line={tapeLine} />
    </g>
  );
}

/** Тёплое сияние: градиент для огоньков. */
function GlowDefs() {
  return (
    <defs>
      <radialGradient id="warm-glow">
        <stop offset="0" stop-color="#ffe9a8" stop-opacity={0.95} />
        <stop offset="0.5" stop-color="#ffd878" stop-opacity={0.45} />
        <stop offset="1" stop-color="#ffd878" stop-opacity={0} />
      </radialGradient>
    </defs>
  );
}

/** Лампочка гирлянды с сиянием: место цоколя, номер цвета. */
function Bulb({ x, y, color, scale }: { x: number; y: number; color: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy={5} r={17} fill="url(#warm-glow)" />
      <rect x={-3} y={-2} width={6} height={5} fill="#3b4a6b" />
      <path d="M0 2 C6 4 7 12 0 16 C-7 12 -6 4 0 2 Z" fill={BULB_COLORS[color % BULB_COLORS.length]} stroke="#ffffff" stroke-width={1.2} />
    </g>
  );
}

/**
 * Новогодняя ёлка с горой подарков: стоит вместо куста, в координатах его рисунка (bell.tsx, BUSH). Колокольчик
 * и фонарик висят там же, где на кусте, — на концах веток второго снизу яруса. Подарки чуть выходят за рисунок.
 */
export function NewYearTree() {
  return (
    <svg class="new-year-tree" viewBox="0 0 320 250" aria-hidden="true">
      <GlowDefs />
      <ellipse cx={160} cy={130} rx={190} ry={150} fill="url(#warm-glow)" opacity={0.55} />
      <ellipse cx={160} cy={250} rx={230} ry={40} fill="url(#warm-glow)" opacity={0.8} />
      <ellipse cx={160} cy={243} rx={130} ry={8} fill="#33557a" opacity={0.16} />
      <rect x={146} y={218} width={28} height={25} fill="#a9744a" stroke="#6f4627" stroke-width={5} />
      {TIERS.map(({ apex, w, y, fill }) => {
        const edge = (k: number, dy: number) => `${n1(160 + w * k)} ${y + dy}`;
        return (
          <g key={y}>
            <path
              d={`M160 ${apex} L${edge(1, 0)} Q${162 + w} ${y + 17} ${edge(0.82, 13)} Q${edge(0.62, 25)} ${edge(0.42, 15)} Q${edge(0.2, 27)} ${edge(0, 17)} Q${edge(-0.2, 27)} ${edge(-0.42, 15)} Q${edge(-0.62, 25)} ${edge(-0.82, 13)} Q${158 - w} ${y + 17} ${edge(-1, 0)} Z`}
              fill={fill}
              stroke="#22633f"
              stroke-width={5}
              stroke-linejoin="round"
            />
            {[1, -1].map((side) => (
              <Snow
                key={side}
                w={3}
                transform={`translate(160 ${y}) scale(${side} 1) translate(${w} 0)`}
                d="M0 0 L-34 -26 Q-42 -14 -32 -8 Q-22 -12 -16 2 Q-8 12 0 0 Z"
              />
            ))}
          </g>
        );
      })}
      <g fill="none" stroke="#ffe9a8" stroke-width={3} stroke-linecap="round" opacity={0.9}>
        {STRINGS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {BULBS.map(([x, y], i) => (
        <Bulb key={i} x={x} y={y - 4} color={i} scale={0.95} />
      ))}
      <circle cx={160} cy={16} r={40} fill="url(#warm-glow)" />
      <Balls
        list={[
          [160, 47, 7.5, 2],
          [141, 53, 7, 1],
          [179, 53, 7, 4],
          [160, 95, 8.5, 0],
          [137, 88, 8, 2],
          [183, 88, 8, 2],
          [115, 95, 8, 1],
          [205, 95, 8, 4],
          [126, 142, 11, 1],
          [194, 142, 11, 4],
          [160, 152, 11, 2],
          [92, 192, 12, 4],
          [140, 200, 12, 0],
          [184, 200, 12, 1],
          [230, 192, 12, 0],
        ]}
      />
      <g transform="translate(160 18) scale(0.95)" stroke-linecap="round" stroke-linejoin="round" stroke-width={3}>
        <path d="M0 -20 L5.6 -7 L19.5 -6 L9 3.2 L12.2 17 L0 9.8 L-12.2 17 L-9 3.2 L-19.5 -6 L-5.6 -7 Z" fill="#e8505b" stroke="#a32a3a" />
        <path d="M-6 -7 L0 -13" stroke="#ffb3b8" />
      </g>
      {GIFTS.map((at) => (
        <Gift key={`${at[0]},${at[1]}`} at={at} />
      ))}
    </svg>
  );
}

/** Рисунок санок: стоят в (0, 0). Место в вольере — ui/layout.ts, sledPlace. */
export const SLED = { left: -70, top: -94, w: 140, h: 102 };

/** Санки с двумя подарками. */
export function Sled() {
  const runner = 'M-58 -4 L48 -4 Q68 -4 64 -24';
  return (
    <svg viewBox={`${SLED.left} ${SLED.top} ${SLED.w} ${SLED.h}`} aria-hidden="true">
      <ellipse cy={1} rx={66} ry={6} fill="#33557a" opacity={0.16} />
      <g fill="none" stroke-linecap="round">
        <path d={runner} stroke="#a32a3a" stroke-width={9} />
        <path d={runner} stroke="#e8505b" stroke-width={4.5} />
        <path d="M-38 -5 L-38 -20 M30 -5 L30 -20" stroke="#8a5a35" stroke-width={6} />
      </g>
      <Gift at={[-27, -26, 38, 34, 2, 5]} />
      <Gift at={[18, -26, 34, 44, 1, 0]} />
      <rect x={-58} y={-27} width={112} height={10} rx={4} fill="#d79a5b" stroke="#8a5a35" stroke-width={3} />
    </svg>
  );
}

/** Искорки на снегу в новогодний вечер: места в процентах вольера. */
const SPARKLES = (() => {
  const rng = createRng(5);
  return Array.from({ length: 16 }, () => ({ x: n1(19 + rng() * 62), y: n1(34 + rng() * 61), s: n1(3.6 + rng() * 3.6) }));
})();

export function Sparkles() {
  return (
    <>
      {SPARKLES.map(({ x, y, s }, i) => (
        <svg key={i} class="sparkle" viewBox="-12 -12 24 24" style={{ left: `${x}%`, top: `${y}%`, width: `${s * 2}px` }}>
          <path d="M0 -12 L2.5 -2.5 L12 0 L2.5 2.5 L0 12 L-2.5 2.5 L-12 0 L-2.5 -2.5 Z" fill="#ffffff" />
        </svg>
      ))}
    </>
  );
}

// ---------- домик ----------

/** Середина таблички с силуэтом (house.tsx): вокруг неё венок. */
const SIGN = { x: 100, y: 72 };
const onSign = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: n1(SIGN.x + r * Math.cos(a)), y: n1(SIGN.y + r * Math.sin(a)) };
};
const WREATH_LEAVES = 28;
/** Два кольца листьев. Листья — строго от середины: с наклоном венок закручивался бы. */
const WREATH_RINGS = [
  { r: 52, rx: 10, ry: 5.6, fill: '#4fa85f', shift: 0.5 },
  { r: 48, rx: 9, ry: 5.2, fill: '#6cc079', shift: 0 },
];
const WREATH_BERRIES = [-90, -50, -130, -10, 190, 30, 150];

/** Лампочки под краем крыши, по бокам венка. */
const EAVE_BULBS = [14, 29, 44, 156, 171, 186];

/** Свет у домика в новогодний вечер: рисуется под домиком, нажатий не ловит. */
export function HouseGlow() {
  return (
    <g style={{ pointerEvents: 'none' }}>
      <GlowDefs />
      <ellipse cx={100} cy={190} rx={165} ry={48} fill="url(#warm-glow)" opacity={0.8} />
    </g>
  );
}

/** Снег на крыше и венок. Рисуется под табличкой: силуэт остаётся виден целиком. lights — под крышей гирлянда. */
export function RoofWinter({ lights }: { lights: boolean }) {
  return (
    <>
      <Snow d="M3 90 Q-2 82 9 75 L88 2 Q100 -7 112 2 L191 75 Q202 82 197 90 Q190 97 184 89 Q178 79 170 79 Q162 81 156 70 Q149 58 140 58 L100 22 L60 58 Q51 58 44 70 Q38 81 30 79 Q22 79 16 89 Q10 97 3 90 Z" />
      {lights && (
        <>
          <path d="M10 104 Q100 122 190 104" fill="none" stroke="#2f3a59" stroke-width={3} />
          {EAVE_BULBS.map((x, i) => (
            <Bulb key={x} x={x} y={n1(104 + 9 * (1 - ((x - 100) / 90) ** 2))} color={i} scale={1.15} />
          ))}
        </>
      )}
      {WREATH_RINGS.map(({ r, rx, ry, fill, shift }) => (
        <g key={r} fill={fill} stroke="#2f7040" stroke-width={2}>
          {Array.from({ length: WREATH_LEAVES }, (_, i) => {
            const deg = n1(((i + shift) / WREATH_LEAVES) * 360 - 90);
            const p = onSign(r, deg);
            return <ellipse key={i} cx={p.x} cy={p.y} rx={rx} ry={ry} transform={`rotate(${deg} ${p.x} ${p.y})`} />;
          })}
        </g>
      ))}
      <g fill="#e8505b" stroke="#a32a3a" stroke-width={1.8}>
        {WREATH_BERRIES.map((deg) => {
          const p = onSign(51, deg);
          return <circle key={deg} cx={p.x} cy={p.y} r={4.4} />;
        })}
      </g>
      <Bow transform="translate(100 123) scale(0.95)" />
    </>
  );
}

/** Сугробы по бокам домика. Дверь между ними свободна. */
export function HouseDrifts() {
  return (
    <>
      <Snow d="M-12 199 Q-24 196 -16 184 Q-8 174 2 170 Q14 152 30 156 Q42 160 47 175 Q58 180 63 190 Q66 199 56 199 Q22 203 -12 199 Z" />
      <Snow
        transform="translate(200 0) scale(-1 1)"
        d="M-14 199 Q-26 195 -17 182 Q-8 164 8 163 Q22 164 28 177 Q42 174 52 183 Q63 190 62 195 Q60 199 52 199 Q20 203 -14 199 Z"
      />
    </>
  );
}

// ---------- снеговик ----------

/** Рисунок снеговика: стоит в (0, 0), высота до помпона — top. Место в вольере — ui/layout.ts, snowmanPlace. */
export const SNOWMAN = { left: -60, top: -147, w: 120, h: 154 };

export function Snowman() {
  const line = '#8fb2d1';
  return (
    <svg viewBox={`${SNOWMAN.left} ${SNOWMAN.top} ${SNOWMAN.w} ${SNOWMAN.h}`} aria-hidden="true">
      <ellipse rx={50} ry={6} fill="#33557a" opacity={0.16} />
      <g stroke-linejoin="round">
        <circle cy={-32} r={36} fill="#ffffff" stroke={line} stroke-width={3.4} />
        <path
          d="M-26 -66 L-54 -88 M-45 -81 L-56 -78 M-45 -81 L-46 -94 M26 -66 L54 -88 M45 -81 L56 -78 M45 -81 L46 -94"
          fill="none"
          stroke="#8a5a35"
          stroke-width={4}
          stroke-linecap="round"
        />
        <circle cy={-86} r={29} fill="#ffffff" stroke={line} stroke-width={3.4} />
        <g fill="#e8505b" stroke="#a32a3a" stroke-width={3}>
          <path d="M-23 -71 Q0 -56 23 -71 L25 -61 Q0 -46 -25 -61 Z" />
          <path d="M8 -57 L20 -59 L25 -34 L12 -33 Z" />
        </g>
        <g fill="#33262a">
          <circle cx={-10} cy={-92} r={4} />
          <circle cx={11} cy={-92} r={4} />
          <circle cx={-4} cy={-34} r={3.4} />
          <circle cx={-4} cy={-19} r={3.4} />
        </g>
        <g fill="#ffffff">
          <circle cx={-8.8} cy={-93.5} r={1.4} />
          <circle cx={12.2} cy={-93.5} r={1.4} />
        </g>
        <g fill="#ffb3c4">
          <ellipse cx={-17} cy={-82} rx={5} ry={3} />
          <ellipse cx={18} cy={-82} rx={5} ry={3} />
        </g>
        <path d="M0 -87 L-19 -81 L0 -80 Z" fill="#f79a48" stroke="#b9601c" stroke-width={2.4} />
        <path d="M-5 -74 Q2 -69 9 -75" fill="none" stroke="#33262a" stroke-width={2.6} stroke-linecap="round" />
        <path d="M-26 -103 Q-22 -134 4 -133 Q26 -130 26 -103 Z" fill="#4f9fd8" stroke="#2b6596" stroke-width={3} />
        <rect x={-31} y={-109} width={62} height={13} rx={6.5} fill="#ffffff" stroke={line} stroke-width={3} />
        <circle cx={3} cy={-136} r={9} fill="#ffffff" stroke={line} stroke-width={3} />
      </g>
    </svg>
  );
}

// ---------- снегопад ----------

/** Снежинки слоя: места в процентах вольера, радиус — px. */
function makeFlakes(seed: number, count: number, r0: number, r1: number) {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => ({ x: n1(rng() * 100), y: n1(rng() * 100), r: n1(r0 + rng() * (r1 - r0)) }));
}
/** Мелкие дальние снежинки падают медленно, крупные ближние — быстрее. */
const SNOW_LAYERS = [
  { name: 'slow', opacity: 0.85, flakes: makeFlakes(99, 46, 1.8, 3) },
  { name: 'fast', opacity: 0.95, flakes: makeFlakes(17, 23, 3.2, 5.2) },
];

/**
 * Снегопад поверх вольера, нажатий не ловит. Каждый слой — две одинаковые картинки друг над другом; слой съезжает ровно
 * на одну и начинает сначала, шва не видно (src/styles.css, .snow-layer). still — снег замер: вольер чем-то закрыт.
 */
export function Snowfall({ still }: { still: boolean }) {
  return (
    <div class={still ? 'snowfall snowfall-still' : 'snowfall'} aria-hidden="true">
      {SNOW_LAYERS.map(({ name, opacity, flakes }) => (
        <div key={name} class={`snow-layer snow-${name}`}>
          {[0, 1].map((copy) => (
            <svg key={copy} fill="#ffffff" stroke="#a9c9e4" stroke-width={1} opacity={opacity}>
              {flakes.map((f, i) => (
                <circle key={i} cx={`${f.x}%`} cy={`${f.y}%`} r={f.r} />
              ))}
            </svg>
          ))}
        </div>
      ))}
    </div>
  );
}

// ---------- следы ----------

export type TrackKind = 'paw' | 'snake';
/**
 * Следы: размер картинки отпечатка, шаг, отступ от дороги (gap) и насколько дорога выше лап (lift) —
 * в долях стороны рисунка зверька: у тигра они крупнее, чем у хомяка.
 */
export const TRACKS: Record<TrackKind, { box: number; step: number; gap: number; lift: number }> = {
  paw: { box: 0.136, step: 0.142, gap: 0.044, lift: 0.044 },
  snake: { box: 0.394, step: 0.228, gap: 0.046, lift: 0.065 },
};

const PAD = 'M-5.2 4.6 Q-6.4 1.6 -3.6 -0.8 Q0 -3.6 3.6 -0.8 Q6.4 1.6 5.2 4.6 Q3 5 0 3.9 Q-3 5 -5.2 4.6 Z';
const TOES = [
  [-7, -4.6, -28],
  [-2.5, -8, -9],
  [2.5, -8, 9],
  [7, -4.6, 28],
] as const;

function Toes({ k }: { k: number }) {
  return (
    <>
      {TOES.map(([x, y, deg]) => (
        <ellipse key={x} cx={x} cy={y} rx={1.75 * k} ry={2.3 * k} transform={`rotate(${deg} ${x} ${y})`} />
      ))}
    </>
  );
}

/**
 * Отпечатки, полузанесённые снегом: лапка (пальцами вверх) и дуга змеи (выгнута вверх, для дороги вправо).
 * Их места на снегу и исчезновение — Enclosure.tsx (leaveTrack), картинка — <use href="#track-…">.
 * Цвета — .track-edge, .track-dent и .track-snow в src/styles.css: в новогодний вечер следы темнее.
 */
export function TrackShapes() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }}>
      <symbol id="track-paw" viewBox="-12 -12 24 24">
        <g class="track-edge track-rim" stroke-linejoin="round">
          <path d={PAD} stroke-width={2.6} />
          <g stroke-width={1.5}>
            <Toes k={1} />
          </g>
        </g>
        <g class="track-dent">
          <path d={PAD} />
          <Toes k={0.85} />
        </g>
      </symbol>
      <symbol id="track-snake" viewBox="-25 -25 50 50">
        <path d="M-23 7 Q0 -17 23 7 Q0 -3 -23 7 Z" class="track-snow track-rim" stroke-width={3} stroke-linejoin="round" />
        <path d="M-20 5 Q0 -14 20 5 Q0 -4 -20 5 Z" class="track-dent" />
      </symbol>
    </svg>
  );
}
