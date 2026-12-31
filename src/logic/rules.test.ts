import { describe, expect, it } from 'vitest';
import type { BedLook } from '../config/prizes';
import { findSpecies, SPECIES, type SpeciesId } from '../config/species';
import { findTask, type TaskId } from '../config/tasks';
import { createInitialState } from '../model/state';
import type { Animal, AnimalLook, Completion, Prize, ZooState } from '../model/types';
import { migrate } from '../storage/migrate';
import { dayKey } from './days';
import { createRng } from './rng';
import {
  allowedCommonColorings,
  allowedSpecies,
  canComplete,
  completeTask,
  dayTasks,
  forgottenTasks,
  healAnimal,
  markForgotten,
  MAX_COLORING_GAP,
  MAX_SPECIES_GAP,
  moveAnimal,
  newBedLook,
  nextPrizeKind,
  orderNextAnimal,
  placePrize,
  prizeOwed,
  processMissedDays,
  rollColoring,
  RuleError,
  setOptional,
  toggleBlocky,
  undoableCompletion,
  undoLastReward,
  waitingPrize,
  walkModeOn,
} from './rules';

/** Момент по местным часам (часовой пояс тестов — Asia/Jerusalem). */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
/** День первого запуска во всех тестах — 01.12.2026. */
const FIRST = at(2026, 12, 1, 10);
const rng = (seed = 1) => createRng(seed);

function animal(i: number, patch: Partial<Animal> = {}): Animal {
  return { id: `a${i}`, species: 'hamster', coloring: 'ginger', createdAt: FIRST, sick: false, sickSince: null, x: 0.5, y: 0.5, blocky: false, releasedAt: FIRST, housedAt: null, ...patch };
}

/** Зоопарк, открытый впервые 01.12.2026: healthy здоровых и sick больных зверьков. */
function zoo(healthy: number, opts: { sick?: number; medicines?: number; completions?: Completion[] } = {}): ZooState {
  const sick = opts.sick ?? 0;
  return {
    ...createInitialState(FIRST),
    animals: [
      ...Array.from({ length: healthy }, (_, i) => animal(i)),
      ...Array.from({ length: sick }, (_, i) => animal(100 + i, { sick: true, sickSince: '2026-12-01' })),
    ],
    medicines: opts.medicines ?? 0,
    completions: opts.completions ?? [],
  };
}

function done(taskId: TaskId, day: string): Completion {
  return { id: `c-${taskId}-${day}`, taskId, day, completedAt: FIRST, reward: { kind: 'medicine' } };
}

const sickCount = (s: ZooState) => s.animals.filter((a) => a.sick).length;

/** Замораживает состояние целиком: любая попытка изменить его в функции — ошибка. */
function frozen<T>(x: T): T {
  if (typeof x === 'object' && x !== null) {
    Object.values(x).forEach(frozen);
    Object.freeze(x);
  }
  return x;
}

function errorCode(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    if (e instanceof RuleError) return e.code;
    throw e;
  }
  return undefined;
}

describe('пропуски и болезнь', () => {
  it('3 дня (ср–пт) без душа и посуды при 10 здоровых → 5 больных: в пятницу душ не нужен', () => {
    const s = processMissedDays(zoo(10), at(2026, 12, 5, 10), rng());
    expect(sickCount(s)).toBe(5);
    expect(s.lastProcessedDay).toBe('2026-12-04');
    expect(s.sicknessEvents.map((e) => `${e.day} ${e.taskId}`)).toEqual([
      '2026-12-02 shower',
      '2026-12-02 dishes',
      '2026-12-03 shower',
      '2026-12-03 dishes',
      '2026-12-04 dishes',
    ]);
    // Каждый пропуск — свой зверёк, день болезни совпадает с днём пропуска.
    const ids = s.sicknessEvents.map((e) => e.animalId);
    expect(new Set(ids).size).toBe(5);
    for (const e of s.sicknessEvents) {
      expect(s.animals.find((a) => a.id === e.animalId)).toMatchObject({ sick: true, sickSince: e.day });
    }
  });

  it('3 дня пропусков при 2 здоровых → 2 больных, остальные пропуски записаны с animalId = null', () => {
    const s = processMissedDays(zoo(2), at(2026, 12, 5, 10), rng());
    expect(sickCount(s)).toBe(2);
    expect(s.sicknessEvents).toHaveLength(5);
    expect(s.sicknessEvents.filter((e) => e.animalId === null)).toHaveLength(3);
    // Первыми заболевают те, кто был здоров в первый пропущенный день.
    expect(s.sicknessEvents.slice(0, 2).every((e) => e.animalId !== null)).toBe(true);
  });

  it('пропуски при пустом вольере только записываются', () => {
    const s = processMissedDays(zoo(0), at(2026, 12, 3, 10), rng());
    expect(s.animals).toEqual([]);
    expect(s.sicknessEvents).toEqual([
      { day: '2026-12-02', taskId: 'shower', animalId: null },
      { day: '2026-12-02', taskId: 'dishes', animalId: null },
    ]);
  });

  it('день первого запуска не штрафуется', () => {
    const start = zoo(5);
    // Весь первый день и ночь до 04:00 следующего — без изменений.
    expect(processMissedDays(start, at(2026, 12, 2, 10), rng())).toBe(start);
    expect(processMissedDays(start, at(2026, 12, 3, 3, 59), rng())).toBe(start);
    // В 04:00 03.12 закончился 02.12 — он уже штрафуется, 01.12 — нет.
    const s = processMissedDays(start, at(2026, 12, 3, 4, 0), rng());
    expect(s.sicknessEvents.map((e) => e.day)).toEqual(['2026-12-02', '2026-12-02']);
  });

  it('повторная обработка того же дня ничего не меняет', () => {
    const now = at(2026, 12, 5, 10);
    const once = processMissedDays(zoo(10), now, rng(1));
    expect(processMissedDays(once, now, rng(2))).toBe(once);
    expect(processMissedDays(once, at(2026, 12, 5, 23, 59), rng(3))).toBe(once);
    expect(processMissedDays(once, at(2026, 12, 6, 3, 59), rng(4))).toBe(once);
  });

  it('обработка по дням даёт столько же больных, сколько за один раз', () => {
    let s = zoo(10);
    for (let d = 2; d <= 5; d++) s = processMissedDays(s, at(2026, 12, d, 4, 0), rng(d));
    expect(sickCount(s)).toBe(5);
    expect(s.sicknessEvents).toHaveLength(5);
  });

  it('неделя без приложения — все 7 дней сразу; душ в пятницу и посуда в субботу не пропуски', () => {
    const s = processMissedDays(zoo(20), at(2026, 12, 9, 8), rng());
    expect(s.lastProcessedDay).toBe('2026-12-08');
    // Душ и посуда — 12 пропусков; хомяка кормить нужно с 08.12 — ещё 1.
    expect(s.sicknessEvents).toHaveLength(13);
    expect(sickCount(s)).toBe(13);
  });

  it('хомяк: до первого дня задания (08.12) не пропуск, потом — каждый день', () => {
    const s = processMissedDays(zoo(20), at(2026, 12, 11, 8), rng());
    expect(s.sicknessEvents.filter((e) => e.taskId === 'hamster').map((e) => e.day)).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);
  });

  it('пятница — выходной душа, суббота — выходной посуды', () => {
    // 04.12.2026 — пятница, 05.12 — суббота.
    const s = processMissedDays(zoo(10), at(2026, 12, 6, 10), rng());
    expect(s.sicknessEvents.map((e) => `${e.day} ${e.taskId}`)).toEqual([
      '2026-12-02 shower',
      '2026-12-02 dishes',
      '2026-12-03 shower',
      '2026-12-03 dishes',
      '2026-12-04 dishes',
      '2026-12-05 shower',
    ]);
  });

  it('в выходной задание всё равно можно сделать — награда обычная, один раз', () => {
    const friday = at(2026, 12, 4, 18);
    expect(canComplete(zoo(0), 'shower', friday)).toBe(true);
    const { state, reward } = completeTask(zoo(0), 'shower', friday, rng());
    expect(reward.kind).toBe('animal');
    expect(canComplete(state, 'shower', friday)).toBe(false);
  });

  it('каждое задание считается отдельно; домашка не ежедневная', () => {
    const s = processMissedDays(
      zoo(10, { completions: [done('shower', '2026-12-02'), done('homework', '2026-12-03')] }),
      at(2026, 12, 4, 10),
      rng(),
    );
    expect(s.sicknessEvents.map((e) => `${e.day} ${e.taskId}`)).toEqual([
      '2026-12-02 dishes',
      '2026-12-03 shower',
      '2026-12-03 dishes',
    ]);
  });

  it('больной остаётся больным, второй раз не заражается', () => {
    const s = processMissedDays(zoo(1, { sick: 1 }), at(2026, 12, 3, 10), rng());
    expect(s.animals).toEqual([animal(0, { sick: true, sickSince: '2026-12-02' }), animal(100, { sick: true, sickSince: '2026-12-01' })]);
    expect(s.sicknessEvents.map((e) => e.animalId)).toEqual(['a0', null]);
  });

  it('часы отведены назад — ничего не происходит', () => {
    const later = processMissedDays(zoo(10), at(2026, 12, 5, 10), rng());
    expect(processMissedDays(later, at(2026, 12, 2, 10), rng())).toBe(later);
  });

  it('заболевает случайный зверёк: разные сиды — разные зверьки', () => {
    const victims = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => processMissedDays(zoo(10), at(2026, 12, 3, 10), rng(seed)).sicknessEvents[0]!.animalId),
    );
    expect(victims.size).toBeGreaterThan(3);
  });

  it('входное состояние не меняется, результат проходит проверку хранилища', () => {
    const input = frozen(zoo(3));
    const s = processMissedDays(input, at(2026, 12, 5, 10), rng());
    expect(migrate(s)).toEqual(s);
  });
});

describe('выполнение задания', () => {
  const today = at(2026, 12, 1, 18);

  it('душ нельзя выполнить дважды за день, домашку — можно', () => {
    let s = completeTask(zoo(0), 'shower', today, rng()).state;
    expect(canComplete(s, 'shower', today)).toBe(false);
    expect(errorCode(() => completeTask(s, 'shower', today, rng()))).toBe('already-done');
    // Посуда — отдельное задание.
    expect(canComplete(s, 'dishes', today)).toBe(true);

    for (let i = 0; i < 3; i++) {
      expect(canComplete(s, 'homework', today)).toBe(true);
      s = completeTask(s, 'homework', today + i, rng(i)).state;
    }
    expect(s.completions.filter((c) => c.taskId === 'homework')).toHaveLength(3);
  });

  it('ночью до 04:00 душ ещё засчитан за вчера; с 04:00 — снова можно', () => {
    const s = completeTask(zoo(0), 'shower', today, rng()).state;
    expect(canComplete(s, 'shower', at(2026, 12, 2, 3, 59))).toBe(false);
    expect(canComplete(s, 'shower', at(2026, 12, 2, 4, 0))).toBe(true);
  });

  it('душ в 03:59 засчитан во вчерашний день', () => {
    const t = at(2026, 12, 3, 3, 59);
    const { state, reward } = completeTask(zoo(0), 'shower', t, rng());
    expect(state.completions).toEqual([{ id: expect.any(String), taskId: 'shower', day: '2026-12-02', completedAt: t, reward }]);
  });

  it('неизвестное задание — ошибка', () => {
    expect(canComplete(zoo(0), 'sleep' as TaskId, today)).toBe(false);
    expect(errorCode(() => completeTask(zoo(0), 'sleep' as TaskId, today, rng()))).toBe('unknown-task');
  });

  it('входное состояние не меняется, результат проходит проверку хранилища', () => {
    const input = frozen(zoo(2, { sick: 1 }));
    const { state } = completeTask(input, 'homework', at(2026, 12, 4, 10), rng());
    expect(migrate(state)).toEqual(state);
  });
});

describe('награда', () => {
  const today = at(2026, 12, 1, 18);
  const reward = (s: ZooState) => completeTask(s, 'homework', today, rng());

  it('больных нет → новый зверёк', () => {
    const { state, reward: r } = reward(zoo(0));
    expect(r.kind).toBe('animal');
    expect(state.medicines).toBe(0);
    const a = state.animals[0]!;
    expect(r).toEqual({ kind: 'animal', animalId: a.id });
    expect(a).toMatchObject({ createdAt: today, sick: false, sickSince: null });
    expect(findSpecies(a.species)).toBeDefined();
    expect(findSpecies(a.species)!.colorings.map((c) => c.id)).toContain(a.coloring);
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x).toBeLessThan(1);
    expect(a.y).toBeGreaterThanOrEqual(0);
    expect(a.y).toBeLessThan(1);
  });

  it('больных больше, чем лекарств → лекарство', () => {
    const one = reward(zoo(3, { sick: 1 }));
    expect(one.reward).toEqual({ kind: 'medicine' });
    expect(one.state.medicines).toBe(1);
    expect(one.state.animals).toHaveLength(4);

    expect(reward(zoo(0, { sick: 2, medicines: 1 })).reward).toEqual({ kind: 'medicine' });
  });

  it('4 больных и 4 лекарства → зверёк', () => {
    const { state, reward: r } = reward(zoo(0, { sick: 4, medicines: 4 }));
    expect(r.kind).toBe('animal');
    expect(state.medicines).toBe(4);
    expect(state.animals).toHaveLength(5);
  });

  it('лекарств никогда не больше, чем больных', () => {
    let s = zoo(0, { sick: 3 });
    const kinds: string[] = [];
    for (let i = 0; i < 6; i++) {
      const r = completeTask(s, 'homework', today + i, rng(i));
      s = r.state;
      kinds.push(r.reward.kind);
      expect(s.medicines).toBeLessThanOrEqual(sickCount(s));
    }
    expect(kinds).toEqual(['medicine', 'medicine', 'medicine', 'animal', 'animal', 'animal']);
  });

  it('сначала пропуски, потом награда', () => {
    // 2 здоровых, 02.12 пропущены душ и посуда → 2 больных → награда 03.12 — лекарство, а не зверёк.
    const { state, reward: r } = completeTask(zoo(2), 'shower', at(2026, 12, 3, 10), rng());
    expect(state.sicknessEvents).toHaveLength(2);
    expect(sickCount(state)).toBe(2);
    expect(r).toEqual({ kind: 'medicine' });
    expect(state.lastProcessedDay).toBe('2026-12-02');
  });

  it('новый зверёк после пропусков здоров', () => {
    const { state } = completeTask(zoo(0), 'homework', at(2026, 12, 4, 10), rng());
    expect(state.sicknessEvents).toHaveLength(4);
    expect(state.animals).toHaveLength(1);
    expect(state.animals[0]!.sick).toBe(false);
  });

  it('вид выбирается равновероятно из всех видов', () => {
    const r = rng(11);
    const n = 3000;
    const counts = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const { state } = completeTask(zoo(0), 'homework', today, r);
      const species = state.animals[0]!.species;
      counts.set(species, (counts.get(species) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual(SPECIES.map((s) => s.id).sort());
    for (const c of counts.values()) expect(Math.abs(c / n - 1 / SPECIES.length)).toBeLessThan(0.04);
  });

  it('2 вомбата и нет тигра → третьего вомбата не дают', () => {
    const animals = [animal(1, { species: 'wombat' }), animal(2, { species: 'wombat' })];
    const ids = allowedSpecies(animals).map((s) => s.id);
    expect(ids).not.toContain('wombat');
    expect(ids).toContain('tiger');
  });

  it('всех видов по одному: третьего вомбата дают, четвёртого — нет', () => {
    const one = SPECIES.map((s, i) => animal(i, { species: s.id }));
    const twoWombats = [...one, animal(50, { species: 'wombat' })];
    expect(allowedSpecies(twoWombats).map((s) => s.id)).toContain('wombat');
    const threeWombats = [...twoWombats, animal(51, { species: 'wombat' })];
    expect(allowedSpecies(threeWombats).map((s) => s.id)).not.toContain('wombat');
  });

  it('больные зверьки тоже считаются', () => {
    const animals = [animal(1, { species: 'cat', sick: true }), animal(2, { species: 'cat', sick: true })];
    expect(allowedSpecies(animals).map((s) => s.id)).not.toContain('cat');
  });

  it(`разница между видами не больше ${MAX_SPECIES_GAP}, сколько бы зверьков ни пришло`, () => {
    let s = zoo(0);
    const r = rng(5);
    for (let i = 0; i < 200; i++) {
      s = completeTask(s, 'homework', today, r).state;
      const counts = SPECIES.map((sp) => s.animals.filter((a) => a.species === sp.id).length);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(MAX_SPECIES_GAP);
    }
  });

  it('за хомяка — лекарство, когда больных больше, чем лекарств', () => {
    const { state, reward: r } = completeTask(zoo(0, { sick: 3, medicines: 2 }), 'hamster', today, rng());
    expect(r).toEqual({ kind: 'medicine' });
    expect(state.medicines).toBe(3);
    expect(state.animals).toHaveLength(3);
  });

  it('за хомяка — хомяк, когда лекарств хватает на всех больных', () => {
    const { state, reward: r } = completeTask(zoo(0, { sick: 3, medicines: 3 }), 'hamster', today, rng());
    expect(state.medicines).toBe(3);
    expect(state.animals.find((a) => r.kind === 'animal' && a.id === r.animalId)).toMatchObject({ species: 'hamster', sick: false });
  });

  it('за хомяка — хомяк, даже если хомяков уже больше всех', () => {
    // Пропущенные душ и посуда за эти дни заражают хомяков; лекарств хватает на всех, поэтому приходят новые.
    let s = zoo(0, { medicines: 100 });
    for (let d = 6; d <= 15; d++) s = completeTask(s, 'hamster', at(2026, 12, d, 18), rng(d)).state;
    expect(s.animals).toHaveLength(10);
    expect(s.animals.every((a) => a.species === 'hamster')).toBe(true);
  });

  it('хомяк — раз в день, таймер на минуту', () => {
    const t = at(2026, 12, 6, 18);
    const s = completeTask(zoo(0), 'hamster', t, rng()).state;
    expect(canComplete(s, 'hamster', t)).toBe(false);
    expect(canComplete(s, 'hamster', at(2026, 12, 7, 4, 0))).toBe(true);
    expect(findTask('hamster')?.timerSec).toBe(60);
  });

  it('id зверьков и выполнений не повторяются', () => {
    let s = zoo(0);
    for (let i = 0; i < 50; i++) s = completeTask(s, 'homework', today, rng(7)).state;
    expect(new Set(s.animals.map((a) => a.id)).size).toBe(50);
    expect(new Set(s.completions.map((c) => c.id)).size).toBe(50);
  });
});

describe('раскраска', () => {
  const hamster = findSpecies('hamster')!;
  const snake = findSpecies('snake')!;
  const snakes = (...colorings: string[]) => colorings.map((coloring, i) => animal(200 + i, { species: 'snake', coloring }));

  it('редкость по весам 6 : 6 : 2, обычная — заново из разрешённых', () => {
    // Сумма весов 14: [0, 12) — обычная, [12, 14) — серый треугольник.
    // Обычная выбирается вторым числом из двух равновероятных: < 0.5 — рыжий, иначе белый.
    expect(rollColoring(hamster, [], () => 0).id).toBe('ginger');
    expect(rollColoring(hamster, [], () => 11.9 / 14).id).toBe('white');
    expect(rollColoring(hamster, [], () => 12 / 14).id).toBe('gray-triangle');
    expect(rollColoring(hamster, [], () => 0.999999).id).toBe('gray-triangle');
  });

  it('редкая выпадает примерно в 1 случае из 7 (из пары «обычная + редкая» — 1 из 4)', () => {
    const r = rng(42);
    const n = 21_000;
    let rare = 0;
    for (let i = 0; i < n; i++) if (rollColoring(hamster, [], r).rarity === 'rare') rare++;
    expect(rare / n).toBeGreaterThan(0.13);
    expect(rare / n).toBeLessThan(0.155);
  });

  it('очень редкая выпадает вдвое реже редкой: жёлтый питон — 1 из 21, коралловая — 2 из 21', () => {
    const r = rng(7);
    const n = 21_000;
    const count = { 'python-yellow': 0, 'coral-striped': 0 } as Record<string, number>;
    for (let i = 0; i < n; i++) {
      const id = rollColoring(snake, [], r).id;
      if (id in count) count[id]!++;
    }
    expect(count['python-yellow']! / n).toBeGreaterThan(0.042);
    expect(count['python-yellow']! / n).toBeLessThan(0.053);
    expect(count['coral-striped']! / n).toBeGreaterThan(0.088);
    expect(count['coral-striped']! / n).toBeLessThan(0.103);
  });

  it('2 жёлтые змеи и нет зелёной → третью жёлтую не дают', () => {
    const ids = allowedCommonColorings(snake, snakes('yellow', 'yellow')).map((c) => c.id);
    expect(ids).not.toContain('yellow');
    expect(ids).toEqual(['green', 'python-brown']);
  });

  it('1 зелёная и 2 жёлтые змеи → третью жёлтую дают', () => {
    const ids = allowedCommonColorings(snake, snakes('green', 'yellow', 'yellow', 'python-brown')).map((c) => c.id);
    expect(ids).toContain('yellow');
  });

  it('редкие раскраски не считаются и всегда возможны', () => {
    const animals = snakes('yellow', 'yellow', 'coral-striped', 'coral-striped', 'coral-striped');
    expect(allowedCommonColorings(snake, animals).map((c) => c.id)).toEqual(['green', 'python-brown']);
    expect(rollColoring(snake, animals, () => 12 / 21).id).toBe('coral-striped');
  });

  it('считаются только зверьки этого вида: коричневые ласки не мешают коричневым вомбатам', () => {
    const wombat = findSpecies('wombat')!;
    const weasels = [1, 2, 3].map((i) => animal(i, { species: 'weasel', coloring: 'brown' }));
    expect(allowedCommonColorings(wombat, weasels).map((c) => c.id)).toEqual(['brown', 'gray']);
  });

  it('больные зверьки тоже считаются', () => {
    const animals = snakes('yellow', 'yellow').map((a) => ({ ...a, sick: true }));
    expect(allowedCommonColorings(snake, animals).map((c) => c.id)).not.toContain('yellow');
  });

  it(`разница между обычными раскрасками вида не больше ${MAX_COLORING_GAP}, сколько бы зверьков ни пришло`, () => {
    const today = at(2026, 12, 1, 18);
    let s = zoo(0);
    const r = rng(9);
    for (let i = 0; i < 300; i++) {
      s = completeTask(s, 'homework', today, r).state;
      for (const sp of SPECIES) {
        const common = sp.colorings.filter((c) => c.rarity === 'common');
        const counts = common.map((c) => s.animals.filter((a) => a.species === sp.id && a.coloring === c.id).length);
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(MAX_COLORING_GAP);
      }
    }
  });
});

describe('таймер', () => {
  /** Душ запущен 03.12 в 23:58, 5 минут: закончился 04.12 в 00:03 — это ещё день 03.12. */
  const timer = { taskId: 'shower' as const, startedAt: at(2026, 12, 3, 23, 58), durationSec: 300 };
  const end = timer.startedAt + 300_000;

  it('закончившийся, но не засчитанный таймер не даёт оштрафовать день его окончания', () => {
    const now = at(2026, 12, 6, 10);
    const s = processMissedDays({ ...zoo(10), activeTimer: timer }, now, rng());
    expect(s.lastProcessedDay).toBe('2026-12-02');

    const done = completeTask(s, 'shower', end, rng());
    expect(done.state.activeTimer).toBeNull();
    expect(done.state.completions[0]).toMatchObject({ taskId: 'shower', day: '2026-12-03', completedAt: end });

    const after = processMissedDays(done.state, now, rng());
    expect(after.lastProcessedDay).toBe('2026-12-05');
    expect(after.sicknessEvents.map((e) => `${e.day} ${e.taskId}`)).toEqual([
      '2026-12-02 shower',
      '2026-12-02 dishes',
      '2026-12-03 dishes',
      '2026-12-04 dishes',
      '2026-12-05 shower',
    ]);
  });

  it('таймер через 04:00 засчитывается в день окончания', () => {
    const start = at(2026, 12, 3, 3, 57);
    const { state } = completeTask(zoo(0), 'shower', start + 300_000, rng());
    expect(state.completions[0]!.day).toBe('2026-12-03');
    expect(dayKey(start)).toBe('2026-12-02');
  });

  it('идущий таймер не мешает обработке пропусков', () => {
    const now = at(2026, 12, 3, 10);
    const s = processMissedDays({ ...zoo(10), activeTimer: { taskId: 'dishes', startedAt: now - 60_000, durationSec: 120 } }, now, rng());
    expect(s.lastProcessedDay).toBe('2026-12-02');
    expect(s.sicknessEvents).toHaveLength(2);
  });

  it('выполнение другого задания таймер не снимает', () => {
    const s = { ...zoo(0), activeTimer: timer };
    expect(completeTask(s, 'homework', at(2026, 12, 3, 23, 59), rng()).state.activeTimer).toEqual(timer);
  });
});

describe('лечение', () => {
  const now = at(2026, 12, 2, 18);

  it('тратит лекарство и снимает болезнь', () => {
    const input = frozen(zoo(1, { sick: 2, medicines: 2 }));
    const s = healAnimal(input, 'a100', now);
    expect(s.medicines).toBe(1);
    expect(s.animals.find((a) => a.id === 'a100')).toMatchObject({ sick: false, sickSince: null });
    expect(s.animals.find((a) => a.id === 'a101')).toMatchObject({ sick: true });
    expect(s.healEvents).toEqual([{ animalId: 'a100', healedAt: now }]);
    expect(migrate(s)).toEqual(s);
  });

  it('без лекарств — ошибка', () => {
    expect(errorCode(() => healAnimal(zoo(0, { sick: 1 }), 'a100', now))).toBe('no-medicine');
  });

  it('здоровый зверёк — ошибка, лекарство не тратится', () => {
    const s = zoo(1, { sick: 1, medicines: 1 });
    expect(errorCode(() => healAnimal(s, 'a0', now))).toBe('not-sick');
    expect(s.medicines).toBe(1);
  });

  it('нет такого зверька — ошибка', () => {
    expect(errorCode(() => healAnimal(zoo(0, { sick: 1, medicines: 1 }), 'nobody', now))).toBe('no-animal');
  });
});

describe('отмена награды', () => {
  const now = at(2026, 12, 2, 18);
  const homework = (s: ZooState, t = now, seed = 1) => completeTask(s, 'homework', t, rng(seed)).state;

  it('зверёк за домашку уходит, выполнение удаляется и записывается в историю отмен', () => {
    const before = zoo(2);
    const after = frozen(homework(before));
    const c = after.completions[0]!;
    const s = undoLastReward(after, now + 5000);
    expect(s.animals).toEqual(before.animals);
    expect(s.completions).toEqual([]);
    expect(s.undoEvents).toEqual([{ completion: c, undoneAt: now + 5000, completionsLeft: 0 }]);
    expect(migrate(s)).toEqual(s);
  });

  it('лекарство за домашку уходит из аптечки', () => {
    const after = homework(zoo(1, { sick: 2, medicines: 1 }));
    expect(after.medicines).toBe(2);
    const s = undoLastReward(after, now);
    expect(s.medicines).toBe(1);
    expect(s.animals).toEqual(after.animals);
  });

  it('только одна отмена: после неё отменить можно, лишь когда придёт новая награда', () => {
    const twice = homework(homework(zoo(0)), now + 1000, 2);
    const once = undoLastReward(twice, now + 2000);
    expect(once.animals).toHaveLength(1);
    expect(undoableCompletion(once, now + 3000)).toBeNull();
    expect(errorCode(() => undoLastReward(once, now + 3000))).toBe('cannot-undo');

    const again = homework(once, now + 4000, 3);
    expect(undoableCompletion(again, now + 5000)).toBe(again.completions[1]);
    expect(undoLastReward(again, now + 5000).animals).toEqual(once.animals);
  });

  it('за задание с таймером не отменяется', () => {
    const s = completeTask(zoo(0), 'dishes', now, rng()).state;
    expect(undoableCompletion(s, now, true)).toBeNull();
  });

  it('таймеры выключены: душ, посуда и хомяк отменяются, задание снова можно сделать', () => {
    const day = at(2026, 12, 8, 18);
    for (const taskId of ['shower', 'dishes', 'hamster'] as const) {
      const before = { ...zoo(2), lastProcessedDay: '2026-12-07' };
      const after = completeTask(before, taskId, day, rng()).state;
      expect(undoableCompletion(after, day, false)).toBe(after.completions[0]);
      const s = undoLastReward(after, day + 1000);
      expect(s.animals).toEqual(before.animals);
      expect(s.completions).toEqual([]);
      expect(canComplete(s, taskId, day + 2000)).toBe(true);
    }
  });

  it('ежедневное задание отменяется только до конца дня, домашка — и потом', () => {
    const shower = completeTask(zoo(0), 'shower', now, rng()).state;
    expect(undoableCompletion(shower, at(2026, 12, 3, 3, 59), false)).not.toBeNull();
    expect(undoableCompletion(shower, at(2026, 12, 3, 4, 0), false)).toBeNull();
    expect(undoableCompletion(homework(zoo(0)), at(2026, 12, 3, 4, 0), false)).not.toBeNull();
  });

  it('забытая отметка ежедневного задания не отменяется', () => {
    const t = at(2026, 12, 3, 10);
    const s = markForgotten(zoo(3), 'shower', '2026-12-02', t, rng()).state;
    expect(undoableCompletion(s, t, false)).toBeNull();
  });

  it('отменяется только последнее выполнение: после таймера домашку уже не отменить', () => {
    const s = completeTask(homework(zoo(0)), 'shower', now + 1000, rng(2)).state;
    expect(undoableCompletion(s, now + 1000, true)).toBeNull();
  });

  it('нечего отменять — пустая история', () => {
    expect(undoableCompletion(zoo(3), now)).toBeNull();
  });

  it('потраченное лекарство не отменяется', () => {
    const after = homework(zoo(0, { sick: 1 }));
    expect(after.medicines).toBe(1);
    expect(undoableCompletion(healAnimal(after, 'a100', now + 1000), now + 1000)).toBeNull();
  });

  it('зверёк, который успел заболеть, не отменяется — даже вылеченный', () => {
    const after = homework(zoo(0));
    const id = after.animals[0]!.id;
    // Следующий день без душа и посуды: единственный здоровый зверёк — новый, он и заболеет.
    const sick = processMissedDays(after, at(2026, 12, 3, 10), rng());
    expect(sick.animals[0]).toMatchObject({ id, sick: true });
    expect(undoableCompletion(sick, at(2026, 12, 3, 10))).toBeNull();
    const healed = healAnimal({ ...sick, medicines: 1 }, id, at(2026, 12, 3, 11));
    expect(undoableCompletion(healed, at(2026, 12, 3, 11))).toBeNull();
  });
});

describe('отменённый зверёк приходит снова', () => {
  const now = at(2026, 12, 2, 18);
  const homework = (s: ZooState, t = now, seed = 1) => completeTask(s, 'homework', t, rng(seed)).state;
  const look = (species: SpeciesId, coloring: string): AnimalLook => ({ species, coloring });

  it('следующий новый зверёк — тот же вид и раскраска при любой случайности, потом снова случайный', () => {
    const first = homework(zoo(0));
    const a = first.animals[0]!;
    const undone = undoLastReward(first, now + 1000);
    expect(undone.nextAnimal).toEqual(look(a.species, a.coloring));
    expect(migrate(undone)).toEqual(undone);
    for (let seed = 2; seed < 30; seed++) {
      const s = homework(undone, now + 2000, seed);
      expect(s.animals[0]).toMatchObject({ species: a.species, coloring: a.coloring });
      expect(s.nextAnimal).toBeNull();
    }
  });

  it('снова отменили — снова придёт он же', () => {
    const first = homework(zoo(0));
    const a = first.animals[0]!;
    const again = undoLastReward(homework(undoLastReward(first, now + 1000), now + 2000, 7), now + 3000);
    expect(again.nextAnimal).toEqual(look(a.species, a.coloring));
  });

  it('если выпало лекарство, зверёк ждёт; отмена лекарства его не сбрасывает', () => {
    const first = homework(zoo(0, { sick: 1, medicines: 1 }));
    const a = first.animals.at(-1)!;
    // Лекарство потратили: больных больше, чем лекарств, — следующая награда будет лекарством.
    const undone = { ...undoLastReward(first, now + 1000), medicines: 0 };
    const med = homework(undone, now + 2000, 2);
    expect(med.medicines).toBe(1);
    expect(med.nextAnimal).toEqual(look(a.species, a.coloring));
    expect(undoLastReward(med, now + 3000).nextAnimal).toEqual(look(a.species, a.coloring));
    const s = homework({ ...med, medicines: 1 }, now + 4000, 3);
    expect(s.animals.at(-1)).toMatchObject({ species: a.species, coloring: a.coloring });
    expect(s.nextAnimal).toBeNull();
  });

  it('за «Покормить хомяка» — всегда хомяк: зверёк другого вида ждёт дальше, отменённый хомяк приходит', () => {
    const end = at(2026, 12, 8, 19);
    const base = { ...zoo(0), lastProcessedDay: '2026-12-07' };
    const cat = completeTask({ ...base, nextAnimal: look('cat', 'calico') }, 'hamster', end, rng()).state;
    expect(cat.animals[0]!.species).toBe('hamster');
    expect(cat.nextAnimal).toEqual(look('cat', 'calico'));
    const hamster = completeTask({ ...base, nextAnimal: look('hamster', 'gray-triangle') }, 'hamster', end, rng()).state;
    expect(hamster.animals[0]).toMatchObject({ species: 'hamster', coloring: 'gray-triangle' });
    expect(hamster.nextAnimal).toBeNull();
  });
});

describe('следующий зверёк на заказ', () => {
  const now = at(2026, 12, 2, 18);
  const look = (species: SpeciesId, coloring: string): AnimalLook => ({ species, coloring });

  it('приходит заказанный, даже если тигров уже больше всех и голубоглазых больше других раскрасок', () => {
    const tigers = Array.from({ length: 4 }, (_, i) => animal(i, { species: 'tiger', coloring: 'strawberry-blue-eyed' }));
    const base = { ...zoo(0), animals: tigers };
    expect(allowedSpecies(base.animals).map((s) => s.id)).not.toContain('tiger');
    const ordered = orderNextAnimal(frozen(base), look('tiger', 'strawberry-blue-eyed'));
    expect(ordered.nextAnimal).toEqual(look('tiger', 'strawberry-blue-eyed'));
    expect(migrate(ordered)).toEqual(ordered);
    for (let seed = 1; seed < 20; seed++) {
      const s = completeTask(ordered, 'homework', now, rng(seed)).state;
      expect(s.animals.at(-1)).toMatchObject({ species: 'tiger', coloring: 'strawberry-blue-eyed' });
      expect(s.nextAnimal).toBeNull();
    }
  });

  it('заменяет отменённого зверька; null снимает заказ', () => {
    const s = orderNextAnimal({ ...zoo(0), nextAnimal: look('cat', 'calico') }, look('tiger', 'ginger'));
    expect(s.nextAnimal).toEqual(look('tiger', 'ginger'));
    expect(orderNextAnimal(s, null).nextAnimal).toBeNull();
  });

  it('несуществующего зверька заказать нельзя', () => {
    expect(errorCode(() => orderNextAnimal(zoo(0), look('tiger', 'calico')))).toBe('unknown-animal');
  });
});

describe('режим прогулки', () => {
  const now = at(2026, 12, 2, 18);
  const HOUR = 3_600_000;
  const homework = (s: ZooState, t = now, seed = 1) => completeTask(s, 'homework', t, rng(seed)).state;

  it('19-й → 20-й зверёк включает режим на час, 20-й → 21-й — нет', () => {
    const s = homework(zoo(19));
    expect(s.walkMode).toEqual({ until: now + HOUR, completionId: s.completions[0]!.id, bonus: false });
    expect(walkModeOn(s, now)).toBe(true);
    expect(walkModeOn(s, now + HOUR - 1)).toBe(true);
    expect(walkModeOn(s, now + HOUR)).toBe(false);
    expect(homework(zoo(20)).walkMode).toBeNull();
    expect(homework(zoo(18)).walkMode).toBeNull();
    expect(walkModeOn(zoo(20), now)).toBe(false);
  });

  it('10-й, 30-й — тоже; больные считаются', () => {
    expect(homework(zoo(9)).walkMode).not.toBeNull();
    expect(homework(zoo(20, { sick: 9, medicines: 9 })).walkMode).not.toBeNull();
  });

  it('лекарство режим не включает, даже если зверьков кратно 10', () => {
    const s = homework(zoo(10, { sick: 10 }));
    expect(s.medicines).toBe(1);
    expect(s.walkMode).toBeNull();
  });

  it('за хомяка (таймер) — тоже: час от окончания таймера', () => {
    const end = at(2026, 12, 8, 19);
    const s = completeTask({ ...zoo(29), lastProcessedDay: '2026-12-07' }, 'hamster', end, rng()).state;
    expect(s.walkMode?.until).toBe(end + HOUR);
  });

  /** Подарок действует с 09.12.2026; пропуски до 08.12 уже обработаны, чтобы никто не заболел. */
  const gifted = (healthy: number, opts: { sick?: number } = {}): ZooState => ({
    ...zoo(healthy, opts),
    lastProcessedDay: '2026-12-08',
    walkBonus: true,
  });
  const giftDay = at(2026, 12, 9, 18);

  it('разовый подарок: зверёк с 09.12 включает режим при любом числе зверьков, второй раз — нет', () => {
    const first = homework(gifted(15), giftDay);
    expect(first.walkMode).toMatchObject({ until: giftDay + HOUR, bonus: true });
    expect(first.walkBonus).toBe(false);
    const second = homework(first, giftDay + 1000, 2);
    expect(second.walkMode).toEqual(first.walkMode);
  });

  it('до 09.12 подарок не действует: 08.12 и 09.12 в 03:59 — ещё нет, в 04:00 — да', () => {
    for (const t of [at(2026, 12, 8, 20), at(2026, 12, 9, 3, 59)]) {
      const s = homework(gifted(15), t);
      expect(s.walkMode).toBeNull();
      expect(s.walkBonus).toBe(true);
    }
    expect(homework(gifted(15), at(2026, 12, 9, 4)).walkMode).toMatchObject({ bonus: true });
  });

  it('20-й до 09.12 включает режим, но подарок не тратит', () => {
    const s = homework(gifted(19), at(2026, 12, 8, 20));
    expect(s.walkMode).toMatchObject({ bonus: false });
    expect(s.walkBonus).toBe(true);
  });

  it('подарок не тратится на лекарство', () => {
    const s = homework(gifted(15, { sick: 2 }), giftDay);
    expect(s.medicines).toBe(1);
    expect(s.walkMode).toBeNull();
    expect(s.walkBonus).toBe(true);
  });

  it('30-й зверёк во время режима начинает час заново', () => {
    const on = homework(gifted(28), giftDay);
    expect(on.walkMode?.until).toBe(giftDay + HOUR);
    const s = homework(on, giftDay + 600_000, 2);
    expect(s.animals).toHaveLength(30);
    expect(s.walkMode).toMatchObject({ until: giftDay + 600_000 + HOUR, bonus: false });
  });

  it('отмена зверька, включившего режим, выключает режим и возвращает подарок', () => {
    const plain = homework(zoo(19));
    expect(undoLastReward(plain, now + 1000)).toMatchObject({ walkMode: null, walkBonus: false });
    const gift = homework(gifted(15), giftDay);
    expect(undoLastReward(gift, giftDay + 1000)).toMatchObject({ walkMode: null, walkBonus: true });
  });

  it('отмена другой награды режим не трогает', () => {
    const on = homework(zoo(19));
    const s = undoLastReward(homework(on, now + 1000, 2), now + 2000);
    expect(s.walkMode).toEqual(on.walkMode);
  });

  it('зверёк переходит на новое место; вне 0..1 — к краю', () => {
    const before = frozen(zoo(2));
    expect(moveAnimal(before, 'a1', 0.25, 0.75).animals[1]).toMatchObject({ x: 0.25, y: 0.75 });
    expect(moveAnimal(before, 'a0', -0.3, 1.4).animals[0]).toMatchObject({ x: 0, y: 1 });
    expect(moveAnimal(before, 'a0', 0.1, 0.2).animals[1]).toBe(before.animals[1]);
    expect(errorCode(() => moveAnimal(before, 'нет', 0.5, 0.5))).toBe('no-animal');
    expect(() => moveAnimal(before, 'a0', Number.NaN, 0.5)).toThrow();
    const s = moveAnimal(before, 'a0', 0.1, 0.2);
    expect(migrate(s)).toEqual(s);
  });
});

describe('призы за каждые 25 зверьков', () => {
  const now = at(2026, 12, 2, 18);
  const homework = (s: ZooState, t = now, seed = 1) => completeTask(s, 'homework', t, rng(seed));

  it('24-й → 25-й зверёк даёт лежанку, ещё не поставленную; следующий — нет', () => {
    const r = homework(zoo(24));
    expect(r.prize).toMatchObject({ kind: 'bed', completionId: r.state.completions[0]!.id, createdAt: now, x: null, y: null });
    expect(r.state.prizes).toEqual([r.prize]);
    expect(waitingPrize(r.state)).toEqual(r.prize);
    expect(migrate(r.state)).toEqual(r.state);
    const next = homework(r.state, now + 1000, 2);
    expect(next.prize).toBeNull();
    expect(next.state.prizes).toBe(r.state.prizes);
    for (const n of [23, 0]) {
      const plain = homework(zoo(n));
      expect(plain.prize).toBeNull();
      expect(plain.state.prizes).toEqual([]);
    }
  });

  it('пропущенный приз приносит следующий зверёк, дальше — снова 50-й', () => {
    // У Майи 25 зверьков появились раньше призов: приз принёс 26-й.
    const late = homework(zoo(25));
    expect(late.prize).not.toBeNull();
    expect(late.state.prizes).toEqual([late.prize]);
    let s = late.state;
    for (let i = 0; i < 23; i++) {
      const r = homework({ ...s, completions: [] }, now + 1000 * (i + 1), i + 2);
      expect(r.prize).toBeNull();
      s = r.state;
    }
    expect(s.animals).toHaveLength(49);
    const fiftieth = homework({ ...s, completions: [] }, now + 100_000, 50);
    expect(fiftieth.prize).not.toBeNull();
    expect(fiftieth.state.prizes).toHaveLength(2);
  });

  it('отладочный приз не засчитывается', () => {
    const debugPrize = { ...homework(zoo(24)).prize!, id: 'p-debug', completionId: null };
    const r = homework({ ...zoo(24), prizes: [debugPrize] });
    expect(r.prize).not.toBeNull();
    expect(prizeOwed([debugPrize], 25)).toBe(true);
    expect(prizeOwed([{ ...debugPrize, completionId: 'c1' }], 26)).toBe(false);
  });

  it('больные считаются; лекарство приза не даёт, даже если зверьков кратно 25', () => {
    expect(homework(zoo(20, { sick: 4, medicines: 4 })).prize).not.toBeNull();
    const medicine = homework(zoo(20, { sick: 5 }));
    expect(medicine.reward.kind).toBe('medicine');
    expect(medicine.prize).toBeNull();
  });

  it('хомяк за «Покормить хомяка» тоже даёт приз — в момент окончания таймера', () => {
    const end = at(2026, 12, 8, 19);
    const r = completeTask({ ...zoo(24), lastProcessedDay: '2026-12-07' }, 'hamster', end, rng());
    expect(r.reward.kind).toBe('animal');
    expect(r.prize).toMatchObject({ kind: 'bed', createdAt: end });
  });

  it('50-й даёт и приз, и режим прогулки; призы копятся', () => {
    const first = homework(zoo(24)).state;
    const s = { ...first, animals: [...first.animals, ...Array.from({ length: 24 }, (_, i) => animal(300 + i))] };
    const r = homework(s, now + 1000, 2);
    expect(r.state.animals).toHaveLength(50);
    expect(r.prize).not.toBeNull();
    expect(r.state.prizes).toHaveLength(2);
    expect(new Set(r.state.prizes.map((p) => p.id)).size).toBe(2);
    expect(r.state.walkMode).toMatchObject({ completionId: r.prize!.completionId });
  });

  it('отмена 25-го зверька убирает его приз, где бы тот ни стоял; другие призы остаются', () => {
    const r = homework(zoo(24));
    const placed = placePrize(r.state, r.prize!.id, 0.3, 0.6);
    const undone = undoLastReward(placed, now + 1000);
    expect(undone.animals).toHaveLength(24);
    expect(undone.prizes).toEqual([]);

    const other = { ...r.prize!, id: 'p-debug', completionId: null };
    const both = { ...placed, prizes: [other, ...placed.prizes] };
    expect(undoLastReward(both, now + 1000).prizes).toEqual([other]);
  });

  it('отмена награды без приза призы не трогает', () => {
    const r = homework(zoo(24));
    const s = homework(r.state, now + 1000, 2).state;
    expect(undoLastReward(s, now + 2000).prizes).toBe(s.prizes);
  });

  it('лежанку ставят и переставляют; вне 0..1 — к краю', () => {
    const r = homework(zoo(24));
    const before = frozen(r.state);
    const id = r.prize!.id;
    const placed = placePrize(before, id, 0.25, 0.75);
    expect(placed.prizes[0]).toMatchObject({ x: 0.25, y: 0.75 });
    expect(waitingPrize(placed)).toBeNull();
    expect(placePrize(placed, id, -0.3, 1.4).prizes[0]).toMatchObject({ x: 0, y: 1 });
    expect(errorCode(() => placePrize(before, 'нет', 0.5, 0.5))).toBe('no-prize');
    expect(() => placePrize(before, id, Number.NaN, 0.5)).toThrow();
    expect(migrate(placed)).toEqual(placed);
  });

  it('несколько непоставленных ждут по одной, по порядку выдачи', () => {
    const base = zoo(0);
    const p = (id: string, x: number | null) => ({ id, kind: 'bed' as const, look: 'royal' as const, completionId: null, createdAt: FIRST, x, y: x });
    expect(waitingPrize({ ...base, prizes: [p('p1', 0.5), p('p2', null), p('p3', null)] })?.id).toBe('p2');
    expect(waitingPrize({ ...base, prizes: [p('p1', 0.5)] })).toBeNull();
  });

  it('вид лежанки — из тех, которых меньше всего: разница между видами не больше 1', () => {
    const bed = (look: BedLook, completionId: string | null = 'c1'): Prize => ({ id: `p-${look}`, kind: 'bed', look, completionId, createdAt: FIRST, x: null, y: null });
    // Ровно поровну — любой вид; за много попыток выпадают оба.
    const seen = new Set(Array.from({ length: 40 }, (_, i) => newBedLook([], rng(i + 1))));
    expect(seen).toEqual(new Set(['royal', 'strawberry']));
    // Королевская уже есть (как у Майи) — следующая клубничная, при любом rng; отладочные тоже считаются.
    for (let seed = 1; seed <= 20; seed++) {
      expect(newBedLook([bed('royal')], rng(seed))).toBe('strawberry');
      expect(newBedLook([bed('strawberry', null)], rng(seed))).toBe('royal');
      expect(newBedLook([bed('royal'), bed('strawberry'), bed('royal')], rng(seed))).toBe('strawberry');
    }
    // Призы подряд: после каждого разница между видами лежанок не больше 1.
    let s = zoo(24);
    for (let i = 0; i < 8; i++) {
      const r = homework({ ...s, completions: [], animals: [...s.animals, ...Array.from({ length: 24 }, (_, j) => animal(1000 + i * 24 + j))] }, now + 1000 * i, i + 1);
      expect(r.prize).not.toBeNull();
      s = r.state;
      const count = (look: BedLook) => s.prizes.filter((p) => p.look === look).length;
      expect(Math.abs(count('royal') - count('strawberry'))).toBeLessThanOrEqual(1);
    }
    expect(s.prizes.map((p) => p.kind)).toEqual(Array(8).fill('bed'));
    expect(migrate(s)).toEqual(s);
  });
});

describe('волшебный куб', () => {
  const now = at(2026, 12, 2, 18);
  const homework = (s: ZooState, t = now, seed = 1) => completeTask(s, 'homework', t, rng(seed));
  const bed = (id: string, completionId: string | null): Prize => ({ id, kind: 'bed', look: 'royal', completionId, createdAt: FIRST, x: 0.5, y: 0.5 });
  const twoBeds = [bed('p1', 'c1'), bed('p2', 'c2')];

  it('куб выключен: 50-й, 75-й и 100-й зверёк приносят лежанки, при любом rng', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = homework({ ...zoo(74), prizes: twoBeds }, now, seed);
      expect(r.prize).toMatchObject({ kind: 'bed', x: null, y: null, completionId: r.state.completions[0]!.id });
      expect(migrate(r.state)).toEqual(r.state);
      expect(homework({ ...zoo(49), prizes: [twoBeds[0]!] }, now, seed).prize?.kind).toBe('bed');
      expect(homework({ ...zoo(99), prizes: r.state.prizes }, now, seed).prize?.kind).toBe('bed');
    }
  });

  it('на 73-м и 74-м приза ещё нет; включённый куб приходит под своим номером, отладочные призы очередь не сдвигают', () => {
    expect(homework({ ...zoo(72), prizes: twoBeds }).prize).toBeNull();
    expect(homework({ ...zoo(73), prizes: twoBeds }).prize).toBeNull();
    const debug: Prize = { id: 'p-debug', kind: 'cube', look: null, completionId: null, createdAt: FIRST, x: null, y: null };
    expect(nextPrizeKind([debug], 3)).toBe('bed');
    expect(nextPrizeKind([bed('p0', null), twoBeds[0]!], 3)).toBe('bed');
    expect(nextPrizeKind([debug, ...twoBeds], 3)).toBe('cube');
    expect(nextPrizeKind([...twoBeds, bed('p3', 'c3')], 3)).toBe('bed');
    expect(nextPrizeKind([...twoBeds, bed('p3', 'c3')], 4)).toBe('cube');
    expect(nextPrizeKind(twoBeds, null)).toBe('bed');
  });

  it('отмена зверька, который принёс куб, убирает куб, следующий зверёк снова приносит приз; превращённые остаются', () => {
    const r = homework({ ...zoo(74), prizes: twoBeds });
    const cube: Prize = { ...r.prize!, kind: 'cube', look: null };
    const used = toggleBlocky(placePrize({ ...r.state, prizes: [...twoBeds, cube] }, cube.id, 0.3, 0.6), 'a3');
    const undone = undoLastReward(used, now + 1000);
    expect(undone.prizes).toEqual(twoBeds);
    expect(undone.animals.find((a) => a.id === 'a3')?.blocky).toBe(true);
    expect(homework(undone, now + 2000, 3).prize).not.toBeNull();
  });

  it('превращает только того, на кого нажали, и обратно; больного тоже', () => {
    const before = frozen(zoo(2, { sick: 1 }));
    const once = toggleBlocky(before, 'a1');
    expect(once.animals.map((a) => a.blocky)).toEqual([false, true, false]);
    expect(once.animals[0]).toBe(before.animals[0]);
    expect(migrate(once)).toEqual(once);
    expect(toggleBlocky(once, 'a1')).toEqual(before);
    expect(toggleBlocky(before, 'a100').animals[2]).toMatchObject({ blocky: true, sick: true, sickSince: '2026-12-01' });
    expect(errorCode(() => toggleBlocky(before, 'нет'))).toBe('no-animal');
  });

  it('вылеченный кубический остаётся кубическим; новый зверёк — обычный', () => {
    const s = toggleBlocky(zoo(1, { sick: 1, medicines: 1 }), 'a100');
    expect(healAnimal(s, 'a100', now).animals[1]).toMatchObject({ sick: false, blocky: true });
    expect(homework(zoo(3)).state.animals.at(-1)).toMatchObject({ blocky: false });
  });
});

describe('забытые отметки', () => {
  const NOW = at(2026, 12, 13, 10);
  /** 12.12 (суббота, посуда не нужна) хомяка покормили, а душ не отметили: заболел один зверёк. */
  function missedShower(healthy = 5, patch: Partial<ZooState> = {}): ZooState {
    return processMissedDays({ ...zoo(healthy), lastProcessedDay: '2026-12-11', completions: [done('hamster', '2026-12-12')], ...patch }, NOW, rng());
  }

  it('душ за вчера: зверёк выздоравливает без лекарства, пропуска нет, приходит новый зверёк', () => {
    const before = frozen(missedShower());
    expect(sickCount(before)).toBe(1);
    const r = markForgotten(before, 'shower', '2026-12-12', NOW, rng());
    expect(sickCount(r.state)).toBe(0);
    expect(r.state.sicknessEvents).toEqual([]);
    expect(r.state.healEvents).toEqual([]);
    expect(r.state.medicines).toBe(0);
    expect(r.reward.kind).toBe('animal');
    expect(r.state.animals).toHaveLength(6);
    expect(r.state.completions.at(-1)).toMatchObject({ taskId: 'shower', day: '2026-12-12', completedAt: NOW, reward: r.reward });
    expect(migrate(r.state)).toEqual(r.state);
    // Сегодняшний душ не занят, а вчерашний второй раз не отметить.
    expect(canComplete(r.state, 'shower', NOW)).toBe(true);
    expect(errorCode(() => markForgotten(r.state, 'shower', '2026-12-12', NOW, rng()))).toBe('cannot-mark');
    expect(processMissedDays(r.state, NOW, rng())).toBe(r.state);
  });

  it('через много дней: выздоравливает только заболевший из-за этого пропуска, награда всё равно зверёк', () => {
    const now = at(2026, 12, 16, 10);
    const before = processMissedDays(missedShower(20), now, rng(3));
    const victim = before.sicknessEvents.find((e) => e.day === '2026-12-12')!.animalId;
    const r = markForgotten(before, 'shower', '2026-12-12', now, rng());
    expect(sickCount(r.state)).toBe(sickCount(before) - 1);
    expect(r.state.animals.find((a) => a.id === victim)).toMatchObject({ sick: false, sickSince: null });
    expect(r.state.sicknessEvents).toHaveLength(before.sicknessEvents.length - 1);
    expect(r.reward.kind).toBe('animal');
  });

  it('зверька уже вылечили: лекарство возвращается, а новая болезнь от другого пропуска остаётся', () => {
    const sick = missedShower(1, { medicines: 1 });
    const healed = healAnimal(sick, 'a0', NOW);
    expect(markForgotten(healed, 'shower', '2026-12-12', NOW, rng()).state.medicines).toBe(1);

    const again = processMissedDays(healed, at(2026, 12, 14, 10), rng());
    expect(again.animals[0]).toMatchObject({ sick: true, sickSince: '2026-12-13' });
    const r = markForgotten(again, 'shower', '2026-12-12', at(2026, 12, 14, 10), rng());
    expect(r.state.animals[0]).toMatchObject({ sick: true, sickSince: '2026-12-13' });
    expect(r.state.medicines).toBe(1);
  });

  it('пропуск никого не заразил — просто новый зверёк', () => {
    const before = missedShower(0);
    expect(before.sicknessEvents).toEqual([{ day: '2026-12-12', taskId: 'shower', animalId: null }]);
    const r = markForgotten(before, 'shower', '2026-12-12', NOW, rng());
    expect(r.state.animals).toHaveLength(1);
    expect(r.state.sicknessEvents).toEqual([]);
    expect(r.state.medicines).toBe(0);
  });

  it('за «Покормить хомяка» приходит хомяк; 25-й зверёк приносит приз, 10-й включает прогулку', () => {
    const before = missedShower(24, { completions: [done('shower', '2026-12-12')] });
    const r = markForgotten(before, 'hamster', '2026-12-12', NOW, rng());
    expect(r.state.animals.at(-1)!.species).toBe('hamster');
    expect(r.prize?.completionId).toBe(r.state.completions.at(-1)!.id);
    expect(walkModeOn(markForgotten(missedShower(9), 'shower', '2026-12-12', NOW, rng()).state, NOW)).toBe(true);
  });

  it('несколько заданий за один день в одно и то же время: каждое приносит своего зверька', () => {
    const first = markForgotten(missedShower(), 'shower', '2026-12-12', NOW, rng());
    expect(forgottenTasks(first.state, '2026-12-12', NOW).map((t) => t.id)).toEqual(['dishes', 'homework']);
    const second = markForgotten(first.state, 'homework', '2026-12-12', NOW, rng());
    expect(second.state.animals).toHaveLength(7);
    expect(sickCount(second.state)).toBe(0);
    const ids = second.state.completions.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(forgottenTasks(second.state, '2026-12-12', NOW).map((t) => t.id)).toEqual(['dishes']);
  });

  it('идущий сегодня таймер того же задания не снимается', () => {
    const activeTimer = { taskId: 'shower' as const, startedAt: NOW - 1000, durationSec: 300 };
    const r = markForgotten({ ...missedShower(), activeTimer }, 'shower', '2026-12-12', NOW, rng());
    expect(r.state.activeTimer).toEqual(activeTimer);
  });

  it('отметить можно только прошедший день и неотмеченное задание, которое тогда уже было', () => {
    const ids = (day: string) => forgottenTasks(missedShower(), day, NOW).map((t) => t.id);
    expect(ids('2026-12-12')).toEqual(['shower', 'dishes', 'homework']);
    expect(ids('2026-12-07')).toEqual(['shower', 'dishes', 'homework']); // хомяка ещё не было
    expect(ids('2026-12-08')).toContain('hamster');
    expect(ids('2026-12-01')).toContain('shower'); // день первого запуска
    expect(ids('2026-11-30')).toEqual([]);
    expect(ids('2026-12-13')).toEqual([]);
    // До 04:00 вчерашний день ещё не кончился.
    expect(forgottenTasks(missedShower(), '2026-12-12', at(2026, 12, 13, 3, 59))).toEqual([]);
    expect(errorCode(() => markForgotten(missedShower(), 'shower', '2026-12-13', NOW, rng()))).toBe('cannot-mark');
  });
});

describe('необязательные задания', () => {
  const NOW = at(2026, 12, 13, 10);
  const misses = (s: ZooState) => s.sicknessEvents.map((e) => `${e.day} ${e.taskId}`);
  /** 12.12 (суббота, посуда не нужна) не сделали ни душ, ни хомяка: заболели двое. */
  const missedTwo = (healthy = 5, patch: Partial<ZooState> = {}) => processMissedDays({ ...zoo(healthy), lastProcessedDay: '2026-12-11', ...patch }, NOW, rng());

  it('в будущем: день прошёл — никто не заболел и никто не пришёл, остальные задания и дни считаются как обычно', () => {
    const before = frozen({ ...zoo(9), lastProcessedDay: '2026-12-12' });
    const s = setOptional(before, 'hamster', '2026-12-14', true, NOW, rng());
    expect(s.optionalTasks).toEqual([{ day: '2026-12-14', taskId: 'hamster' }]);
    expect(migrate(s)).toEqual(s);
    const after = processMissedDays(s, at(2026, 12, 16, 10), rng());
    expect(misses(after)).toEqual([
      '2026-12-13 shower', '2026-12-13 dishes', '2026-12-13 hamster',
      '2026-12-14 shower', '2026-12-14 dishes',
      '2026-12-15 shower', '2026-12-15 dishes', '2026-12-15 hamster',
    ]);
    expect(after.animals).toHaveLength(9);
    expect(after.completions).toEqual([]);
  });

  it('сегодня: сделать всё равно можно, награда обычная', () => {
    const s = setOptional({ ...zoo(2), lastProcessedDay: '2026-12-12' }, 'hamster', '2026-12-13', true, NOW, rng());
    const r = completeTask(s, 'hamster', NOW, rng());
    expect(r.state.animals).toHaveLength(3);
    expect(dayTasks(r.state, '2026-12-13', NOW).map((t) => t.task.id)).toEqual(['shower', 'dishes']);
  });

  it('в прошлом: пропуск и болезнь от него убираются, новый зверёк не приходит, другой больной остаётся', () => {
    const before = frozen(missedTwo());
    const victim = before.sicknessEvents.find((e) => e.taskId === 'hamster')!.animalId;
    const s = setOptional(before, 'hamster', '2026-12-12', true, NOW, rng());
    expect(misses(s)).toEqual(['2026-12-12 shower']);
    expect(s.animals).toHaveLength(5);
    expect(sickCount(s)).toBe(1);
    expect(s.animals.find((a) => a.id === victim)!.sick).toBe(false);
    expect(s.healEvents).toEqual([]);
    expect(processMissedDays(s, NOW, rng())).toBe(s);
    expect(setOptional(s, 'hamster', '2026-12-12', true, NOW, rng())).toBe(s);
  });

  it('в прошлом, а зверька уже вылечили: лекарство возвращается', () => {
    const before = missedTwo(5, { medicines: 1 });
    const victim = before.sicknessEvents.find((e) => e.taskId === 'hamster')!.animalId!;
    const s = setOptional(healAnimal(before, victim, NOW), 'hamster', '2026-12-12', true, NOW, rng());
    expect(s.medicines).toBe(1);
    expect(sickCount(s)).toBe(1);
  });

  it('выздоровел, а на поляне больше 20: лишний здоровый уходит домой, выздоровевший остаётся', () => {
    const before: ZooState = { ...zoo(0, { sick: 21 }), lastProcessedDay: '2026-12-12' };
    const victim = before.animals[0]!;
    const sick = { ...before, animals: [{ ...victim, sickSince: '2026-12-12' }, ...before.animals.slice(1), animal(500)], sicknessEvents: [{ day: '2026-12-12', taskId: 'hamster' as const, animalId: victim.id }] };
    const s = setOptional(sick, 'hamster', '2026-12-12', true, NOW, rng());
    expect(s.animals[0]).toMatchObject({ sick: false, releasedAt: FIRST });
    expect(s.animals.at(-1)).toMatchObject({ releasedAt: null, housedAt: NOW });
  });

  it('снова обязательное: прошедший день — опять пропуск, будущий — без последствий', () => {
    const optional = setOptional(missedTwo(), 'hamster', '2026-12-12', true, NOW, rng());
    const s = setOptional(optional, 'hamster', '2026-12-12', false, NOW, rng());
    expect(s.optionalTasks).toEqual([]);
    expect(misses(s)).toEqual(['2026-12-12 shower', '2026-12-12 hamster']);
    expect(sickCount(s)).toBe(2);
    expect(migrate(s)).toEqual(s);

    const future = setOptional(optional, 'dishes', '2026-12-14', true, NOW, rng());
    expect(setOptional(future, 'dishes', '2026-12-14', false, NOW, rng())).toEqual(optional);
  });

  it('снова обязательное: вылеченный от другого пропуска того же дня второй раз за этот день не заболевает', () => {
    const before = missedTwo(2, { medicines: 1 });
    const optional = setOptional(before, 'hamster', '2026-12-12', true, NOW, rng());
    const other = optional.sicknessEvents[0]!.animalId!;
    const healed = healAnimal(optional, other, NOW);
    for (let seed = 1; seed <= 10; seed++) {
      const s = setOptional(healed, 'hamster', '2026-12-12', false, NOW, rng(seed));
      expect(s.sicknessEvents.at(-1)!.animalId).not.toBe(other);
    }
  });

  it('день первого запуска: снова обязательное задание никого не заражает', () => {
    const first = setOptional(zoo(3), 'shower', '2026-12-01', true, NOW, rng());
    const s = setOptional(first, 'shower', '2026-12-01', false, NOW, rng());
    expect(s.sicknessEvents.some((e) => e.day === '2026-12-01')).toBe(false);
  });

  it('необязательное за прошедший день можно отметить сделанным', () => {
    const optional = setOptional(missedTwo(), 'hamster', '2026-12-12', true, NOW, rng());
    const r = markForgotten(optional, 'hamster', '2026-12-12', NOW, rng());
    expect(r.state.animals).toHaveLength(6);
    expect(sickCount(r.state)).toBe(1);
  });

  it('что можно поменять: домашка и выходной — только «сделала», сделанное — ничего, дни до запуска — ничего', () => {
    const s = missedTwo(5, { completions: [done('hamster', '2026-12-12')] });
    const list = (day: string) => dayTasks(s, day, NOW).map((t) => `${t.task.id}${t.canMark ? ' сделала' : ''}${t.canSetOptional ? ' необязательно' : ''}`);
    expect(list('2026-12-12')).toEqual(['shower сделала необязательно', 'dishes сделала', 'homework сделала']);
    expect(list('2026-12-13')).toEqual(['shower необязательно', 'dishes необязательно', 'hamster необязательно']);
    expect(list('2026-12-18')).toEqual(['dishes необязательно', 'hamster необязательно']); // пятница
    expect(list('2026-12-07')).toEqual(['shower сделала необязательно', 'dishes сделала необязательно', 'homework сделала']);
    expect(list('2026-11-30')).toEqual([]);
    for (const [task, day] of [['homework', '2026-12-14'], ['dishes', '2026-12-12'], ['hamster', '2026-12-12'], ['shower', '2026-11-30']] as const) {
      expect(errorCode(() => setOptional(s, task, day, true, NOW, rng()))).toBe('cannot-mark');
    }
  });
});

describe('поляна и домики', () => {
  const NOW = at(2026, 12, 1, 12);
  const out = (s: ZooState) => s.animals.filter((a) => a.releasedAt !== null);
  /** n зверьков гуляют (первый — дольше всех), housed сидят в домике. */
  const full = (n: number, housed = 0, patch: Partial<Animal> = {}): ZooState => ({
    ...createInitialState(FIRST),
    animals: [
      ...Array.from({ length: n }, (_, i) => animal(i, { releasedAt: FIRST + i, ...patch })),
      ...Array.from({ length: housed }, (_, i) => animal(100 + i, { releasedAt: null, housedAt: FIRST })),
    ],
  });

  it('новый зверёк — на поляне, а если там уже 20, домой уходит тот, кто гуляет дольше всех', () => {
    const r = completeTask(full(20), 'homework', NOW, rng());
    expect(r.state.animals.at(-1)).toMatchObject({ releasedAt: NOW, housedAt: null });
    expect(out(r.state)).toHaveLength(20);
    expect(r.state.animals[0]).toMatchObject({ releasedAt: null, housedAt: NOW });
    expect(out(completeTask(full(19), 'homework', NOW, rng()).state)).toHaveLength(20);
    expect(migrate(r.state)).toEqual(r.state);
  });

  it('отмена убирает нового зверька; ушедший из-за него домой сам не возвращается', () => {
    const undone = undoLastReward(completeTask(full(20), 'homework', NOW, rng()).state, NOW);
    expect(undone.animals).toHaveLength(20);
    expect(out(undone)).toHaveLength(19);
  });

  it('заболел в домике — выходит на поляну, домой уходит здоровый', () => {
    let left = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = processMissedDays(full(20, 30), at(2026, 12, 4, 10), rng(seed));
      expect(sickCount(s)).toBe(4);
      expect(s.animals.every((a) => !a.sick || a.releasedAt !== null)).toBe(true);
      expect(out(s)).toHaveLength(20);
      left += s.animals.slice(0, 20).filter((a) => a.releasedAt === null).length;
    }
    expect(left).toBeGreaterThan(0);
  });

  it('все на поляне больные — заболевший в домике выходит сверх лимита', () => {
    const s = processMissedDays(full(20, 5, { sick: true, sickSince: '2026-12-01' }), at(2026, 12, 3, 10), rng());
    expect(out(s)).toHaveLength(22);
  });

  it('лечение при 20 никого не отправляет домой; вылеченный остаётся на поляне', () => {
    const before = full(20, 5);
    before.animals[0] = { ...before.animals[0]!, sick: true, sickSince: '2026-12-01' };
    const s = healAnimal({ ...before, medicines: 1 }, 'a0', NOW);
    expect(out(s)).toHaveLength(20);
    expect(s.animals[0]).toMatchObject({ sick: false, releasedAt: FIRST });
  });

  it('лечение при превышенном лимите: лишние здоровые уходят, вылеченный остаётся, пока других здоровых нет', () => {
    const over = { ...full(22, 0, { sick: true, sickSince: '2026-12-01' }), medicines: 2 };
    const first = healAnimal(over, 'a0', NOW);
    expect(out(first)).toHaveLength(22);
    const second = healAnimal(first, 'a1', NOW + 1);
    expect(out(second)).toHaveLength(21);
    expect(second.animals[0]!.releasedAt).toBeNull();
    expect(second.animals[1]!.releasedAt).not.toBeNull();
  });
});
