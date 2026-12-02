// Шестерёнка настроек в углу главного экрана. Открывается долгим нажатием (1 секунда),
// чтобы Майя не заходила в настройки случайно. Пока палец держит шестерёнку, вокруг неё
// заполняется кружок; отпустили раньше — кружок сбрасывается, ничего не происходит.

import { useEffect, useRef, useState } from 'preact/hooks';

/** Сколько держать палец, мс. */
export const HOLD_MS = 1000;

/** Длина окружности кольца (r = 44 в координатах SVG). */
const RING = 2 * Math.PI * 44;

export function SettingsGear({ onOpen }: { onOpen: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function stop() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }

  useEffect(() => stop, []);

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    // Палец чуть сдвинулся — нажатие не теряется, пока его не отпустили.
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      // указатель уже отпущен — тогда и захватывать нечего
    }
    stop();
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onOpen();
    }, HOLD_MS);
  }

  return (
    <button
      class={holding ? 'settings-btn settings-holding' : 'settings-btn'}
      type="button"
      aria-label="Настройки (держать палец)"
      onPointerDown={onPointerDown}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <svg class="settings-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" style={{ strokeDasharray: RING, strokeDashoffset: holding ? 0 : RING }} />
      </svg>
      <span class="settings-icon" aria-hidden="true">
        ⚙️
      </span>
    </button>
  );
}
