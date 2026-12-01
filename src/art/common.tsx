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

/** Капля пота: болеет, у него жар. (x, y) — середина капли. */
export function SweatDrop({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 -10 C4 -4 7 0 7 4 A7 7 0 0 1 -7 4 C-7 0 -4 -4 0 -10 Z" fill="#a9dcf7" stroke="#4f95c9" stroke-width={1.6} stroke-linejoin="round" />
      <ellipse cx={-2.5} cy={3} rx={1.8} ry={2.6} fill="#ffffff" opacity={0.8} />
    </g>
  );
}
