// Окно домика: кто сейчас сидит внутри. SPEC.md, раздел «Поляна и домики».
// Раскраски с числом зверьков; нажатие на раскраску выпускает одного такого зверька на поляну.
// Закрывается крестиком, нажатием мимо окна или «Назад» на Android.

import { useEffect, useRef } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { findSpecies, type SpeciesId } from '../config/species';
import { houseContents } from '../logic/meadow';
import type { Animal as ZooAnimal } from '../model/types';

interface Props {
  species: SpeciesId;
  animals: readonly ZooAnimal[];
  onRelease: (coloring: string) => void;
  onClose: () => void;
}

export function HouseDialog({ species, animals, onRelease, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  const inside = houseContents(animals, species);

  return (
    <dialog
      ref={dialogRef}
      class="poses house-dialog"
      aria-labelledby="house-title"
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
          <h2 id="house-title" class="poses-title">
            {findSpecies(species)?.title}
          </h2>
          <button class="settings-close" type="button" aria-label="Закрыть" onClick={onClose}>
            ✕
          </button>
        </header>
        {inside.length === 0 ? (
          <p class="house-empty">Все гуляют</p>
        ) : (
          <div class="house-row">
            {inside.map(({ coloring, count }) => (
              <button key={coloring.id} class="house-card" type="button" onClick={() => onRelease(coloring.id)}>
                <Animal class="poses-pic" species={species} coloring={coloring.id} />
                <span class="house-count">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
