// «Кто живёт в зоопарке»: сколько зверьков каждого вида и каждой раскраски, сколько редких. SPEC.md, раздел «Статистика».
// Открывается из настроек нажатием на плитку «зверьков», стрелка возвращает в настройки.
// Нажатие на карточку — окно со всеми позами этого зверька (PosesDialog.tsx).
// С onOrder (взрослый ввёл пароль) в окне можно заказать зверька следующим; тот, кто придёт следующим (nextAnimal),
// отмечен 🎁. SPEC.md, раздел «Следующий зверёк на заказ».

import { useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { StarIcon } from '../art/star';
import { isRare, type ColoringConfig, type SpeciesId } from '../config/species';
import { animalsByColoring, rareAnimals } from '../logic/stats';
import type { AnimalLook, ZooState } from '../model/types';
import { plural } from './plural';
import { PosesDialog } from './PosesDialog';

interface Props {
  state: ZooState;
  onBack: () => void;
  /** Заказать следующего зверька (null — снять заказ). Без него заказывать нельзя: страницу видит и Майя. */
  onOrder?: (look: AnimalLook | null) => void;
}

export function AnimalsScreen({ state, onBack, onOrder }: Props) {
  const [shown, setShown] = useState<{ species: SpeciesId; title: string; coloring: ColoringConfig } | null>(null);
  const next = onOrder ? state.nextAnimal : null;
  const isNext = (species: SpeciesId, coloring: string) => next?.species === species && next.coloring === coloring;

  return (
    <div class="animals" role="dialog" aria-label="Кто живёт в зоопарке">
      <header class="animals-head">
        <button class="animals-back" type="button" aria-label="Назад в настройки" onClick={onBack}>
          ‹
        </button>
        <h2 class="animals-title">
          {onOrder ? (
            'Кто придёт следующим? Нажми на зверька.'
          ) : (
            <>
              В зоопарке {plural(state.animals.length, 'зверёк', 'зверька', 'зверьков')}, из них{' '}
              {plural(rareAnimals(state), 'редкий', 'редких', 'редких')} <StarIcon class="animals-title-star" />
            </>
          )}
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
                  class={`animals-card${count ? '' : ' animals-none'}${isNext(s.species, coloring.id) ? ' animals-next' : ''}`}
                  type="button"
                  onClick={() => setShown({ species: s.species, title: s.title, coloring })}
                >
                  <Animal class="animals-pic" species={s.species} coloring={coloring.id} />
                  {isRare(coloring.rarity) && <StarIcon class="animals-star" />}
                  {isNext(s.species, coloring.id) && (
                    <span class="animals-next-mark" title="Придёт следующим">
                      🎁
                    </span>
                  )}
                  <span class="animals-count">{count}</span>
                  <span class="animals-name">{coloring.title}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      {shown && (
        <PosesDialog
          {...shown}
          onClose={() => setShown(null)}
          order={
            onOrder && {
              ordered: isNext(shown.species, shown.coloring.id),
              onOrder: (on) => {
                onOrder(on ? { species: shown.species, coloring: shown.coloring.id } : null);
                setShown(null);
              },
            }
          }
        />
      )}
    </div>
  );
}
