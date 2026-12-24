// Домик вида: бежевые стены, цветная крыша, дверь и круглая табличка с силуэтом зверька. SPEC.md, «Поляна и домики».
// Рисунок 200×200, порог двери — (100, 190); src/ui/layout.ts (houseLayout) ставит по нему зверьков.
// Силуэт — рисунок зверька, залитый одним цветом через SVG-фильтр: новому виду нужен только круг в AROUND.

import { findSpecies, type SpeciesId } from '../config/species';
import { AnimalArt } from './Animal';
import { HouseDrifts, HouseGlow, RoofWinter } from './winter';

const ROOF_SHAPE = 'M100 8 L192 92 Q196 104 182 104 L18 104 Q4 104 8 92 Z';
const DOOR_SHAPE = 'M56 190 L56 160 A44 36 0 0 1 144 160 L144 190 Z';
const LINE = '#8a5a35';
const SILHOUETTE = '#6b4526';

/** Цвет крыши у каждого вида свой: домики различаются и издалека. */
const ROOF: Record<SpeciesId, { fill: string; line: string; patches?: boolean; top?: string }> = {
  hamster: { fill: '#ffffff', line: '#b5a594', top: '#c9c7ce' },
  cat: { fill: '#fffaf4', line: '#a8937f', patches: true },
  weasel: { fill: '#a9744a', line: '#6f4627' },
  wombat: { fill: '#a9adb5', line: '#6d727c' },
  snake: { fill: '#f5d25d', line: '#b8922a' },
  tiger: { fill: '#f79a48', line: '#b9601c' },
};

/**
 * Круг вокруг силуэта в рисунке зверька (200×200): центр и радиус вместе с хвостом, без тени. Измерен
 * по первой раскраске вида. По нему силуэт ставится в середину таблички и целиком помещается в ней.
 * У кошки и змеи центр сдвинут к туловищу: из-за хвоста они казались стоящими левее середины.
 */
const AROUND: Record<SpeciesId, { x: number; y: number; r: number }> = {
  hamster: { x: 100.7, y: 110, r: 85.3 },
  cat: { x: 106, y: 112, r: 99.6 },
  weasel: { x: 111.9, y: 113.4, r: 90.3 },
  wombat: { x: 97, y: 112.4, r: 88.2 },
  snake: { x: 102, y: 121, r: 112.8 },
  tiger: { x: 114.2, y: 109.3, r: 96.7 },
};
/** Радиус силуэта на табличке: внутри рамки — 41.5, остаётся зазор. */
const SILHOUETTE_R = 36;

/**
 * side — с какой стороны поляны домик: ручка со стороны поляны, петли — с другой.
 * Дверь открывается, пока у кнопки домика (.zoo-house) есть data-open: движение — в src/styles.css.
 * winter — снег на крыше, венок вокруг таблички и сугробы (winter.tsx); newYear — под крышей ещё гирлянда, у домика тёплый свет.
 */
export function House({ species, side, winter = false, newYear = false }: { species: SpeciesId; side: 'left' | 'right'; winter?: boolean; newYear?: boolean }) {
  const roof = ROOF[species];
  const around = AROUND[species];
  const coloring = findSpecies(species)!.colorings[0]!.id;
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <filter id="house-silhouette" x="-20%" y="-20%" width="140%" height="140%">
          {/* Полупрозрачная тень под зверьком пропадает, остальное — один цвет */}
          <feComponentTransfer in="SourceAlpha" result="shape">
            <feFuncA type="linear" slope={1.3} intercept={-0.3} />
          </feComponentTransfer>
          <feFlood flood-color={SILHOUETTE} />
          <feComposite in2="shape" operator="in" />
        </filter>
        <clipPath id="house-roof">
          <path d={ROOF_SHAPE} />
        </clipPath>
      </defs>
      {newYear && <HouseGlow />}
      <ellipse cx={100} cy={191} rx={88} ry={7} fill="#000000" opacity={0.12} />
      <g stroke-linejoin="round">
        <path d="M26 88 L174 88 L174 190 L26 190 Z" fill="#fff0d2" stroke={LINE} stroke-width={5} />
        <path d={DOOR_SHAPE} fill="#4f301a" stroke={LINE} stroke-width={5} />
        <g transform={side === 'right' ? 'translate(200 0) scale(-1 1)' : undefined}>
          <g class="zoo-house-door">
            <path d={DOOR_SHAPE} fill="#b5804d" stroke={LINE} stroke-width={5} />
            <path d="M85 128 L85 188 M115 128 L115 188" fill="none" stroke="#94643a" stroke-width={3} />
            <circle cx={130} cy={163} r={6.5} fill="#ffd45c" stroke="#a87418" stroke-width={3} />
          </g>
        </g>
        <path d={ROOF_SHAPE} fill={roof.fill} />
        {/* Серый верх, как треугольник на лбу у хомяка */}
        {roof.top && <path d="M0 66 L100 -20 L200 66 Z" fill={roof.top} clip-path="url(#house-roof)" />}
        {/* Рыжие и чёрные пятна, как у трёхцветной кошки */}
        {roof.patches && (
          <g clip-path="url(#house-roof)">
            <path d="M100 0 L0 92 L0 98 Q34 92 46 74 Q72 66 76 44 Q100 34 104 4 Z" fill="#f3a04e" />
            <path d="M124 24 Q122 50 146 58 Q150 78 172 80 Q186 82 200 98 L200 80 Z" fill="#4a454f" />
            <path d="M0 110 L0 97 Q30 88 50 110 Z" fill="#4a454f" />
            <path d="M146 110 Q152 90 172 94 Q188 96 200 110 Z" fill="#f3a04e" />
          </g>
        )}
        <path d={ROOF_SHAPE} fill="none" stroke={roof.line} stroke-width={6} />
      </g>
      {winter && <RoofWinter lights={newYear} />}
      <circle cx={100} cy={72} r={44} fill="#fffaf0" stroke={roof.line} stroke-width={5} />
      <g
        transform={`translate(100 72) scale(${SILHOUETTE_R / around.r}) translate(${-around.x} ${-around.y})`}
        filter="url(#house-silhouette)"
      >
        <AnimalArt species={species} coloring={coloring} />
      </g>
      {winter && <HouseDrifts />}
    </svg>
  );
}
