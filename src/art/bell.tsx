// Куст у забора и колокольчик, который висит на цепочке на его ветке. SPEC.md, «Поляна и домики».
// Рисунок куста — 320×250 (BUSH), стоит на траве у нижнего края. Колокольчик с цепочкой — отдельная картинка (кнопка)
// поверх куста, её место в рисунке куста — BELL_AREA: с запасом вокруг, чтобы легко попасть пальцем.
// Качаются только цепочка и колокольчик (class zoo-bell-swing).

const GOLD = '#ffd04d';
const GOLD_LINE = '#b27a14';
const BARK = '#a9744a';
const BARK_LINE = '#6f4627';
const LEAF = '#5fae4e';
const LEAF_LIGHT = '#7fc568';
const LEAF_LINE = '#3f7f35';

export const BUSH = { w: 320, h: 250 };
export const BELL_AREA = { x: 169, y: 112, w: 88, h: 124 };

/** Ветка — кривая Безье: начало, две опорные точки, конец; толщина; листья: доля длины и сторона (-1, 1; 0 — на конце). */
interface Branch {
  at: readonly [number, number, number, number, number, number, number, number];
  width: number;
  leaves: readonly (readonly [number, -1 | 0 | 1])[];
}

const both = (...shares: number[]) => shares.flatMap((t) => [[t, -1], [t, 1]] as const);

/** Ветка и её отражение: куст симметричный. */
function pair(b: Branch): Branch[] {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = b.at;
  const w = BUSH.w;
  const at: Branch['at'] = [w - x0, y0, w - x1, y1, w - x2, y2, w - x3, y3];
  return [{ ...b, at, leaves: b.leaves.map(([t, side]) => [t, side === 0 ? 0 : side === 1 ? -1 : 1] as const) }, b];
}

/** От дальних к ближним. Последняя справа — та, на которой висит колокольчик. */
const BRANCHES: readonly Branch[] = [
  { at: [160, 240, 160, 190, 160, 116, 160, 52], width: 8, leaves: [...both(0.4, 0.52, 0.64, 0.76, 0.88), [1, 0]] },
  ...pair({ at: [164, 240, 168, 190, 186, 126, 196, 64], width: 7, leaves: [...both(0.42, 0.55, 0.68, 0.8, 0.92), [1, 0]] }),
  ...pair({ at: [166, 240, 176, 190, 204, 130, 232, 80], width: 7, leaves: [...both(0.42, 0.56, 0.7, 0.84), [1, 0]] }),
  ...pair({ at: [168, 240, 186, 204, 222, 172, 268, 152], width: 7, leaves: [...both(0.42, 0.56, 0.7, 0.86), [1, 0]] }),
  ...pair({ at: [168, 240, 188, 218, 226, 194, 274, 184], width: 7, leaves: [...both(0.44, 0.6, 0.76, 0.9), [1, 0]] }),
  ...pair({ at: [168, 240, 188, 228, 218, 216, 254, 214], width: 6, leaves: [...both(0.5, 0.74), [1, 0]] }),
  ...pair({ at: [167, 240, 180, 140, 210, 90, 276, 108], width: 8, leaves: [[0.4, 1], [0.5, -1], [0.62, -1], [0.74, -1], [0.87, -1], [0.87, 1], [1, 0]] }),
];

/** Точка ветки и её направление в градусах. */
function along([x0, y0, x1, y1, x2, y2, x3, y3]: Branch['at'], t: number) {
  const u = 1 - t;
  const x = u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3;
  const y = u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3;
  const dx = u * u * (x1 - x0) + 2 * u * t * (x2 - x1) + t * t * (x3 - x2);
  const dy = u * u * (y1 - y0) + 2 * u * t * (y2 - y1) + t * t * (y3 - y2);
  return { x, y, deg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function BranchArt({ at, width, leaves }: Branch) {
  const d = `M${at[0]} ${at[1]} C${at.slice(2).join(' ')}`;
  return (
    <g>
      <g fill="none" stroke-linecap="round">
        <path d={d} stroke={BARK_LINE} stroke-width={width + 5} />
        <path d={d} stroke={BARK} stroke-width={width} />
      </g>
      {leaves.map(([t, side], i) => {
        const p = along(at, t);
        return (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(p.deg + side * 52).toFixed(1)}) scale(0.92)`}>
            <path d="M0 0 C7 -13 24 -13 34 0 C24 13 7 13 0 0 Z" fill={i % 3 === 0 ? LEAF_LIGHT : LEAF} stroke={LEAF_LINE} stroke-width={3} stroke-linejoin="round" />
            <path d="M6 0 L24 0" stroke={LEAF_LINE} stroke-width={2} stroke-linecap="round" opacity={0.5} />
          </g>
        );
      })}
    </g>
  );
}

export function BellBush() {
  return (
    <svg viewBox={`0 0 ${BUSH.w} ${BUSH.h}`} aria-hidden="true">
      <ellipse cx={160} cy={241} rx={78} ry={6} fill="#000000" opacity={0.12} />
      {BRANCHES.map((b, i) => (
        <BranchArt key={i} {...b} />
      ))}
    </svg>
  );
}

/** Звенья цепочки: через одно — плашмя и ребром. */
const LINKS = [10, 18, 26, 34, 42];

export function Bell() {
  return (
    <svg viewBox={`0 0 ${BELL_AREA.w} ${BELL_AREA.h}`} aria-hidden="true">
      <g class="zoo-bell-swing">
        {[GOLD_LINE, GOLD].map((color, layer) => (
          <g key={color} fill="none" stroke={color} stroke-width={layer ? 1.8 : 5}>
            {LINKS.map((y, i) => (
              <ellipse key={y} cx={44} cy={y} rx={i % 2 ? 0.8 : 4} ry={5.5} />
            ))}
          </g>
        ))}
        <g transform="translate(44 45) scale(0.74) translate(-60 -19)" stroke={GOLD_LINE} stroke-linejoin="round">
          <circle cx={60} cy={98} r={9} fill="#e39b22" stroke-width={3} />
          <circle cx={60} cy={26} r={7} fill="none" stroke-width={4} />
          <path d="M60 32 C82 32 86 52 88 72 C89 82 93 86 97 91 L23 91 C27 86 31 82 32 72 C34 52 38 32 60 32 Z" fill={GOLD} stroke-width={4} />
          <path d="M44 50 C41 58 41 68 39 76" fill="none" stroke="#fff3c0" stroke-width={5} stroke-linecap="round" />
        </g>
      </g>
    </svg>
  );
}
