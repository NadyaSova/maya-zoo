// Куст у забора, на его ветках на цепочках висят колокольчик (справа) и фонарик (слева). SPEC.md, «Поляна и домики».
// Рисунок куста — 320×250 (BUSH), стоит на траве у нижнего края. Колокольчик с цепочкой — отдельная картинка (кнопка)
// поверх куста, её место в рисунке куста — BELL_AREA: с запасом вокруг, чтобы легко попасть пальцем.
// Фонарик — такая же кнопка с другой стороны куста, LANTERN_AREA.
// От нажатия двигаются только цепочка и то, что на ней висит (class zoo-bell-swing).

import { BellBushWinter, Bow } from './winter';

const GOLD = '#ffd04d';
const GOLD_LINE = '#b27a14';
const BARK = '#a9744a';
const BARK_LINE = '#6f4627';
const LEAF = '#5fae4e';
const LEAF_LIGHT = '#7fc568';
const LEAF_LINE = '#3f7f35';

export const BUSH = { w: 320, h: 250 };
/** Ветка — кривая Безье: начало, две опорные точки, конец; толщина; листья: доля длины и сторона (-1, 1; 0 — на конце). */
interface Branch {
  at: readonly [number, number, number, number, number, number, number, number];
  width: number;
  leaves: readonly (readonly [number, -1 | 0 | 1])[];
}

const both = (...shares: number[]) => shares.flatMap((t) => [[t, -1], [t, 1]] as const);

/** Угол между соседними ветками. */
const STEP = 17;

/**
 * Обычная ветка куста: из общего корня под углом deg от вертикали, чуть выгнута вверх. Концы — на ровном куполе,
 * а нижние ветки прогнуты вниз: сначала стелются у земли, потом поднимаются. Чем ниже ветка, тем сильнее.
 * У соседних веток листья сдвинуты, чтобы не вставали рядами.
 */
function fan(deg: number): Branch {
  const a = (deg * Math.PI) / 180;
  const [x0, y0] = [160 + deg * 0.09, 240];
  const [dx, dy] = [Math.sin(a) * 120, -36 - Math.cos(a) * 146];
  const sag = Math.max(0, (Math.abs(deg) - 30) / 55);
  const bow = -20 * Math.abs(Math.sin(a)) * (1 - sag) + 20 * sag;
  const at: Branch['at'] = [x0, y0, x0 + dx * 0.3, y0 + dy * 0.36 + bow * 0.6, x0 + dx * 0.68, y0 + dy * 0.72 + bow, x0 + dx, y0 + dy - 22 * sag];
  const leaves = [...(Math.round(Math.abs(deg) / STEP) % 2 ? both(0.33, 0.49, 0.65, 0.83) : both(0.4, 0.57, 0.74, 0.9)), [1, 0] as const];
  /** Лист не должен уходить в землю. */
  const aboveGround = ([t, side]: readonly [number, -1 | 0 | 1]) => {
    const p = along(at, t);
    return p.y + 31 * Math.sin(((p.deg + side * 52) * Math.PI) / 180) < 236;
  };
  return { at, width: 6, leaves: leaves.filter(aboveGround) };
}

/** Ветка, у конца которой висит колокольчик, — обычная, из того же веера; фонарик — у её отражения. */
const HANG_DEG = 3 * STEP;
/** Веер симметричный: от средней ветки к крайним, крайние ближе всех. */
const BRANCHES: readonly Branch[] = [fan(0), ...[1, 2, 3, 4, 5].flatMap((i) => [fan(-i * STEP), fan(i * STEP)])];

/** Точка ветки и её направление в градусах. */
function along([x0, y0, x1, y1, x2, y2, x3, y3]: Branch['at'], t: number) {
  const u = 1 - t;
  const x = u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3;
  const y = u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3;
  const dx = u * u * (x1 - x0) + 2 * u * t * (x2 - x1) + t * t * (x3 - x2);
  const dy = u * u * (y1 - y0) + 2 * u * t * (y2 - y1) + t * t * (y3 - y2);
  return { x, y, deg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** Где висит колокольчик: на высоте конца ветки, на полширины фонарика (20) ближе к середине куста. Само место закрыто листьями. */
const HOOK = { x: along(fan(HANG_DEG).at, 1).x - 20, y: along(fan(HANG_DEG).at, 1).y };
/** Место кнопки в рисунке куста: верх цепочки (44, 6) — на ветке. */
export const BELL_AREA = { x: HOOK.x - 44, y: HOOK.y - 6, w: 88, h: 124 };
/** Отражение BELL_AREA: куст симметричный. */
export const LANTERN_AREA = { ...BELL_AREA, x: BUSH.w - BELL_AREA.x - BELL_AREA.w };

/** Лист: черешок в начале координат, растёт вправо. */
function Leaf({ light }: { light: boolean }) {
  return (
    <>
      <path d="M0 0 C7 -13 24 -13 34 0 C24 13 7 13 0 0 Z" fill={light ? LEAF_LIGHT : LEAF} stroke={LEAF_LINE} stroke-width={3} stroke-linejoin="round" />
      <path d="M6 0 L24 0" stroke={LEAF_LINE} stroke-width={2} stroke-linecap="round" opacity={0.5} />
    </>
  );
}

/** Листья поверх верха цепочки: она уходит в листву. Не качаются. mirror — для фонарика. bow — висит на ёлке: вместо листьев бант. */
function HookLeaves({ mirror = false, bow }: { mirror?: boolean; bow: boolean }) {
  if (bow) return <Bow transform="translate(44 9) scale(0.62)" />;
  return (
    <g transform={mirror ? `translate(${BELL_AREA.w} 0) scale(-1 1)` : undefined}>
      <g transform="translate(30 14) rotate(-38) scale(0.92)">
        <Leaf light={false} />
      </g>
      <g transform="translate(36 10) rotate(18) scale(0.92)">
        <Leaf light />
      </g>
    </g>
  );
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
            <Leaf light={i % 3 === 0} />
          </g>
        );
      })}
    </g>
  );
}

/** Листья у корня: закрывают место, где сходятся ветки. Черешок (x, y) и поворот, правая половина; левая — отражение. От дальних к ближним. */
const ROOT_LEAVES: readonly (readonly [number, number, number])[] = [
  [164, 208, -72],
  [180, 212, -48],
  [196, 216, -78],
  [168, 224, -100],
  [178, 228, -38],
  [204, 226, -22],
  [163, 236, -62],
  [176, 236, -14],
];

/** winter — на ветках снег и ёлочные шары (winter.tsx). */
export function BellBush({ winter = false }: { winter?: boolean }) {
  return (
    <svg viewBox={`0 0 ${BUSH.w} ${BUSH.h}`} aria-hidden="true">
      <ellipse cx={160} cy={241} rx={78} ry={6} fill="#000000" opacity={0.12} />
      {BRANCHES.map((b, i) => (
        <BranchArt key={i} {...b} />
      ))}
      {ROOT_LEAVES.flatMap(([x, y, deg], i) =>
        [-1, 1].map((side) => (
          <g key={`${i}:${side}`} transform={`translate(${160 + side * (x - 160)} ${y}) rotate(${side === 1 ? deg : 180 - deg}) scale(0.92)`}>
            <Leaf light={(i + (side === 1 ? 1 : 0)) % 3 === 0} />
          </g>
        )),
      )}
      {winter && <BellBushWinter />}
    </svg>
  );
}

/** Колокольчик и фонарик вместе с цепочками чуть меньше своих рисунков: уменьшены от верха цепочки на ветке. */
const HANG = 'translate(44 6) scale(0.88) translate(-44 -6)';

/** Звенья цепочки: через одно — плашмя и ребром. */
const LINKS = [10, 18, 26, 34, 42];

/** Цепочка — цвета того, что на ней висит. thin — потоньше: тёмная с обычной толщиной выглядит тяжёлой. */
function Chain({ color, line, thin = false }: { color: string; line: string; thin?: boolean }) {
  const [outer, inner, rx] = thin ? [3.4, 1.3, 3.2] : [5, 1.8, 4];
  return (
    <>
      {[line, color].map((stroke, layer) => (
        <g key={stroke} fill="none" stroke={stroke} stroke-width={layer ? inner : outer}>
          {LINKS.map((y, i) => (
            <ellipse key={y} cx={44} cy={y} rx={i % 2 ? 0.8 : rx} ry={5.5} />
          ))}
        </g>
      ))}
    </>
  );
}

const IRON = '#5b6b94';
const IRON_LINE = '#2f3a59';

/** Фонарик. lit — горит: стекло жёлтое, внутри огонёк, вокруг тёплое сияние (class zoo-lantern-glow). */
export function Lantern({ lit, bow = false }: { lit: boolean; bow?: boolean }) {
  return (
    <svg viewBox={`0 0 ${LANTERN_AREA.w} ${LANTERN_AREA.h}`} aria-hidden="true">
      <defs>
        <radialGradient id="lantern-glow">
          <stop offset="0" stop-color="#fff2a0" stop-opacity={1} />
          <stop offset="0.45" stop-color="#ffe066" stop-opacity={0.75} />
          <stop offset="1" stop-color="#ffd23f" stop-opacity={0} />
        </radialGradient>
      </defs>
      <g transform={HANG}>
        <g class="zoo-bell-swing">
          {lit && <circle class="zoo-lantern-glow" cx={44} cy={81} r={62} fill="url(#lantern-glow)" />}
          <Chain color={IRON} line={IRON_LINE} thin />
          <g transform="translate(44 45) scale(0.93) translate(-44 -45)" stroke={IRON_LINE} stroke-width={3.2} stroke-linejoin="round" stroke-linecap="round">
            <circle cx={44} cy={50} r={5} fill="none" />
            <path d="M26 69 L62 69 L58 105 L30 105 Z" fill={lit ? '#ffe36b' : '#dbe7ee'} />
            {lit ? (
              <path class="zoo-lantern-flame" d="M44 74 C52 84 54 90 51 96 C48 102 40 102 37 96 C34 90 38 84 44 74 Z" fill="#ff9d2e" stroke="#e0701a" stroke-width={2} />
            ) : (
              <path d="M44 90 L44 85" fill="none" stroke-width={2.5} />
            )}
            {lit ? (
              <path class="zoo-lantern-flame" d="M44 86 C48 91 48 98 44 98 C40 98 40 91 44 86 Z" fill="#fff6c9" stroke="none" />
            ) : (
              <path d="M39 91 L49 91 L49 104 L39 104 Z" fill="#fffaf0" stroke-width={2} />
            )}
            <path d="M33 74 L35 93" fill="none" stroke="#ffffff" stroke-width={3.5} opacity={0.85} />
            <path d="M20 69 C24 60 34 55 44 55 C54 55 64 60 68 69 Z" fill={IRON} />
            <path d="M26 105 L62 105 L66 114 L22 114 Z" fill={IRON} />
          </g>
        </g>
      </g>
      <HookLeaves mirror bow={bow} />
    </svg>
  );
}

export function Bell({ bow = false }: { bow?: boolean }) {
  return (
    <svg viewBox={`0 0 ${BELL_AREA.w} ${BELL_AREA.h}`} aria-hidden="true">
      <g transform={HANG}>
        <g class="zoo-bell-swing">
          <Chain color={GOLD} line={GOLD_LINE} />
          <g transform="translate(44 45) scale(0.74) translate(-60 -19)" stroke={GOLD_LINE} stroke-linejoin="round">
            <circle cx={60} cy={98} r={9} fill="#e39b22" stroke-width={3} />
            <circle cx={60} cy={26} r={7} fill="none" stroke-width={4} />
            <path d="M60 32 C82 32 86 52 88 72 C89 82 93 86 97 91 L23 91 C27 86 31 82 32 72 C34 52 38 32 60 32 Z" fill={GOLD} stroke-width={4} />
            <path d="M44 50 C41 58 41 68 39 76" fill="none" stroke="#fff3c0" stroke-width={5} stroke-linecap="round" />
          </g>
        </g>
      </g>
      <HookLeaves bow={bow} />
    </svg>
  );
}
