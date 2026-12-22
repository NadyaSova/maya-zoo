// Окно «как выглядит зверёк»: одна раскраска крупно во всех позах. SPEC.md, раздел «Статистика».
// Открывается нажатием на карточку на странице «Кто живёт в зоопарке» (AnimalsScreen.tsx), есть ли такой зверёк или нет.
// Закрывается крестиком, нажатием мимо окна или «Назад» на Android.
// Взрослому по паролю здесь же можно заказать этого зверька следующим (SPEC.md, «Следующий зверёк на заказ»).

import { useEffect, useRef } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { POSES } from '../art/common';
import { StarIcon } from '../art/star';
import { isRare, type ColoringConfig, type SpeciesId } from '../config/species';

interface Props {
  species: SpeciesId;
  /** Название вида. */
  title: string;
  coloring: ColoringConfig;
  onClose: () => void;
  /**
   * Только для взрослых (по паролю): кнопка «Придёт следующим». ordered — этот зверёк уже заказан, тогда кнопка
   * снимает заказ. Без order кнопки нет.
   */
  order?: { ordered: boolean; onOrder: (on: boolean) => void };
}

export function PosesDialog({ species, title, coloring, onClose, order }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      class="poses"
      aria-labelledby="poses-title"
      onCancel={(e) => {
        e.preventDefault(); // Esc или «Назад» на Android: окно убирает родитель
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose(); // нажали мимо окна
      }}
    >
      <div class="poses-box">
        <header class="poses-head">
          <h2 id="poses-title" class="poses-title">
            {title}: {coloring.title.toLowerCase()} {isRare(coloring.rarity) && <StarIcon class="animals-title-star" />}
          </h2>
          <button class="settings-close" type="button" aria-label="Закрыть" onClick={onClose}>
            ✕
          </button>
        </header>
        <div class="poses-row">
          {POSES.map((pose) => (
            <div key={pose} class="poses-card">
              <Animal class="poses-pic" species={species} coloring={coloring.id} pose={pose} />
            </div>
          ))}
        </div>
        {order && (
          <button class={`poses-order${order.ordered ? ' poses-order-on' : ''}`} type="button" onClick={() => order.onOrder(!order.ordered)}>
            {order.ordered ? '✕ Не надо следующим' : '🎁 Придёт следующим'}
          </button>
        )}
      </div>
    </dialog>
  );
}
