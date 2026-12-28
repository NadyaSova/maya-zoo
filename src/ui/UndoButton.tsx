// Кнопка отмены последней награды внизу панели заданий (SPEC.md, «Задания»). Видна, только когда
// отменять есть что (undoableCompletion в src/logic/rules.ts): последней была награда за задание
// без таймера (сейчас таймеры выключены — за любое), и её ещё не отменяли. Срабатывает долгим нажатием — 1.5 секунды, чтобы не нажать случайно.
// Место под кнопку в панели занято всегда, чтобы кнопки заданий не прыгали.

import { HoldRing, useHold } from './hold';

/** Сколько держать палец, мс. Должно совпадать с transition у .undo-icon в styles.css. */
const HOLD_MS = 1500;

interface Props {
  /** Подпись для экранного диктора: что отменится. null — отменять нечего, кнопки нет. */
  what: string | null;
  onUndo: () => void;
}

export function UndoButton({ what, onUndo }: Props) {
  const { holding, handlers } = useHold(HOLD_MS, onUndo);

  return (
    <div class="undo-slot">
      {what !== null && (
        <button
          class={holding ? 'undo-btn holding' : 'undo-btn'}
          type="button"
          aria-label={`Отменить: ${what} (держать палец)`}
          {...handlers}
        >
          <HoldRing holding={holding} ms={HOLD_MS} />
          <span class="undo-icon" aria-hidden="true">
            ↩️
          </span>
        </button>
      )}
    </div>
  );
}
