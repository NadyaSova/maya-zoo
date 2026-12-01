// Главный экран: вольер, панель заданий (пока заглушки — шаг 5), шестерёнка (шаг 7).
// Здесь живёт состояние зоопарка: загрузка, проверка пропущенных дней, сохранение после каждого изменения.

import { useEffect, useRef, useState } from 'preact/hooks';
import { processMissedDays } from './logic/rules';
import type { ZooState } from './model/types';
import { installConsoleApi } from './storage/console';
import { openZooDb, type ZooDb } from './storage/db';
import { loadState, saveState } from './storage/repo';
import { Enclosure } from './ui/Enclosure';

/** Как часто проверять, не наступил ли новый день, пока приложение открыто. */
const CHECK_EVERY_MS = 60_000;

const STUB_TASKS = [
  { id: 'shower', icon: '🚿', label: 'Душ' },
  { id: 'dishes', icon: '🍽️', label: 'Посуда' },
  { id: 'homework', icon: '📚', label: 'Домашка' },
];

type Load = { kind: 'loading' } | { kind: 'ready'; db: ZooDb; state: ZooState } | { kind: 'error'; message: string };

export function App() {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  useEffect(() => {
    (async () => {
      const db = await openZooDb();
      const state = await loadState(db, Date.now());
      setLoad({ kind: 'ready', db, state });
    })().catch((e: unknown) => {
      console.error('Хранилище не открылось', e);
      setLoad({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    });
  }, []);

  if (load.kind === 'loading') return <main class="screen" />;
  if (load.kind === 'error') {
    return (
      <main class="screen-message">
        <p>Не получилось открыть зоопарк. {load.message}</p>
      </main>
    );
  }
  return <Zoo db={load.db} initial={load.state} />;
}

function Zoo({ db, initial }: { db: ZooDb; initial: ZooState }) {
  const [state, setState] = useState(initial);
  // Обработчики таймеров и событий браузера видят свежее состояние через ссылку.
  const stateRef = useRef(initial);
  const [saveError, setSaveError] = useState<string | null>(null);

  /** Новое состояние: на экран и в базу. То же самое состояние не сохраняется повторно. */
  function commit(next: ZooState): Promise<void> {
    if (next === stateRef.current) return Promise.resolve();
    stateRef.current = next;
    setState(next);
    const saved = saveState(db, next);
    saved.then(
      () => setSaveError(null),
      (e: unknown) => {
        console.error('Не получилось сохранить', e);
        setSaveError(e instanceof Error ? e.message : String(e));
      },
    );
    return saved;
  }

  /** Пропущенные дни: при запуске, при возвращении в приложение и раз в минуту. */
  function checkDays() {
    void commit(processMissedDays(stateRef.current, Date.now(), Math.random));
  }

  useEffect(() => {
    checkDays();
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkDays();
    };
    document.addEventListener('visibilitychange', onVisible);
    const id = setInterval(checkDays, CHECK_EVERY_MS);
    installConsoleApi({ get: () => stateRef.current, set: commit });
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(id);
      delete window.mayaZoo;
    };
  }, []);

  return (
    <main class="screen">
      <Enclosure animals={state.animals} />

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

      {saveError && <p class="save-error">Не получилось сохранить: {saveError}</p>}
    </main>
  );
}
