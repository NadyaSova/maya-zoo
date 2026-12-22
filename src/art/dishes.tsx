// Иконка задания «Посуда»: сиреневая тарелка, слева вилка, справа нож.
// Повторяет эмодзи 🍽️ из Windows 11, чтобы на планшете иконка была такой же, как на компьютере.
// Размер — 1em × 1em, как у эмодзи: подстраивается под font-size места, где стоит.

import { useId } from 'preact/hooks';

/** Вилка: три зубца с круглыми концами, голова сужается к ручке. viewBox 0 0 32 32. */
const FORK =
  'M3.16 5.33 A0.78 0.78 0 0 1 4.72 5.33 V8.2 A0.41 0.41 0 0 0 5.54 8.2 V5.33 A0.78 0.78 0 0 1 7.1 5.33 ' +
  'V8.2 A0.395 0.395 0 0 0 7.89 8.2 V5.33 A0.78 0.78 0 0 1 9.45 5.33 V11 C9.45 12.4 7.5 13.2 7.5 14.6 ' +
  'V26.3 A1.185 1.185 0 0 1 5.13 26.3 V14.6 C5.13 13.2 3.16 12.4 3.16 11 Z';

/** Нож: широкое лезвие с круглым верхом, справа прямой край, внизу переходит в ручку. */
const KNIFE = 'M24.17 6.95 A2.265 2.265 0 0 1 28.7 6.95 V26.3 A1.2 1.2 0 0 1 26.3 26.3 V18.3 C25.1 17.7 24.17 16.4 24.17 14.6 Z';

const PLATE_X = 16.6;
const PLATE_Y = 15.6;

export function DishesIcon() {
  const id = useId();
  const rimEdge = `dishes-rim-edge-${id}`;
  const rim = `dishes-rim-${id}`;
  const well = `dishes-well-${id}`;
  const wellShade = `dishes-well-shade-${id}`;
  const metal = `dishes-metal-${id}`;
  const metalShade = `dishes-metal-shade-${id}`;
  return (
    // viewBox уже 32 × 32: рисунок заполняет клетку так же плотно, как эмодзи.
    <svg viewBox="2.9 3 26 26" width="1em" height="1em" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-0.125em' }}>
      <defs>
        {/* Край тарелки: сверху серый, снизу фиолетовый. */}
        <linearGradient id={rimEdge} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#cbc3d8" />
          <stop offset="1" stop-color="#ad8fdd" />
        </linearGradient>
        <radialGradient id={rim} cx="0.3" cy="0.6" r="0.75">
          <stop offset="0" stop-color="#e9e2fb" />
          <stop offset="0.6" stop-color="#ddcff4" />
          <stop offset="1" stop-color="#d8c8f1" />
        </radialGradient>
        {/* Углубление: сверху тень от края, внизу слева светлее. */}
        <linearGradient id={well} x1="0.35" y1="0" x2="0.5" y2="1">
          <stop offset="0" stop-color="#c3ade6" />
          <stop offset="0.4" stop-color="#d9cdf1" />
          <stop offset="0.85" stop-color="#e2dbf5" />
          <stop offset="1" stop-color="#e9e4f8" />
        </linearGradient>
        <radialGradient id={wellShade} cx="0.95" cy="0.95" r="0.6">
          <stop offset="0" stop-color="#b9b2c6" stop-opacity="0.9" />
          <stop offset="1" stop-color="#b9b2c6" stop-opacity="0" />
        </radialGradient>
        {/* Металл вилки и ножа: слева темнее, справа светлее. */}
        <linearGradient id={metal} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#a69cb5" />
          <stop offset="0.55" stop-color="#b3abc0" />
          <stop offset="1" stop-color="#c2bbcc" />
        </linearGradient>
        <linearGradient id={metalShade} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.6" stop-color="#8f7aac" stop-opacity="0" />
          <stop offset="1" stop-color="#8f7aac" stop-opacity="0.45" />
        </linearGradient>
      </defs>

      {/* Тарелка. */}
      <circle cx={PLATE_X} cy={PLATE_Y} r={10.1} fill={`url(#${rimEdge})`} />
      <circle cx={PLATE_X} cy={PLATE_Y - 0.12} r={9.78} fill={`url(#${rim})`} />
      <circle cx={PLATE_X} cy={PLATE_Y} r={6.95} fill={`url(#${well})`} />
      <circle cx={PLATE_X} cy={PLATE_Y} r={6.95} fill={`url(#${wellShade})`} />

      {/* Вилка и нож. */}
      <path d={FORK} fill={`url(#${metal})`} />
      <path d={FORK} fill={`url(#${metalShade})`} />
      <path d={KNIFE} fill={`url(#${metal})`} />
      <path d={KNIFE} fill={`url(#${metalShade})`} />

      {/* Блики на зубцах, ручках и лезвии. */}
      <g stroke="#ffffff" stroke-linecap="round" fill="none" opacity={0.2} stroke-width={0.35}>
        <path d="M4.2 5.4 V8" />
        <path d="M6.6 5.4 V8" />
        <path d="M8.95 5.4 V10.8" />
        <path d="M7 15 V25.6" />
        <path d="M28.15 7 V26" />
      </g>
    </svg>
  );
}
