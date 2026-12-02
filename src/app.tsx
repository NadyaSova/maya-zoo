// Главный экран: вольер, кнопки заданий, аптечка, таймер, сцены награды и лечения, настройки.
// Здесь живёт состояние зоопарка: загрузка, проверка пропущенных дней и закончившегося таймера,
// сохранение после каждого изменения.
//
// Награда и лечение сохраняются ДО сцены: закрыть приложение посреди анимации — ничего не потерять.
// Сцена только показывает уже случившееся. Пока идёт «Новый друг», новый зверёк в вольере скрыт;
// пока идёт «Лекарство», аптечка показывает на одно лекарство меньше.

import { useEffect, useRef, useState } from 'preact/hooks';
import { findTask, type TaskId } from './config/tasks';
import { completeTask, healAnimal, RuleError, timerEndsAt } from './logic/rules';
import { cancelTimer, catchUp, startTimer } from './logic/timer';
import type { Animal, Reward, ZooState } from './model/types';
import { setUpdateGuard } from './pwa';
import { downloadBackup } from './storage/browser';
import { installConsoleApi } from './storage/console';
import { openZooDb, type ZooDb } from './storage/db';
import { loadState, saveState } from './storage/repo';
import { Enclosure } from './ui/Enclosure';
import { MedkitButton } from './ui/MedkitButton';
import { Scene, type SceneAnimal, type SceneType } from './ui/Scene';
import { SettingsGear } from './ui/SettingsGear';
import { SettingsScreen } from './ui/SettingsScreen';
import { playAdoptSound, playFinishMelody, playHealSound, playMedicineSound, unlockAudio } from './ui/sound';
import { TasksPanel } from './ui/TasksPanel';
import { TimerScreen } from './ui/TimerScreen';
import { useWakeLock } from './ui/wakeLock';

/** Как часто проверять, не наступил ли новый день, пока приложение открыто. */
const CHECK_EVERY_MS = 60_000;

/**
 * Сколько после закрытия сцены не принимать нажатия на кнопки и зверьков, мс. Палец, которым
 * проматывали сцену, ещё может быть на экране: его отпускание не должно нажать то, что под сценой.
 */
const AFTER_SCENE_MS = 450;

/** Сцена в очереди. animalId — новый зверёк (adopt): он скрыт в вольере, пока сцена не кончится. */
interface QueuedScene {
  key: number;
  type: SceneType;
  animal: SceneAnimal | null;
  animalId: string | null;
}

const SCENE_SOUND: Record<SceneType, () => void> = {
  adopt: playAdoptSound,
  medicine: playMedicineSound,
  heal: playHealSound,
};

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
  /** Сцены по очереди: обычно одна, но награда может прийти, пока показывается другая. */
  const [scenes, setScenes] = useState<QueuedScene[]>([]);
  const sceneKey = useRef(0);
  const sceneClosedAt = useRef(0);
  const [healMode, setHealMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /**
   * Приложение на экране. Пока оно свёрнуто, сцена не идёт: таймер мог закончиться в фоне,
   * и Майя должна увидеть сцену, когда откроет приложение. Свернули посреди сцены — при открытии она начнётся заново.
   */
  const [visible, setVisible] = useState(document.visibilityState === 'visible');
  /** Последнее сохранение: новая версия приложения не перезагружает страницу, пока оно не закончилось. */
  const lastSave = useRef<Promise<unknown>>(Promise.resolve());
  /**
   * Можно ли перезагрузить страницу на новую версию (src/pwa.ts): нет сцен в очереди и закрыты настройки.
   * Настройки — потому что выбор файла копии на Android сворачивает приложение.
   */
  const quietRef = useRef(true);
  quietRef.current = scenes.length === 0 && !settingsOpen;

  /** Новое состояние: на экран и в базу. То же самое состояние не сохраняется повторно. */
  function commit(next: ZooState): Promise<void> {
    if (next === stateRef.current) return Promise.resolve();
    stateRef.current = next;
    setState(next);
    setNow(Date.now());
    const saved = saveState(db, next);
    lastSave.current = saved;
    saved.then(
      () => setSaveError(null),
      (e: unknown) => {
        console.error('Не получилось сохранить', e);
        setSaveError(e instanceof Error ? e.message : String(e));
      },
    );
    return saved;
  }

  function playScene(type: SceneType, animal: Animal | null, hideAnimal: boolean) {
    const item: QueuedScene = {
      key: ++sceneKey.current,
      type,
      animal: animal ? { species: animal.species, coloring: animal.coloring } : null,
      animalId: hideAnimal && animal ? animal.id : null,
    };
    setHealMode(false);
    setScenes((q) => [...q, item]);
  }

  function onSceneDone() {
    sceneClosedAt.current = performance.now();
    setScenes((q) => q.slice(1));
  }

  /** Только что закрылась сцена: нажатие — скорее всего тот же палец, которым её проматывали. */
  function justClosed(): boolean {
    return performance.now() - sceneClosedAt.current < AFTER_SCENE_MS;
  }

  /** Награда уже сохранена (commit вызван раньше), сцена только показывает её. */
  function showReward(reward: Reward, after: ZooState) {
    if (reward.kind === 'medicine') {
      playScene('medicine', null, false);
      return;
    }
    const animal = after.animals.find((a) => a.id === reward.animalId);
    if (animal) playScene('adopt', animal, true);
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
    if (!task || justClosed()) return;
    setHealMode(false);
    unlockAudio(); // звук разрешается только по нажатию — тогда мелодия в конце таймера и звуки сцен сыграют
    const t = Date.now();
    try {
      if (task.timerSec !== null) {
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

  /** Аптечка: включить или выключить режим лечения. MedkitButton не зовёт сюда, если лечить нечем или некого. */
  function onMedkit() {
    if (justClosed()) return;
    unlockAudio();
    setHealMode((on) => !on);
  }

  /** Нажатие на зверька. В режиме лечения больной лечится, нажатие на здорового — выход из режима. */
  function onAnimalTap(animal: Animal) {
    if (!healMode || justClosed()) return;
    const s = stateRef.current;
    // Зверёк из вольера мог устареть: берём его из текущего состояния.
    const current = s.animals.find((a) => a.id === animal.id);
    if (!current?.sick || s.medicines <= 0) {
      setHealMode(false);
      return;
    }
    try {
      void commit(healAnimal(s, current.id, Date.now()));
    } catch (e) {
      setHealMode(false);
      if (e instanceof RuleError) console.warn(e.message);
      else throw e;
      return;
    }
    playScene('heal', current, false);
  }

  function onOpenSettings() {
    setHealMode(false);
    setNow(Date.now());
    setSettingsOpen(true);
  }

  function onExport() {
    downloadBackup(stateRef.current, Date.now());
  }

  /**
   * Зоопарк заменён копией. Сцены в очереди относятся к старому зоопарку — убрать их.
   * Потом обычная проверка: таймер из копии мог закончиться, а дни после копии — пройти без заданий.
   */
  function onReplace(next: ZooState) {
    setScenes([]);
    void commit(next);
    checkDays();
  }

  /** В режиме лечения нажатие мимо больного зверька и мимо аптечки — выход из режима. */
  function onScreenPointerDown(e: PointerEvent) {
    if (!healMode) return;
    const target = e.target as Element | null;
    if (target?.closest('.zoo-animal, .medkit-btn')) return;
    setHealMode(false);
  }

  useEffect(() => {
    checkDays();
    const onVisible = () => {
      const shown = document.visibilityState === 'visible';
      setVisible(shown);
      if (shown) checkDays();
    };
    document.addEventListener('visibilitychange', onVisible);
    const id = setInterval(checkDays, CHECK_EVERY_MS);
    installConsoleApi({ get: () => stateRef.current, set: commit });
    setUpdateGuard({ quiet: () => quietRef.current, saved: () => lastSave.current });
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

  const hiddenIds = new Set(scenes.flatMap((s) => (s.animalId ? [s.animalId] : [])));
  // Лекарство «долетает» до аптечки в конце сцены: до этого счётчик показывает на одно меньше.
  const shownMedicines = Math.max(0, state.medicines - scenes.filter((s) => s.type === 'medicine').length);
  const sickCount = state.animals.filter((a) => a.sick).length;
  const scene = scenes[0];

  // Лечить больше некого или нечем (например, состояние заменили из консоли) — выйти из режима лечения.
  useEffect(() => {
    if (healMode && (sickCount === 0 || state.medicines === 0)) setHealMode(false);
  }, [healMode, sickCount, state.medicines]);

  return (
    <main class={healMode ? 'screen healing' : 'screen'} onPointerDown={onScreenPointerDown}>
      <Enclosure animals={state.animals} onAnimalTap={onAnimalTap} healMode={healMode} hiddenIds={hiddenIds} />

      <TasksPanel state={state} now={now} onTask={onTask}>
        <MedkitButton count={shownMedicines} sick={sickCount} active={healMode} onPress={onMedkit} />
      </TasksPanel>

      <SettingsGear onOpen={onOpenSettings} />

      {settingsOpen && (
        <SettingsScreen state={state} now={now} onClose={() => setSettingsOpen(false)} onExport={onExport} onReplace={onReplace} />
      )}
      {timer && <TimerScreen state={state} onCancel={onCancelTimer} />}
      {scene && visible && (
        <Scene key={scene.key} type={scene.type} animal={scene.animal} onCue={SCENE_SOUND[scene.type]} onDone={onSceneDone} />
      )}

      {saveError && <p class="save-error">Не получилось сохранить: {saveError}</p>}
    </main>
  );
}
