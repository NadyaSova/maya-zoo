// Волшебный куб (приз): куб из квадратиков с белой лапкой, в цветах пурпурного красителя из Майнкрафта: розовые грани, фиолетовые рёбра. Превращает зверька
// в кубического и обратно (SPEC.md, «Волшебный куб»). Виден чуть сверху: светлая верхняя грань и передняя с лапкой.
// Включён (lit) — светлее, лапка белее.
// Координаты — единицы рисунка хомяка; начало — середина нижнего края передней грани, на траве (CUBE в points.ts).

import { CELL, Pixels, type PixelColors } from './pixels';

/** G — фиолетовое ребро, g — ребро в тени, t — верхняя грань, f — передняя, d — её тёмный край, w — лапка. */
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

const OFF: PixelColors = { G: '#944a9c', g: '#843a6b', t: '#efadce', f: '#de7bad', d: '#c7629a', w: '#fbe6ed' };
const LIT: PixelColors = { G: '#b565be', g: '#a04c86', t: '#fad3e4', f: '#f29ac6', d: '#e07fb2', w: '#ffffff' };

/** Цвета квадратиков, которые разлетаются, когда куб превращает зверька. */
export const PUFF_COLORS = ['#efadce', '#de7bad', '#944a9c', '#fbe6ed'] as const;

const WIDTH = ROWS[0]!.length * CELL;

export function Cube({ lit = false, shadow = true }: { lit?: boolean; shadow?: boolean }) {
  return (
    <g>
      {shadow && <rect x={-WIDTH / 2 - 6} y={-5} width={WIDTH + 12} height={11} fill="#000000" opacity={0.13} shape-rendering="crispEdges" />}
      <Pixels rows={ROWS} x={-WIDTH / 2} y={-ROWS.length * CELL} colors={lit ? LIT : OFF} />
    </g>
  );
}
