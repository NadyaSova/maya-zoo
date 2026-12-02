// Главный экран: вольер, кнопки заданий, таймер, награда; шестерёнка — шаг 7.
// Здесь живёт состояние зоопарка: загрузка, проверка пропущенных дней и закончившегося таймера,
// сохранение после каждого изменения.

import { useEffect, useRef, useState } from 'preact/hooks';
import { findTask, type TaskId } from './config/tasks';
import { completeTask, RuleError, timerEndsAt } from './logic/rules';
import { cancelTimer, catchUp, startTimer } from './logic/timer';
import type { Reward, ZooState } from './model/types';
import { installConsoleApi } from './storage/console';
import { openZooDb, type ZooDb } from './storage/db';
import { loadState, saveState } from './storage/repo';
import { Enclosure } from './ui/Enclosure';
import { RewardDialog, type ShownReward } from './ui/RewardDialog';
import { playFinishMelody, unlockAudio } from './ui/sound';
import { TasksPanel } from './ui/TasksPanel';
import { TimerScreen } from './ui/TimerScreen';
import { useWakeLock } from './ui/wakeLock';

/** Как часто проверять, не наступил ли новый день, пока приложение открыто. */
const CHECK_EVERY_MS = 60_000;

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
  /** Время для кнопок заданий: с 04:00 «сделано» снова становится «можно». Обновляется при каждой проверке. */
  const [now, setNow] = useState(Date.now());
  const [shown, setShown] = useState<ShownReward | null>(null);

  /** Новое состояние: на экран и в базу. То же самое состояние не сохраняется повторно. */
  function commit(next: ZooState): Promise<void> {
    if (next === stateRef.current) return Promise.resolve();
    stateRef.current = next;
    setState(next);
    setNow(Date.now());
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

  /** Награда уже сохранена (commit вызван раньше), окно только показывает её. Шаг 6 заменит окно сценами. */
  function showReward(reward: Reward, after: ZooState) {
    const animal = reward.kind === 'animal' ? (after.animals.find((a) => a.id === reward.animalId) ?? null) : null;
    setShown({ reward, animal });
  }

  /**
   * При запуске, при возвращении в приложение, раз в минуту и в момент окончания таймера:
   * сначала засчитать закончившийся таймер (в день его окончания), потом пропущенные дни.
   */
  function checkDays() {
    const t = Date.now();
    setNow(t);
    const { state: next, reward } = catchUp(stateRef.current, t, Math.random);
    void commit(next);
    if (reward) {
      playFinishMelody();
      showReward(reward, next);
    }
  }

  /** Нажатие на кнопку задания: с таймером — запустить таймер, без таймера — сразу награда. */
  function onTask(taskId: TaskId) {
    const task = findTask(taskId);
    if (!task) return;
    const t = Date.now();
    try {
      if (task.timerSec !== null) {
        unlockAudio(); // звук разрешается только по нажатию — тогда мелодия в конце сыграет
        void commit(startTimer(stateRef.current, taskId, t));
      } else {
        const { state: next, reward } = completeTask(stateRef.current, taskId, t, Math.random);
        void commit(next);
        showReward(reward, next);
      }
    } catch (e) {
      // Кнопка уже должна быть неактивна; сюда попадаем только при гонке нажатий.
      if (e instanceof RuleError) console.warn(e.message);
      else throw e;
    }
  }

  function onCancelTimer() {
    void commit(cancelTimer(stateRef.current));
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

  // Окончание таймера, пока приложение открыто. Если вкладка спала и проспала момент,
  // таймер засчитается при возвращении (visibilitychange) или на ежеминутной проверке.
  const timer = state.activeTimer;
  useEffect(() => {
    if (!timer) return;
    const id = setTimeout(checkDays, Math.max(0, timerEndsAt(timer) - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [timer]);

  useWakeLock(timer !== null);

  return (
    <main class="screen">
      <Enclosure animals={state.animals} />

      <TasksPanel state={state} now={now} onTask={onTask} />

      <button class="settings-btn" type="button" aria-label="Настройки">
        ⚙️
      </button>

      {timer && <TimerScreen state={state} onCancel={onCancelTimer} />}
      {shown && <RewardDialog shown={shown} onClose={() => setShown(null)} />}

      {saveError && <p class="save-error">Не получилось сохранить: {saveError}</p>}
    </main>
  );
}
