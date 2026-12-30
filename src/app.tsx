// Главный экран: вольер, кнопки заданий, аптечка, отмена награды, таймер, сцены награды и лечения, настройки.
// Здесь живёт состояние зоопарка: загрузка, проверка пропущенных дней и закончившегося таймера,
// сохранение после каждого изменения.
//
// Награда и лечение сохраняются ДО сцены: закрыть приложение посреди анимации — ничего не потерять.
// Сцена только показывает уже случившееся. Пока идёт «Новый друг», новый зверёк в вольере скрыт;
// пока идёт «Лекарство», аптечка показывает на одно лекарство меньше; пока идёт сцена приза, новый приз
// не ждёт посреди вольера. Приз за 25-го зверька — сцена приза сразу после «Новый друг».

import { useEffect, useRef, useState } from 'preact/hooks';
import type { BedLook } from './config/prizes';
import type { SpeciesId } from './config/species';
import { findTask, usesTimer, type TaskId } from './config/tasks';
import * as clock from './logic/clock';
import {
  completeTask,
  healAnimal,
  markForgotten,
  moveAnimal,
  orderNextAnimal,
  placePrize,
  RuleError,
  setOptional,
  toggleBlocky,
  undoableCompletion,
  undoLastReward,
  walkModeOn,
} from './logic/rules';
import { releaseFromHouse, ringBell, sendHome } from './logic/meadow';
import { isNewYear, isWinter } from './logic/season';
import { cancelTimer, catchUp, startTimer } from './logic/timer';
import type { Animal, AnimalLook, DayKey, Prize, Reward, ZooState } from './model/types';
import { setUpdateGuard } from './pwa';
import { downloadBackup } from './storage/browser';
import { installConsoleApi } from './storage/console';
import { openZooDb, type ZooDb } from './storage/db';
import { DEBUG_DB_NAME, enterDebugMode, leaveDebugMode, setClockOffset, startupDbName } from './storage/debugMode';
import { loadState, saveState } from './storage/repo';
import { ask } from './ui/confirm';
import type { DayChanges } from './ui/DayTasksDialog';
import { DebugPanel } from './ui/DebugPanel';
import { Enclosure } from './ui/Enclosure';
import { HouseDialog } from './ui/HouseDialog';
import { MedkitButton } from './ui/MedkitButton';
import { Scene, type SceneAnimal, type SceneType } from './ui/Scene';
import { SettingsGear } from './ui/SettingsGear';
import { SettingsScreen } from './ui/SettingsScreen';
import { playAdoptSound, playBedSound, playBellSound, playCubeSound, playFinishMelody, playHealSound, playLanternSound, playMedicineSound, playPuffSound, unlockAudio } from './ui/sound';
import { TasksPanel } from './ui/TasksPanel';
import { TimerScreen } from './ui/TimerScreen';
import { UndoButton } from './ui/UndoButton';
import { WalkBadge } from './ui/WalkBadge';
import { useWakeLock } from './ui/wakeLock';

/** Как часто проверять, не наступил ли новый день, пока приложение открыто. */
const CHECK_EVERY_MS = 60_000;

/**
 * Сколько после закрытия сцены не принимать нажатия на кнопки и зверьков, мс. Палец, которым
 * проматывали сцену, ещё может быть на экране: его отпускание не должно нажать то, что под сценой.
 */
const AFTER_SCENE_MS = 450;

/**
 * Сцена в очереди. hideId — новый зверёк (adopt) или приз (bed, cube): он скрыт в вольере, пока сцена не кончится.
 */
interface QueuedScene {
  key: number;
  type: SceneType;
  animal: SceneAnimal | null;
  /** Вид лежанки в сцене «Лежанка». */
  bedLook: BedLook;
  hideId: string | null;
}

const SCENE_SOUND: Record<SceneType, () => void> = {
  adopt: playAdoptSound,
  medicine: playMedicineSound,
  heal: playHealSound,
  bed: playBedSound,
  cube: playCubeSound,
};

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; db: ZooDb; state: ZooState; debug: boolean }
  | { kind: 'error'; message: string };

export function App() {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  useEffect(() => {
    (async () => {
      // В отладке — отдельная база и переведённые часы (storage/debugMode.ts).
      const name = startupDbName();
      const db = await openZooDb(name);
      const state = await loadState(db, clock.now());
      setLoad({ kind: 'ready', db, state, debug: name === DEBUG_DB_NAME });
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
  return <Zoo db={load.db} initial={load.state} debug={load.debug} />;
}

/**
 * Зоопарк на экране. debug — отладочный зоопарк в отдельной базе: видна отладочная панель, часы можно переводить.
 * Всё время суток — clock.now(): в отладке часы могут быть переведены вперёд.
 */
function Zoo({ db, initial, debug }: { db: ZooDb; initial: ZooState; debug: boolean }) {
  const [state, setState] = useState(initial);
  // Обработчики таймеров и событий браузера видят свежее состояние через ссылку.
  const stateRef = useRef(initial);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Время для кнопок заданий: с 04:00 «сделано» снова становится «можно». Обновляется при каждой проверке. */
  const [now, setNow] = useState(clock.now());
  /** Сдвиг часов (только в отладке). */
  const [clockOffset, setClockOffsetState] = useState(clock.getOffset());
  /** Сцены по очереди: обычно одна, но награда может прийти, пока показывается другая. */
  const [scenes, setScenes] = useState<QueuedScene[]>([]);
  const sceneKey = useRef(0);
  const sceneClosedAt = useRef(0);
  const [healMode, setHealMode] = useState(false);
  /**
   * Включённый волшебный куб (id приза): нажатие на зверька превращает его. Гаснет только от нажатия на куб
   * или от фонарика. Режим лечения его не гасит, а приостанавливает: пока он идёт, нажатие на зверька лечит.
   */
  const [cubeId, setCubeId] = useState<string | null>(null);
  /** Фонарик горит: нажатие на зверька отправляет его в домик. Вместе с режимом лечения и включённым кубом не бывает. */
  const [lanternLit, setLanternLit] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Открытое окно домика. */
  const [houseOpen, setHouseOpen] = useState<SpeciesId | null>(null);
  /** Зоопарк заменили целиком — вольер рисуется заново: иначе новые зверьки пошли бы из домиков, а старые домой. */
  const [zooKey, setZooKey] = useState(0);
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
    setNow(clock.now());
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

  function playScene(type: SceneType, animal: Animal | null, hideId: string | null, bedLook: BedLook = 'royal') {
    const item: QueuedScene = {
      key: ++sceneKey.current,
      type,
      animal: animal ? { species: animal.species, coloring: animal.coloring, blocky: animal.blocky } : null,
      bedLook,
      hideId,
    };
    setHealMode(false);
    setLanternLit(false);
    setHouseOpen(null);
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

  /** Награда (и приз) уже сохранены (commit вызван раньше), сцены только показывают их: сначала зверёк, потом приз. */
  function showReward(reward: Reward, after: ZooState, prize: Prize | null) {
    if (reward.kind === 'medicine') {
      playScene('medicine', null, null);
    } else {
      const animal = after.animals.find((a) => a.id === reward.animalId);
      if (animal) playScene('adopt', animal, animal.id);
    }
    if (prize) showPrize(prize);
  }

  /** Новый приз: сцена, потом он ждёт посреди вольера, куда его поставят. */
  function showPrize(prize: Prize) {
    if (prize.kind === 'cube') playScene('cube', null, prize.id);
    else playScene('bed', null, prize.id, prize.look);
  }

  /**
   * При запуске, при возвращении в приложение, раз в минуту и в момент окончания таймера:
   * сначала засчитать закончившийся таймер (в день его окончания), потом пропущенные дни.
   */
  function checkDays() {
    const t = clock.now();
    setNow(t);
    const { state: next, reward, prize } = catchUp(stateRef.current, t, Math.random);
    void commit(next);
    if (reward) {
      playFinishMelody();
      showReward(reward, next, prize);
    }
  }

  /** Нажатие на кнопку задания: с таймером — запустить таймер, без таймера — сразу награда. */
  function onTask(taskId: TaskId) {
    const task = findTask(taskId);
    if (!task || justClosed()) return;
    setHealMode(false);
    unlockAudio(); // звук разрешается только по нажатию — тогда мелодия в конце таймера и звуки сцен сыграют
    const t = clock.now();
    try {
      if (usesTimer(task)) {
        void commit(startTimer(stateRef.current, taskId, t));
      } else {
        const { state: next, reward, prize } = completeTask(stateRef.current, taskId, t, Math.random);
        void commit(next);
        showReward(reward, next, prize);
      }
    } catch (e) {
      // Кнопка уже должна быть неактивна; сюда попадаем только при гонке нажатий.
      if (e instanceof RuleError) console.warn(e.message);
      else throw e;
    }
  }

  /**
   * Задания одного дня (из настроек, по паролю): необязательные и забытые отметки, несколько заданий сразу, по очереди.
   * Сначала необязательные: новый зверёк за забытую отметку не должен тут же заболеть от возвращённого пропуска.
   * Сохраняется сразу, одним сохранением, а сцены ждут, пока закроют настройки: взрослый отмечает всё забытое,
   * закрывает настройки и отдаёт планшет Майе.
   */
  function onChangeDay(day: DayKey, { done, optional }: DayChanges) {
    unlockAudio();
    const t = clock.now();
    let state = stateRef.current;
    const given: { reward: Reward; after: ZooState; prize: Prize | null }[] = [];
    for (const { taskId, on } of optional) {
      try {
        state = setOptional(state, taskId, day, on, t, Math.random);
      } catch (e) {
        // Задание уже сделано; сюда попадаем только при гонке нажатий.
        if (e instanceof RuleError) console.warn(e.message);
        else throw e;
      }
    }
    for (const taskId of done) {
      try {
        const { state: next, reward, prize } = markForgotten(state, taskId, day, t, Math.random);
        state = next;
        given.push({ reward, after: next, prize });
      } catch (e) {
        // Задание уже отмечено; сюда попадаем только при гонке нажатий.
        if (e instanceof RuleError) console.warn(e.message);
        else throw e;
      }
    }
    void commit(state);
    for (const g of given) showReward(g.reward, g.after, g.prize);
  }

  /** Взрослый заказал, кто придёт следующим (из настроек, по паролю); null — заказ снят. */
  function onOrderNext(look: AnimalLook | null) {
    void commit(orderNextAnimal(stateRef.current, look));
  }

  /** Отмена последней награды за задание без таймера: зверёк уходит из вольера или лекарство из аптечки. */
  function onUndo() {
    if (justClosed()) return;
    setHealMode(false);
    try {
      void commit(undoLastReward(stateRef.current, clock.now()));
    } catch (e) {
      // Кнопки уже не должно быть; сюда попадаем только при гонке.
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

  /** Волшебный куб включили (id) или выключили (null). */
  function onCube(id: string | null) {
    if (justClosed()) return;
    unlockAudio();
    if (id) setLanternLit(false);
    setCubeId(id);
  }

  /** Куб включён: зверёк становится кубическим или снова обычным. Куб остаётся включённым. */
  function onTransform(animal: Animal) {
    if (justClosed()) return;
    try {
      void commit(toggleBlocky(stateRef.current, animal.id));
      playPuffSound();
    } catch (e) {
      // Зверька уже нет (например, отменили награду); сюда попадаем только при гонке.
      if (e instanceof RuleError) console.warn(e.message);
      else throw e;
    }
  }

  /** Нажатие на зверька. В режиме лечения больной лечится, нажатие на здорового — выход из режима. */
  function onAnimalTap(animal: Animal) {
    if (cubeId && !healMode) return onTransform(animal);
    if (lanternLit) {
      // Больной остаётся (sendHome его не трогает), головой качает Enclosure.
      if (!justClosed()) void commit(sendHome(stateRef.current, animal.id, clock.now()));
      return;
    }
    if (!healMode || justClosed()) return;
    const s = stateRef.current;
    // Зверёк из вольера мог устареть: берём его из текущего состояния.
    const current = s.animals.find((a) => a.id === animal.id);
    if (!current?.sick || s.medicines <= 0) {
      setHealMode(false);
      return;
    }
    try {
      void commit(healAnimal(s, current.id, clock.now()));
    } catch (e) {
      setHealMode(false);
      if (e instanceof RuleError) console.warn(e.message);
      else throw e;
      return;
    }
    playScene('heal', current, null);
  }

  /** Режим прогулки: зверька отвели на новое место (Enclosure зовёт сюда только в режиме). */
  function onMove(animal: Animal, x: number, y: number) {
    if (justClosed() || !walkModeOn(stateRef.current, clock.now())) return;
    try {
      void commit(moveAnimal(stateRef.current, animal.id, x, y));
    } catch (e) {
      // Зверька уже нет (например, отменили награду); сюда попадаем только при гонке.
      if (e instanceof RuleError) console.warn(e.message);
      else throw e;
    }
  }

  /**
   * Приз ставят (ждал посреди вольера) или переставляют в режиме прогулки. Enclosure не зовёт сюда
   * в режиме лечения.
   */
  function onPlacePrize(prize: Prize, x: number, y: number) {
    if (justClosed()) return;
    const s = stateRef.current;
    const current = s.prizes.find((p) => p.id === prize.id);
    // Поставленный переставляют только в режиме прогулки.
    if (!current || (current.x !== null && !walkModeOn(s, clock.now()))) return;
    void commit(placePrize(s, prize.id, x, y));
  }

  /** Нажали на домик: показать, кто внутри. */
  function onHouse(species: SpeciesId) {
    if (justClosed()) return;
    setHealMode(false);
    setLanternLit(false);
    setHouseOpen(species);
  }

  /** В окне домика выбрали раскраску: один такой зверёк выходит на поляну. */
  function onRelease(coloring: string) {
    if (!houseOpen) return;
    void commit(releaseFromHouse(stateRef.current, houseOpen, coloring, clock.now()));
    setHouseOpen(null);
  }

  /** Колокольчик: из домиков выходят случайные зверьки, лишние с поляны уходят домой. */
  function onBell() {
    if (justClosed()) return;
    unlockAudio();
    playBellSound();
    setHealMode(false);
    setLanternLit(false);
    void commit(ringBell(stateRef.current, clock.now(), Math.random));
  }

  /** Фонарик зажгли или погасили. */
  function onLantern(lit: boolean) {
    if (justClosed()) return;
    unlockAudio();
    if (lit) {
      playLanternSound();
      setHealMode(false);
      setCubeId(null);
    }
    setLanternLit(lit);
  }

  function onOpenSettings() {
    setHealMode(false);
    setNow(clock.now());
    setSettingsOpen(true);
  }

  function onExport() {
    downloadBackup(stateRef.current, clock.now(), debug);
  }

  /** Пароль верный: дождаться сохранения и перезапуститься с отладочным зоопарком. */
  async function onEnterDebug() {
    await lastSave.current.catch(() => undefined);
    await enterDebugMode();
  }

  /** Выйти из отладки: отладочный зоопарк стирается, возвращается настоящий. */
  async function onLeaveDebug() {
    const yes = await ask('Выйти из отладки? Отладочный зоопарк сотрётся, вернётся настоящий.', {
      ok: 'Выйти',
      cancel: 'Остаться',
      danger: true,
    });
    if (!yes) return;
    await lastSave.current.catch(() => undefined);
    leaveDebugMode();
  }

  /**
   * Часы переведены (отладка). Сразу проверка: таймер мог закончиться, дни — пройти.
   * setTimeout до конца режима прогулки считался по старым часам — эффект ниже заводит его заново.
   */
  function onClock(offset: number) {
    setClockOffset(offset);
    setClockOffsetState(offset);
    checkDays();
  }

  /**
   * Зоопарк заменён копией. Сцены в очереди относятся к старому зоопарку — убрать их.
   * Потом обычная проверка: таймер из копии мог закончиться, а дни после копии — пройти без заданий.
   */
  function onReplace(next: ZooState) {
    setScenes([]);
    setZooKey((k) => k + 1);
    void commit(next);
    checkDays();
  }

  /**
   * В режиме лечения нажатие мимо больного зверька и мимо аптечки — выход из режима. Фонарик
   * выключает нажатие вне вольера, волшебный куб — нет; что значит нажатие в вольере, решает Enclosure.
   */
  function onScreenPointerDown(e: PointerEvent) {
    const target = e.target as Element | null;
    if (!target?.closest('.enclosure')) setLanternLit(false);
    if (!healMode) return;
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

  // Окончание таймера, пока приложение открыто, замечает TimerScreen (onEnd).
  const timer = state.activeTimer;
  useWakeLock(timer !== null);

  // Режим прогулки кончается ровно в свой час, а не на ближайшей ежеминутной проверке.
  const walkUntil = state.walkMode?.until ?? null;
  const walking = walkModeOn(state, now);
  useEffect(() => {
    if (!walking || walkUntil === null) return;
    const id = setTimeout(() => setNow(clock.now()), Math.max(0, walkUntil - clock.now()) + 50);
    return () => clearTimeout(id);
  }, [walking, walkUntil, clockOffset]);

  const hiddenIds = new Set(scenes.flatMap((s) => (s.hideId ? [s.hideId] : [])));
  // Лекарство «долетает» до аптечки в конце сцены: до этого счётчик показывает на одно меньше.
  const shownMedicines = Math.max(0, state.medicines - scenes.filter((s) => s.type === 'medicine').length);
  const sickCount = state.animals.filter((a) => a.sick).length;
  const scene = scenes[0];
  // Пока идёт сцена награды, отменять её нельзя: кнопка появится после сцены.
  const undoable = scenes.length === 0 ? undoableCompletion(state, now) : null;
  const undoWhat =
    undoable &&
    `${undoable.reward.kind === 'animal' ? 'новый зверёк' : 'лекарство'} за «${findTask(undoable.taskId)?.title ?? undoable.taskId}»`;

  // Лечить больше некого или нечем (например, состояние заменили из консоли) — выйти из режима лечения.
  useEffect(() => {
    if (healMode && (sickCount === 0 || state.medicines === 0)) setHealMode(false);
  }, [healMode, sickCount, state.medicines]);

  // Включённого куба больше нет (отменили награду, зоопарк заменили) — выключить.
  useEffect(() => {
    if (cubeId && !state.prizes.some((p) => p.id === cubeId)) setCubeId(null);
  }, [cubeId, state.prizes]);

  return (
    <main class={healMode ? 'screen healing' : 'screen'} onPointerDown={onScreenPointerDown}>
      <Enclosure
        key={zooKey}
        animals={state.animals}
        onAnimalTap={onAnimalTap}
        healMode={healMode}
        hiddenIds={hiddenIds}
        walkMode={walking}
        onMove={onMove}
        prizes={state.prizes}
        onPlacePrize={onPlacePrize}
        cubeId={cubeId}
        onCube={onCube}
        onHouse={onHouse}
        onBell={onBell}
        lanternLit={lanternLit}
        onLantern={onLantern}
        covered={scenes.length > 0 || settingsOpen || timer !== null}
        winter={isWinter(now)}
        newYear={isNewYear(now)}
      />
      {walking && walkUntil !== null && <WalkBadge minutes={Math.ceil((walkUntil - now) / 60_000)} />}

      <TasksPanel
        state={state}
        now={now}
        onTask={onTask}
        top={<MedkitButton count={shownMedicines} sick={sickCount} active={healMode} onPress={onMedkit} />}
        bottom={<UndoButton what={undoWhat} onUndo={onUndo} />}
      />

      <SettingsGear onOpen={onOpenSettings} />

      {houseOpen && <HouseDialog species={houseOpen} animals={state.animals} onRelease={onRelease} onClose={() => setHouseOpen(null)} />}
      {settingsOpen && (
        <SettingsScreen
          state={state}
          now={now}
          debug={debug}
          onClose={() => setSettingsOpen(false)}
          onExport={onExport}
          onReplace={onReplace}
          onChangeDay={onChangeDay}
          onOrderNext={onOrderNext}
          onEnterDebug={onEnterDebug}
          onLeaveDebug={() => void onLeaveDebug()}
        />
      )}
      {timer && <TimerScreen state={state} onEnd={checkDays} onCancel={onCancelTimer} />}
      {debug && (
        <DebugPanel
          state={state}
          onClock={onClock}
          onChange={(next) => void commit(next)}
          onPrize={(next, prize) => {
            void commit(next);
            showPrize(prize);
          }}
          onReplace={onReplace}
          onLeave={() => void onLeaveDebug()}
        />
      )}
      {scene && visible && !settingsOpen && (
        <Scene key={scene.key} type={scene.type} animal={scene.animal} bedLook={scene.bedLook} onCue={SCENE_SOUND[scene.type]} onDone={onSceneDone} />
      )}

      {saveError && <p class="save-error">Не получилось сохранить: {saveError}</p>}
    </main>
  );
}
