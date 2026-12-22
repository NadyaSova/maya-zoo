// Окно «Что Майя сделала в этот день»: отметить задание, которое сделали, но забыли отметить.
// SPEC.md, раздел «Забытые отметки». Открывается из календаря в настройках, когда включена отметка забытого.
// Нажатие на задание выбирает его или снимает выбор; можно выбрать несколько. Отмечает вторая кнопка — все выбранные
// сразу: отменить такую отметку нельзя.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { TaskConfig, TaskId } from '../config/tasks';
import type { DayKey } from '../model/types';
import { TaskIcon } from './TaskIcon';

interface Props {
  day: DayKey;
  /** Что можно отметить за этот день (logic/rules.ts, forgottenTasks). */
  tasks: readonly (TaskConfig & { id: TaskId })[];
  /** Выбранные задания в порядке списка. */
  onMark: (taskIds: TaskId[]) => void;
  onClose: () => void;
}

export function ForgottenDialog({ day, tasks, onMark, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<ReadonlySet<TaskId>>(new Set());

  function toggle(id: TaskId) {
    setChosen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      class="confirm"
      aria-labelledby="forgotten-title"
      onCancel={(e) => {
        e.preventDefault(); // Esc или «Назад» на Android: окно убирает родитель
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose(); // нажали мимо окна
      }}
    >
      <div class="confirm-box">
        <p id="forgotten-title" class="confirm-text">
          Что Майя сделала {day.split('-').reverse().join('.')}, но забыла отметить?
        </p>
        <div class="forgotten-tasks">
          {tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              class={`confirm-btn${chosen.has(t.id) ? ' forgotten-chosen' : ''}`}
              aria-pressed={chosen.has(t.id)}
              onClick={() => toggle(t.id)}
            >
              <span aria-hidden="true"><TaskIcon task={t} /></span> {t.label}
            </button>
          ))}
        </div>
        <div class="confirm-actions">
          <button type="button" class="confirm-btn" onClick={onClose}>
            Отмена
          </button>
          <button type="button" class="confirm-btn confirm-ok" disabled={chosen.size === 0}
            onClick={() => onMark(tasks.filter((t) => chosen.has(t.id)).map((t) => t.id))}
          >
            Отметить
          </button>
        </div>
      </div>
    </dialog>
  );
}
