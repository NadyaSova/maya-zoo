// Временное окно награды: новый зверёк или лекарство. На шаге 6 его заменят сцены с Майей (src/ui/Scene.tsx).
// Награда к этому моменту уже сохранена: закрытие окна или приложения ничего не теряет.

import { Animal } from '../art/Animal';
import { findColoring } from '../config/species';
import type { Animal as ZooAnimal, Reward } from '../model/types';

export interface ShownReward {
  reward: Reward;
  /** Новый зверёк (для награды-зверька). */
  animal: ZooAnimal | null;
}

interface Props {
  shown: ShownReward;
  onClose: () => void;
}

export function RewardDialog({ shown, onClose }: Props) {
  const { animal } = shown;
  const rare = animal ? findColoring(animal.species, animal.coloring)?.rarity === 'rare' : false;

  return (
    <div class="reward-backdrop" onClick={onClose}>
      <div class="reward-card" role="dialog" aria-modal="true" aria-labelledby="reward-title">
        {animal ? (
          <>
            <div class="reward-picture">
              <Animal species={animal.species} coloring={animal.coloring} sick={false} pose="stand" />
            </div>
            <h2 id="reward-title" class="reward-title">
              Новый друг!
            </h2>
            {rare && <p class="reward-rare">⭐ Редкий!</p>}
          </>
        ) : (
          <>
            <div class="reward-picture reward-pill" aria-hidden="true">
              💊
            </div>
            <h2 id="reward-title" class="reward-title">
              Лекарство в аптечку!
            </h2>
          </>
        )}
        <button type="button" class="reward-ok">
          Ура!
        </button>
      </div>
    </div>
  );
}
