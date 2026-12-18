// «Кто живёт в зоопарке»: сколько зверьков каждого вида и каждой раскраски. SPEC.md, раздел «Статистика».
// Открывается из настроек нажатием на плитку «зверьков», стрелка возвращает в настройки.

import { Animal } from '../art/Animal';
import { animalsByColoring } from '../logic/stats';
import type { ZooState } from '../model/types';
import { plural } from './plural';

export function AnimalsScreen({ state, onBack }: { state: ZooState; onBack: () => void }) {
  return (
    <div class="animals" role="dialog" aria-label="Кто живёт в зоопарке">
      <header class="animals-head">
        <button class="animals-back" type="button" aria-label="Назад в настройки" onClick={onBack}>
          ‹
        </button>
        <h2 class="animals-title">В зоопарке {plural(state.animals.length, 'зверёк', 'зверька', 'зверьков')}</h2>
      </header>

      <div class="animals-list">
        {animalsByColoring(state).map((s) => (
          <section key={s.species} class="animals-species">
            <h3 class="animals-species-title">
              {s.title} <span class="animals-total">{s.total}</span>
            </h3>
            <div class="animals-row">
              {s.colorings.map(({ coloring, count }) => (
                <div key={coloring.id} class={count ? 'animals-card' : 'animals-card animals-none'}>
                  <Animal class="animals-pic" species={s.species} coloring={coloring.id} />
                  <span class="animals-count">{count}</span>
                  <span class="animals-name">{coloring.title}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
