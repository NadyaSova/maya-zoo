// Долгое нажатие: шестерёнка настроек и кнопка отмены награды. Пока палец держит кнопку,
// holding = true и вокруг кнопки заполняется кружок (HoldRing); продержали ms — onDone;
// отпустили раньше — кружок сбрасывается, ничего не происходит.
// Палец, чуть сдвинувшийся по кнопке, нажатие не сбрасывает.

import { useEffect, useRef, useState } from 'preact/hooks';

/** Длина окружности кольца (r = 44 в координатах SVG 100×100). */
const RING = 2 * Math.PI * 44;

export function useHold(ms: number, onDone: () => void) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  function stop() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }

  useEffect(() => stop, []);

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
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
      done.current();
    }, ms);
  }

  return { holding, handlers: { onPointerDown, onPointerUp: stop, onPointerCancel: stop } };
}

/** Кружок вокруг кнопки: заполняется за ms, пока держат палец; отпустили — пропадает сразу. */
export function HoldRing({ holding, ms }: { holding: boolean; ms: number }) {
  return (
    <svg class={holding ? 'hold-ring holding' : 'hold-ring'} viewBox="0 0 100 100" aria-hidden="true">
      <circle
        cx="50"
        cy="50"
        r="44"
        style={{
          strokeDasharray: RING,
          strokeDashoffset: holding ? 0 : RING,
          transition: holding ? `stroke-dashoffset ${ms}ms linear` : 'none',
        }}
      />
    </svg>
  );
}
