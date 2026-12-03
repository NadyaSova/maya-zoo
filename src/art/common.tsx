// Общее для рисунков всех видов: позы, смешение цветов, приметы болезни, обводка силуэта.
// Все рисунки — в системе координат 200×200 (viewBox задаёт src/art/Animal.tsx).

import type { ComponentChildren } from 'preact';

/** stand — стоит (сидит столбиком), lie — лежит на траве, held — свернулся калачиком на руках у Майи. */
export type Pose = 'stand' | 'lie' | 'held';

export const POSES: readonly Pose[] = ['stand', 'lie', 'held'];

/** Что получает рисунок вида. Раскраска — id из src/config/species.ts. */
export interface ArtProps {
  coloring: string;
  sick: boolean;
  pose: Pose;
}

/** Смешать два цвета #rrggbb: t = 0 → a, t = 1 → b. */
export function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  const c = ca.map((v, i) => Math.round(v + ((cb[i] ?? v) - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function parseHex(hex: string): number[] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** Бледный серо-голубой, к которому тянутся цвета больного зверька. */
const SICK_FUR = '#cfdadf';
const SICK_LINE = '#7c8b95';

/** Бледнее: шерсть и розовое уходят к серо-голубому, обводка — к серой. */
export function paler(color: string, line = false): string {
  return line ? mix(color, SICK_LINE, 0.45) : mix(color, SICK_FUR, 0.42);
}

/**
 * Силуэт из нескольких фигур с общей обводкой: сначала все фигуры с толстой обводкой, потом они же без неё.
 * Обводка остаётся только по внешнему краю, без линий на стыках (голова + тело — один силуэт).
 * draw вызывается дважды: один и тот же элемент Preact нельзя вставить в дерево два раза.
 */
export function Outlined({ draw, fill, stroke, width = 6 }: { draw: () => ComponentChildren; fill: string; stroke: string; width?: number }) {
  return (
    <>
      <g fill={fill} stroke={stroke} stroke-width={width} stroke-linejoin="round">
        {draw()}
      </g>
      <g fill={fill}>{draw()}</g>
    </>
  );
}

/** Тень на траве под зверьком. */
export function Shadow({ cx, cy, rx }: { cx: number; cy: number; rx: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={7} fill="#000000" opacity={0.12} />;
}

/** Лапка-овал; toes — две чёрточки пальчиков; width — толщина обводки. */
export function Paw({
  x,
  y,
  rx,
  ry,
  toes,
  fill,
  line,
  width = 2.2,
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  toes?: boolean;
  fill: string;
  line: string;
  width?: number;
}) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={fill} stroke={line} stroke-width={width} />
      {toes && (
        <path
          d={`M${x - rx * 0.35} ${y - ry * 0.6} v${ry * 0.7} M${x + rx * 0.35} ${y - ry * 0.6} v${ry * 0.7}`}
          stroke={line}
          stroke-width={width * 0.73}
          stroke-linecap="round"
          opacity={0.6}
        />
      )}
    </g>
  );
}

/** open — бусинка с бликами, happy — довольная дуга (на руках), sick — полузакрытый с грустной бровью. */
export type EyeKind = 'open' | 'happy' | 'sick';

export interface EyeProps {
  /** Центр глаза: x от носа, глаз на 15 выше носа (y = −15), если не задано иначе. */
  x: number;
  y?: number;
  r?: number;
  kind: EyeKind;
  /** Цвет глаза-бусинки (или зрачка, если есть радужка). */
  color: string;
  /** Цвет бровей и века. */
  line: string;
  /** Цветная радужка (кошка, тигр): глаз — радужка с вытянутым тёмным зрачком. Без неё — тёмная бусинка. */
  iris?: string;
}

/** Глаз. Блики одинаковые у всех видов: крупный справа сверху, маленький слева снизу. */
export function Eye({ x, y = -15, r = 6.5, kind, color, line, iris }: EyeProps) {
  if (kind === 'happy') {
    return <path d={`M${x - r} ${y + 1} Q${x} ${y - 7} ${x + r} ${y + 1}`} fill="none" stroke={color} stroke-width={3} stroke-linecap="round" />;
  }
  if (kind === 'sick') {
    // Бровь: внутренний конец (ближе к носу) выше — грустное лицо.
    const inner = x < 0 ? x + 7 : x - 7;
    const outer = x < 0 ? x - 7 : x + 7;
    return (
      <g>
        <path d={`M${x - r} ${y} A${r} ${r} 0 0 0 ${x + r} ${y} Z`} fill={iris ?? color} />
        {iris && <path d={`M${x - r * 0.3} ${y} A${r * 0.3} ${r * 0.55} 0 0 0 ${x + r * 0.3} ${y} Z`} fill={color} />}
        <path d={`M${x - r - 1.5} ${y - 0.5} L${x + r + 1.5} ${y - 0.5}`} stroke={line} stroke-width={2.6} stroke-linecap="round" />
        <path d={`M${outer} ${y - 9} L${inner} ${y - 14}`} stroke={line} stroke-width={2.4} stroke-linecap="round" />
      </g>
    );
  }
  return (
    <g>
      {iris ? (
        <>
          <circle cx={x} cy={y} r={r} fill={iris} stroke={color} stroke-width={1.2} />
          <ellipse cx={x} cy={y} rx={r * 0.52} ry={r * 0.74} fill={color} />
        </>
      ) : (
        <circle cx={x} cy={y} r={r} fill={color} />
      )}
      <circle cx={x + r * 0.34} cy={y - r * 0.37} r={r * 0.35} fill="#ffffff" />
      <circle cx={x - r * 0.31} cy={y + r * 0.34} r={r * 0.15} fill="#ffffff" opacity={0.8} />
    </g>
  );
}

/** Капля пота: болеет, у него жар. (x, y) — середина капли. */
export function SweatDrop({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 -10 C4 -4 7 0 7 4 A7 7 0 0 1 -7 4 C-7 0 -4 -4 0 -10 Z" fill="#a9dcf7" stroke="#4f95c9" stroke-width={1.6} stroke-linejoin="round" />
      <ellipse cx={-2.5} cy={3} rx={1.8} ry={2.6} fill="#ffffff" opacity={0.8} />
    </g>
  );
}
