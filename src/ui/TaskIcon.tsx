// Иконка задания. У «Посуды» — свой рисунок (src/art/dishes.tsx), у остальных — эмодзи из src/config/tasks.ts.

import { DishesIcon } from '../art/dishes';
import type { TaskConfig } from '../config/tasks';

export function TaskIcon({ task }: { task: TaskConfig }) {
  if (task.id === 'dishes') return <DishesIcon />;
  return <>{task.icon}</>;
}
