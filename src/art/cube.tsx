// Волшебный куб (приз): фиолетовый куб из квадратиков с золотыми рёбрами и белой лапкой. Превращает зверька
// в кубического и обратно (SPEC.md, «Волшебный куб»). Виден чуть сверху: светлая верхняя грань и передняя с лапкой.
// Включён (lit) — ярче, лапка светится золотым.
// Координаты — единицы рисунка хомяка; начало — середина нижнего края передней грани, на траве (CUBE в points.ts).

import { CELL, Pixels, type PixelColors } from './pixels';

/** G — золотое ребро, g — ребро в тени, t — верхняя грань, f — передняя, d — её тёмный край, w — лапка. */
const ROWS = [
  '..GGGGGGGGGGGG..',
  '.GttttttttttttG.',
  '.GttttttttttttG.',
  'GttttttttttttttG',
  'GGGGGGGGGGGGGGGG',
  'GffffffffffffffG',
  'GffffwwffwwfffdG',
  'GffffwwffwwfffdG',
  'GffwwffffffwwfdG',
  'GffwwfwwwwfwwfdG',
  'GffffwwwwwwfffdG',
  'GfffwwwwwwwwffdG',
  'GfffwwwffwwwffdG',
  'GffffffffffffddG',
  'GfdddddddddddddG',
  'gggggggggggggggg',
];

const OFF: PixelColors = { G: '#f6c445', g: '#c98f1f', t: '#b79df0', f: '#8a68d8', d: '#7453bf', w: '#fff8e7' };
const LIT: PixelColors = { G: '#ffe27a', g: '#e0a52c', t: '#dccbff', f: '#a888f2', d: '#9270e0', w: '#fff3a0' };

/** Цвета квадратиков, которые разлетаются, когда куб превращает зверька. */
export const PUFF_COLORS = ['#b79df0', '#8a68d8', '#ffe27a', '#fff8e7'] as const;

const WIDTH = ROWS[0]!.length * CELL;

export function Cube({ lit = false, shadow = true }: { lit?: boolean; shadow?: boolean }) {
  return (
    <g>
      {shadow && <rect x={-WIDTH / 2 - 6} y={-5} width={WIDTH + 12} height={11} fill="#000000" opacity={0.13} shape-rendering="crispEdges" />}
      <Pixels rows={ROWS} x={-WIDTH / 2} y={-ROWS.length * CELL} colors={lit ? LIT : OFF} />
    </g>
  );
}
