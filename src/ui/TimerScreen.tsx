// Экран идущего таймера: на весь экран, большой круговой обратный отсчёт, иконка задания, «Отмена».
// SPEC.md, «Экраны», п. 2. Оставшееся время считается от момента старта (logic/timer.ts), а не
// уменьшением счётчика, поэтому после перезагрузки отсчёт продолжается с правильного места.
// Дошёл до нуля — зовёт onEnd при каждом обновлении цифр, пока таймер не снимут: награду выдаёт app.tsx (catchUp).
// Один setTimeout на всё время не годится: часы планшета могут перевестись посреди отсчёта, а сам планшет — уснуть,
// и тогда на экране уже 0:00, а setTimeout сработал слишком рано или ещё ждёт.

import { useEffect, useRef, useState } from 'preact/hooks';
import { findTask } from '../config/tasks';
import * as clock from '../logic/clock';
import { clockText, remainingMs } from '../logic/timer';
import type { ZooState } from '../model/types';
import { TaskIcon } from './TaskIcon';

interface Props {
  state: ZooState;
  /** Время вышло. Зовётся повторно, пока таймер не снимут. */
  onEnd: () => void;
  onCancel: () => void;
}

/** Как часто обновлять цифры и круг. */
const TICK_MS = 250;
const R = 90;
const CIRCLE = 2 * Math.PI * R;
/** Последние секунды отсчёта: в них дуга становится красной. */
const RED_MS = 10_000;

export function TimerScreen({ state, onEnd, onCancel }: Props) {
  const [now, setNow] = useState(clock.now());
  // Свежие state и onEnd для setInterval.
  const live = useRef({ state, onEnd });
  live.current = { state, onEnd };
  useEffect(() => {
    const id = setInterval(() => {
      const t = clock.now();
      setNow(t);
      if (remainingMs(live.current.state, t) === 0) live.current.onEnd();
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const timer = state.activeTimer;
  if (!timer) return null;
  const task = findTask(timer.taskId);
  const left = remainingMs(state, now);
  const part = left / (timer.durationSec * 1000);

  return (
    <div class="timer-screen" role="timer" aria-label={task?.title}>
      <div class="timer-ring">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r={R} class="timer-track" />
          <circle
            cx="100"
            cy="100"
            r={R}
            class={left <= RED_MS ? 'timer-arc timer-arc-end' : 'timer-arc'}
            stroke-dasharray={CIRCLE}
            stroke-dashoffset={CIRCLE * (1 - part)}
            transform="rotate(-90 100 100)"
          />
        </svg>
        <div class="timer-center">
          <span class="timer-icon" aria-hidden="true">
            {task && <TaskIcon task={task} />}
          </span>
          <span class="timer-clock">{clockText(left)}</span>
        </div>
      </div>

      <button type="button" class="timer-cancel" onClick={onCancel}>
        Отмена
      </button>
    </div>
  );
}
