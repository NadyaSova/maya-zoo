// «Кто живёт в зоопарке»: сколько зверьков каждого вида и каждой раскраски, сколько редких. SPEC.md, раздел «Статистика».
// Открывается из настроек нажатием на плитку «зверьков», стрелка возвращает в настройки.
// Нажатие на карточку — окно со всеми позами этого зверька (PosesDialog.tsx).

import { useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { StarIcon } from '../art/star';
import { isRare, type ColoringConfig, type SpeciesId } from '../config/species';
import { animalsByColoring, rareAnimals } from '../logic/stats';
import type { ZooState } from '../model/types';
import { plural } from './plural';
import { PosesDialog } from './PosesDialog';

export function AnimalsScreen({ state, onBack }: { state: ZooState; onBack: () => void }) {
  const [shown, setShown] = useState<{ species: SpeciesId; title: string; coloring: ColoringConfig } | null>(null);

  return (
    <div class="animals" role="dialog" aria-label="Кто живёт в зоопарке">
      <header class="animals-head">
        <button class="animals-back" type="button" aria-label="Назад в настройки" onClick={onBack}>
          ‹
        </button>
        <h2 class="animals-title">
          В зоопарке {plural(state.animals.length, 'зверёк', 'зверька', 'зверьков')}, из них{' '}
          {plural(rareAnimals(state), 'редкий', 'редких', 'редких')} <StarIcon class="animals-title-star" />
        </h2>
      </header>

      <div class="animals-list">
        {animalsByColoring(state).map((s) => (
          <section key={s.species} class="animals-species">
            <h3 class="animals-species-title">
              {s.title} <span class="animals-total">{s.total}</span>
            </h3>
            <div class="animals-row">
              {s.colorings.map(({ coloring, count }) => (
                <button
                  key={coloring.id}
                  class={count ? 'animals-card' : 'animals-card animals-none'}
                  type="button"
                  onClick={() => setShown({ species: s.species, title: s.title, coloring })}
                >
                  <Animal class="animals-pic" species={s.species} coloring={coloring.id} />
                  {isRare(coloring.rarity) && <StarIcon class="animals-star" />}
                  <span class="animals-count">{count}</span>
                  <span class="animals-name">{coloring.title}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      {shown && <PosesDialog {...shown} onClose={() => setShown(null)} />}
    </div>
  );
}
