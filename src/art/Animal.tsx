// <Animal species coloring sick pose /> → SVG 200×200. Выбирает рисунок вида по species.
// Новый вид: рисунок в src/art/<вид>.tsx, строка в ART и точки для сцен в src/art/points.ts.
// Без строки сборка не пройдёт (Record по всем видам).
// Размер вида (src/config/species.ts, size) здесь не учитывается: рисунок всегда 200×200, крупнее его
// делают вольер и сцены.
// blocky — кубический: все виды рисует src/art/blocky.tsx, точки для сцен те же.

import type { FunctionComponent } from 'preact';
import { findColoring, findSpecies, type SpeciesId } from '../config/species';
import { BlockyArt } from './blocky';
import type { ArtProps, Pose } from './common';
import { Cat } from './cat';
import { Hamster } from './hamster';
import { Snake } from './snake';
import { Tiger } from './tiger';
import { Weasel } from './weasel';
import { Wombat } from './wombat';

export type { Pose } from './common';

const ART: Record<SpeciesId, FunctionComponent<ArtProps>> = {
  hamster: Hamster,
  cat: Cat,
  weasel: Weasel,
  wombat: Wombat,
  snake: Snake,
  tiger: Tiger,
};

export interface AnimalProps {
  species: SpeciesId;
  coloring: string;
  sick?: boolean;
  pose?: Pose;
  /** Кубический: превращён волшебным кубом. */
  blocky?: boolean;
  class?: string;
}

/**
 * Рисунок зверька без своего <svg> — группа в координатах 200×200. Для сцен: зверька вставляют в общий
 * рисунок (на руки Майе, на траву) и двигают через transform.
 */
export function AnimalArt({ species, coloring, sick = false, pose = 'stand', blocky = false }: Omit<AnimalProps, 'class'>) {
  if (blocky) return <BlockyArt species={species} coloring={coloring} sick={sick} pose={pose} />;
  const Art = ART[species];
  return <Art coloring={coloring} sick={sick} pose={pose} />;
}

export function Animal({ species, coloring, sick = false, pose = 'stand', blocky = false, class: className }: AnimalProps) {
  const label = [findSpecies(species)?.title, findColoring(species, coloring)?.title.toLowerCase(), blocky ? 'из кубиков' : '', sick ? 'болеет' : '']
    .filter(Boolean)
    .join(', ');
  return (
    <svg class={className} viewBox="0 0 200 200" role="img" aria-label={label}>
      <AnimalArt species={species} coloring={coloring} sick={sick} pose={pose} blocky={blocky} />
    </svg>
  );
}
