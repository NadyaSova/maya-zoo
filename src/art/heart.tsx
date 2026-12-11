// Сердечко: в сценах с Майей и над зверьком, который лежит в лежанке. Середина — около (0, −3), ширина 20.

export const HEART_PATH = 'M0 6 C-10 -2 -10 -12 -4 -12 C-1 -12 0 -9 0 -8 C0 -9 1 -12 4 -12 C10 -12 10 -2 0 6 Z';

/** Розовое сердечко с бликом. */
export function HeartShape({ fill = '#ff6f91', stroke = '#d94a72' }: { fill?: string; stroke?: string }) {
  return (
    <g>
      <path d={HEART_PATH} fill={fill} stroke={stroke} stroke-width={1.6} stroke-linejoin="round" />
      <ellipse cx={-4.5} cy={-7} rx={2} ry={1.4} fill="#ffffff" opacity={0.7} transform="rotate(-30 -4.5 -7)" />
    </g>
  );
}
