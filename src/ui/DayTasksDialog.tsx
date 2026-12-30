// Окно «Задания дня»: отметить задание, которое сделали, но забыли отметить, или сделать задание необязательным.
// SPEC.md, раздел «Задания по дням». Открывается из календаря в настройках, когда меняют задания по дням.
// У каждого задания выбирается одно из двух или ничего: повторное нажатие снимает выбор. Всё применяет «Сохранить»:
// забытую отметку отменить нельзя.

import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TaskId } from '../config/tasks';
import type { DayTask } from '../logic/rules';
import type { DayKey } from '../model/types';
import { TaskIcon } from './TaskIcon';

/** Что поменять у заданий дня, в порядке списка. */
export interface DayChanges {
  /** Отметить сделанными. */
  done: TaskId[];
  /** Сделать необязательными (on) или снова обязательными. */
  optional: { taskId: TaskId; on: boolean }[];
}

type Choice = 'done' | 'optional' | null;

interface Props {
  day: DayKey;
  /** Что можно поменять в этот день (logic/rules.ts, dayTasks). */
  tasks: readonly DayTask[];
  onSave: (changes: DayChanges) => void;
  onClose: () => void;
}

export function DayTasksDialog({ day, tasks, onSave, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  /** Только то, что нажали; остальное — как сейчас в зоопарке. */
  const [picked, setPicked] = useState<Partial<Record<TaskId, Choice>>>({});

  const choice = ({ task, optional }: DayTask): Choice => {
    const p = picked[task.id];
    return p === undefined ? (optional ? 'optional' : null) : p;
  };
  const toggle = (t: DayTask, to: 'done' | 'optional') => setPicked((p) => ({ ...p, [t.task.id]: choice(t) === to ? null : to }));

  const changes: DayChanges = {
    done: tasks.filter((t) => choice(t) === 'done').map((t) => t.task.id),
    // Необязательное отметили сделанным — необязательным оно и остаётся: иначе за день сначала записался бы пропуск.
    optional: tasks
      .filter((t) => choice(t) !== 'done' && (choice(t) === 'optional') !== t.optional)
      .map((t) => ({ taskId: t.task.id, on: !t.optional })),
  };

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      class="confirm"
      aria-labelledby="day-tasks-title"
      onCancel={(e) => {
        e.preventDefault(); // Esc или «Назад» на Android: окно убирает родитель
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose(); // нажали мимо окна
      }}
    >
      <div class="confirm-box">
        <p id="day-tasks-title" class="confirm-text">
          Задания за {day.split('-').reverse().join('.')}
        </p>
        <div class="day-tasks">
          {tasks.map((t) => (
            <Fragment key={t.task.id}>
              <span class="day-task-name">
                <span aria-hidden="true">
                  <TaskIcon task={t.task} />
                </span>{' '}
                {t.task.label}
              </span>
              {t.canMark && (
                <button
                  type="button"
                  class={`confirm-btn day-choice day-choice-done${choice(t) === 'done' ? ' day-chosen' : ''}`}
                  aria-label={`${t.task.title}: сделала`}
                  aria-pressed={choice(t) === 'done'}
                  onClick={() => toggle(t, 'done')}
                >
                  Сделала
                </button>
              )}
              {t.canSetOptional && (
                <button
                  type="button"
                  class={`confirm-btn day-choice day-choice-optional${choice(t) === 'optional' ? ' day-chosen' : ''}`}
                  aria-label={`${t.task.title}: не обязательно`}
                  aria-pressed={choice(t) === 'optional'}
                  onClick={() => toggle(t, 'optional')}
                >
                  Не обязательно
                </button>
              )}
            </Fragment>
          ))}
        </div>
        <p class="day-tasks-hint">«Не обязательно»: если не сделать, никто не заболеет, но и новый зверёк не придёт.</p>
        <div class="confirm-actions">
          <button type="button" class="confirm-btn" onClick={onClose}>
            Отмена
          </button>
          <button
            type="button"
            class="confirm-btn confirm-ok"
            disabled={changes.done.length === 0 && changes.optional.length === 0}
            onClick={() => onSave(changes)}
          >
            Сохранить
          </button>
        </div>
      </div>
    </dialog>
  );
}
