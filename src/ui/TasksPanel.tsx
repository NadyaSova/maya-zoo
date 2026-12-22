// Кнопки заданий на главном экране. Строятся из src/config/tasks.ts.
// Состояния: можно нажать / сделано сегодня (галочка, приглушено) / идёт таймер / занято другим таймером.

import type { ComponentChildren } from 'preact';
import { TASKS, type TaskId } from '../config/tasks';
import { taskStatus } from '../logic/timer';
import type { ZooState } from '../model/types';
import { TaskIcon } from './TaskIcon';

interface Props {
  state: ZooState;
  now: number;
  onTask: (taskId: TaskId) => void;
  /** Что стоит над кнопками (аптечка, под шестерёнкой). */
  top?: ComponentChildren;
  /** Что стоит под кнопками (кнопка отмены). */
  bottom?: ComponentChildren;
}

// Панель — узкая колонка сверху вниз: место под шестерёнку, аптечка, задания, отмена.
// Задания ужимаются по высоте экрана, чтобы всё помещалось и не растягивало экран вниз.
export function TasksPanel({ state, now, onTask, top, bottom }: Props) {
  return (
    <aside class="panel" aria-label="Задания">
      {top}
      <div class="tasks">
        {TASKS.map((task) => {
          const status = taskStatus(state, task.id, now);
          return (
            <button
              key={task.id}
              class={`task-btn task-${status}`}
              type="button"
              disabled={status === 'done' || status === 'busy'}
              aria-label={status === 'done' ? `${task.title}: сделано` : task.title}
              onClick={() => onTask(task.id)}
            >
              <span class="task-icon" aria-hidden="true">
                <TaskIcon task={task} />
              </span>
              <span class="task-label">{task.label}</span>
              {status === 'done' && (
                <span class="task-check" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
      {bottom}
    </aside>
  );
}
