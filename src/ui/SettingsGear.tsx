// Шестерёнка настроек в углу главного экрана. Открывается долгим нажатием (1 секунда),
// чтобы Майя не заходила в настройки случайно. Пока палец держит шестерёнку, вокруг неё
// заполняется кружок; отпустили раньше — кружок сбрасывается, ничего не происходит.

import { HoldRing, useHold } from './hold';

/** Сколько держать палец, мс. */
const HOLD_MS = 1000;

export function SettingsGear({ onOpen }: { onOpen: () => void }) {
  const { holding, handlers } = useHold(HOLD_MS, onOpen);

  return (
    <button
      class={holding ? 'settings-btn settings-holding' : 'settings-btn'}
      type="button"
      aria-label="Настройки (держать палец)"
      {...handlers}
    >
      <HoldRing holding={holding} ms={HOLD_MS} />
      <span class="settings-icon" aria-hidden="true">
        ⚙️
      </span>
    </button>
  );
}
