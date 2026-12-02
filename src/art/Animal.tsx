// <Animal species coloring sick pose /> → SVG 200×200. Выбирает рисунок вида по species.
// Новый вид: рисунок в src/art/<вид>.tsx и строка в ART. Без строки сборка не пройдёт (Record по всем видам).

import type { FunctionComponent } from 'preact';
import { findColoring, findSpecies, type SpeciesId } from '../config/species';
import type { ArtProps, Pose } from './common';
import { Hamster } from './hamster';

export type { Pose } from './common';

const ART: Record<SpeciesId, FunctionComponent<ArtProps>> = {
  hamster: Hamster,
};

export interface AnimalProps {
  species: SpeciesId;
  coloring: string;
  sick?: boolean;
  pose?: Pose;
  class?: string;
}

/**
 * Рисунок зверька без своего <svg> — группа в координатах 200×200. Для сцен: зверька вставляют в общий
 * рисунок (на руки Майе, на траву) и двигают через transform.
 */
export function AnimalArt({ species, coloring, sick = false, pose = 'stand' }: Omit<AnimalProps, 'class'>) {
  const Art = ART[species];
  return <Art coloring={coloring} sick={sick} pose={pose} />;
}

export function Animal({ species, coloring, sick = false, pose = 'stand', class: className }: AnimalProps) {
  const Art = ART[species];
  const label = [findSpecies(species)?.title, findColoring(species, coloring)?.title.toLowerCase(), sick ? 'болеет' : '']
    .filter(Boolean)
    .join(', ');
  return (
    <svg class={className} viewBox="0 0 200 200" role="img" aria-label={label}>
      <Art coloring={coloring} sick={sick} pose={pose} />
    </svg>
  );
}
