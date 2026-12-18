// Рисунок из квадратиков: сетка символов, каждый символ — цвет. Общее для кубических зверьков (blocky.tsx)
// и волшебного куба (cube.tsx).

/** Сторона квадратика в единицах рисунка (хомяк — 200). */
export const CELL = 8;

export type PixelColors = Readonly<Record<string, string | undefined>>;

/**
 * Сетка с верхним левым углом в (x, y). Точка — пусто; символ без цвета — other (по умолчанию пусто).
 * Все квадратики одного цвета — один <path>: в вольере десятки зверьков, и прямоугольников были бы тысячи.
 */
export function Pixels({ rows, x, y, colors, other }: { rows: readonly string[]; x: number; y: number; colors: PixelColors; other?: string }) {
  const paths = new Map<string, string>();
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; ) {
      const ch = row[c]!;
      let end = c + 1;
      while (row[end] === ch) end++;
      const fill = ch === '.' ? undefined : (colors[ch] ?? other);
      if (fill) paths.set(fill, `${paths.get(fill) ?? ''}M${x + c * CELL} ${y + r * CELL}h${(end - c) * CELL}v${CELL}h${(c - end) * CELL}z`);
      c = end;
    }
  });
  return (
    <g shape-rendering="crispEdges">
      {[...paths].map(([fill, d]) => (
        <path key={fill} d={d} fill={fill} />
      ))}
    </g>
  );
}
