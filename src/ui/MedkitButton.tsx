// Кнопка аптечки на главном экране: число лекарств и вход в режим лечения (SPEC.md, «Награда и лечение»).
// Видна, только если есть лекарства или больные. Место под неё в панели заданий занято всегда,
// чтобы кнопки заданий не прыгали, когда аптечка появляется.
//
// Лекарства есть и есть больные — аптечка мягко пульсирует, нажатие включает режим лечения.
// Лечить нечем или некого — аптечка «встряхивается», больше ничего не происходит.
// Число выросло — аптечка подпрыгивает (лекарство долетело после сцены «Лекарство»).

import { useEffect, useRef } from 'preact/hooks';
import { Medkit } from '../art/medkit';

interface Props {
  /** Сколько лекарств показать. Может быть меньше, чем в состоянии, пока идёт сцена «Лекарство». */
  count: number;
  /** Сколько больных. */
  sick: number;
  /** Включён режим лечения. */
  active: boolean;
  /** Включить или выключить режим лечения. Не вызывается, если лечить нечем или некого. */
  onPress: () => void;
}

export function MedkitButton({ count, sick, active, onPress }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const prev = useRef(count);
  const visible = count > 0 || sick > 0;
  const canHeal = count > 0 && sick > 0;

  useEffect(() => {
    if (count > prev.current) {
      ref.current?.animate(
        [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(-14%) scale(1.15)', offset: 0.35 },
          { transform: 'translateY(0) scale(0.95)', offset: 0.7 },
          { transform: 'translateY(0) scale(1)' },
        ],
        { duration: 600, easing: 'ease-out' },
      );
    }
    prev.current = count;
  }, [count]);

  const press = () => {
    if (active || canHeal) {
      onPress();
      return;
    }
    ref.current?.animate(
      [
        { transform: 'rotate(0)' },
        { transform: 'rotate(-9deg)', offset: 0.2 },
        { transform: 'rotate(8deg)', offset: 0.45 },
        { transform: 'rotate(-5deg)', offset: 0.7 },
        { transform: 'rotate(0)' },
      ],
      { duration: 450, easing: 'ease-in-out' },
    );
  };

  return (
    <div class="medkit-slot">
      {visible && (
        <button
          ref={ref}
          type="button"
          class={`medkit-btn${active ? ' medkit-active' : canHeal ? ' medkit-ready' : ''}`}
          aria-label={`Аптечка: ${count}`}
          aria-pressed={active}
          onClick={press}
        >
          <svg viewBox="-72 -104 144 116" aria-hidden="true">
            <Medkit />
          </svg>
          <span class={`medkit-count${count === 0 ? ' medkit-empty' : ''}`}>{count}</span>
        </button>
      )}
    </div>
  );
}
