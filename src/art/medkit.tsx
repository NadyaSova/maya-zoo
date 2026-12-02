// Аптечка и таблетка для сцен. Плоский стиль, как у зверьков и Майи.
// Аптечка — группа <g>: дно стоит на y = 0, середина x = 0, ширина 124, высота 84.
// Крышка откидывается назад, от Майи (Майя подходит слева): петля на правом краю.

const BOX = '#ffffff';
const BOX_LINE = '#b59a8c';
const CROSS = '#ef5a62';
const CROSS_LINE = '#c23e48';
const INSIDE = '#f4d6cf';

const W = 124;
const H = 84;
const LID = 20;

/** lid — насколько открыта крышка: 0 — закрыта, 1 — откинута. */
export function Medkit({ lid = 0 }: { lid?: number }) {
  const left = -W / 2;
  const top = -H;
  const hingeX = W / 2;
  const hingeY = top + LID;
  return (
    <g stroke-linejoin="round">
      <ellipse cx={0} cy={2} rx={W / 2 + 8} ry={7} fill="#000000" opacity={0.14} />
      {/* Ручка — на крышке, видна, пока крышка закрыта. */}
      {lid < 0.3 && (
        <path d={`M-20 ${top + 2} L-20 ${top - 10} Q-20 ${top - 16} -14 ${top - 16} L14 ${top - 16} Q20 ${top - 16} 20 ${top - 10} L20 ${top + 2}`} fill="none" stroke={CROSS_LINE} stroke-width={6} stroke-linecap="round" />
      )}
      {/* Корпус. */}
      <rect x={left} y={hingeY} width={W} height={H - LID} rx={10} fill={BOX} stroke={BOX_LINE} stroke-width={3.5} />
      {lid > 0 && (
        // Открытая: видно розовое нутро и таблетки в нём.
        <g>
          <rect x={left + 6} y={hingeY - 2} width={W - 12} height={12} rx={5} fill={INSIDE} stroke={BOX_LINE} stroke-width={2} />
          <g transform={`translate(-24 ${hingeY + 1}) rotate(-20)`}>
            <Pill scale={0.8} />
          </g>
          <g transform={`translate(18 ${hingeY}) rotate(24)`}>
            <Pill scale={0.8} />
          </g>
        </g>
      )}
      <Cross x={0} y={hingeY + (H - LID) / 2 + 2} size={34} />
      {/* Крышка: поворачивается вокруг петли на правом краю. */}
      <g transform={`rotate(${lid * 110} ${hingeX} ${hingeY})`}>
        <rect x={left} y={top} width={W} height={LID + 4} rx={9} fill={BOX} stroke={BOX_LINE} stroke-width={3.5} />
        <rect x={left} y={hingeY - 4} width={W} height={5} fill={CROSS} />
      </g>
    </g>
  );
}

/** Красный крест с закруглёнными концами. (x, y) — середина. */
function Cross({ x, y, size }: { x: number; y: number; size: number }) {
  const a = size / 2;
  const b = size / 6;
  const d = `M${x - b} ${y - a} H${x + b} V${y - b} H${x + a} V${y + b} H${x + b} V${y + a} H${x - b} V${y + b} H${x - a} V${y - b} H${x - b} Z`;
  return <path d={d} fill={CROSS} stroke={CROSS_LINE} stroke-width={2.5} stroke-linejoin="round" />;
}

/** Таблетка-капсула: половина розовая, половина белая. Середина в (0, 0), длина 34 × scale, лежит наискосок. */
export function Pill({ scale = 1 }: { scale?: number }) {
  return (
    <g transform={`scale(${scale}) rotate(-35)`} stroke="#a8586f" stroke-width={2.4} stroke-linejoin="round">
      <path d="M0 -8 L-9 -8 A8 8 0 0 0 -9 8 L0 8 Z" fill="#ff8cb2" />
      <path d="M0 -8 L9 -8 A8 8 0 0 1 9 8 L0 8 Z" fill="#ffffff" />
      <path d="M-12 -4 L-5 -4" stroke="#ffffff" stroke-width={2.4} stroke-linecap="round" opacity={0.75} />
    </g>
  );
}
