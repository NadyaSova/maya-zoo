// Главный экран. На шаге 0 — только раскладка: вольер, панель с кнопками-заглушками, шестерёнка.

const STUB_TASKS = [
  { id: 'shower', icon: '🚿', label: 'Душ' },
  { id: 'dishes', icon: '🍽️', label: 'Посуда' },
  { id: 'homework', icon: '📚', label: 'Домашка' },
];

export function App() {
  return (
    <main class="screen">
      <section class="enclosure" aria-label="Вольер" />

      <aside class="panel" aria-label="Задания">
        {STUB_TASKS.map((task) => (
          <button key={task.id} class="task-btn" type="button">
            <span class="task-icon" aria-hidden="true">
              {task.icon}
            </span>
            <span class="task-label">{task.label}</span>
          </button>
        ))}
      </aside>

      <button class="settings-btn" type="button" aria-label="Настройки">
        ⚙️
      </button>
    </main>
  );
}
