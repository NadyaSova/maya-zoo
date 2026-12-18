// Золотая звёздочка редкой раскраски: в сцене «Новый друг» и на странице «Кто живёт в зоопарке».

const POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 13 : 30;
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
  return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
}).join(' ');

/** Рисунок внутри чужого <svg>: середина в (0, 0), радиус 30. */
export function Star() {
  return (
    <g>
      <polygon points={POINTS} fill="#ffd23f" stroke="#d89a00" stroke-width={3} stroke-linejoin="round" />
      <circle cx={-6} cy={-8} r={4} fill="#ffffff" opacity={0.7} />
    </g>
  );
}

/** Отдельная картинка: размер задаёт class. */
export function StarIcon({ class: cls }: { class: string }) {
  return (
    <svg class={cls} viewBox="-33 -33 66 66" role="img" aria-label="Редкая раскраска">
      <Star />
    </svg>
  );
}
