import { describe, expect, it } from 'vitest';
import type { TaskId } from '../config/tasks';
import { createInitialState } from '../model/state';
import type { Animal, Completion, ZooState } from '../model/types';
import { createRng } from './rng';
import { RuleError } from './rules';
import { cancelTimer, catchUp, clockText, remainingMs, settleTimer, startTimer, taskStatus } from './timer';

/** Момент по местным часам (часовой пояс тестов — Asia/Jerusalem). */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
/** День первого запуска во всех тестах — 01.12.2026. */
const FIRST = at(2026, 12, 1, 10);
const rng = () => createRng(7);
const MIN = 60_000;

function animal(i: number): Animal {
  return { id: `a${i}`, species: 'hamster', coloring: 'ginger', createdAt: FIRST, sick: false, sickSince: null, x: 0.5, y: 0.5, blocky: false, releasedAt: FIRST, housedAt: null };
}

function zoo(healthy: number, completions: Completion[] = []): ZooState {
  return { ...createInitialState(FIRST), animals: Array.from({ length: healthy }, (_, i) => animal(i)), completions };
}

function done(taskId: TaskId, day: string): Completion {
  return { id: `c-${taskId}-${day}`, taskId, day, completedAt: FIRST, reward: { kind: 'medicine' } };
}

/** Замораживает состояние целиком: любая попытка изменить его в функции — ошибка. */
function frozen<T>(x: T): T {
  if (typeof x === 'object' && x !== null) {
    Object.values(x).forEach(frozen);
    Object.freeze(x);
  }
  return x;
}

describe('запуск и отмена таймера', () => {
  it('душ — 5 минут, посуда — 1 минута; награды пока нет', () => {
    const now = at(2026, 12, 1, 19);
    const s = frozen(zoo(3));
    const shower = startTimer(s, 'shower', now);
    expect(shower.activeTimer).toEqual({ taskId: 'shower', startedAt: now, durationSec: 300 });
    expect(shower.completions).toHaveLength(0);
    expect(shower.animals).toHaveLength(3);
    expect(startTimer(s, 'dishes', now).activeTimer?.durationSec).toBe(60);
  });

  it('у домашки таймера нет', () => {
    expect(() => startTimer(zoo(0), 'homework', FIRST)).toThrow();
  });

  it('второй таймер, пока идёт первый, не запускается', () => {
    const s = startTimer(zoo(0), 'shower', FIRST);
    expect(() => startTimer(s, 'dishes', FIRST + MIN)).toThrow();
  });

  it('выполненное сегодня задание не запускается', () => {
    const s = zoo(0, [done('shower', '2026-12-01')]);
    expect(() => startTimer(s, 'shower', FIRST)).toThrow(RuleError);
  });

  it('отмена снимает таймер без награды', () => {
    const s = startTimer(zoo(2), 'shower', FIRST);
    const c = cancelTimer(frozen(s));
    expect(c.activeTimer).toBeNull();
    expect(c.completions).toHaveLength(0);
    expect(c.animals).toHaveLength(2);
    expect(c.medicines).toBe(0);
  });
});

describe('оставшееся время', () => {
  it('считается от момента старта, в том числе после перезагрузки', () => {
    const s = startTimer(zoo(0), 'shower', FIRST);
    expect(remainingMs(s, FIRST)).toBe(5 * MIN);
    // «Перезагрузка» — то же сохранённое состояние, другое время.
    const reloaded = JSON.parse(JSON.stringify(s)) as ZooState;
    expect(remainingMs(reloaded, FIRST + 61_000)).toBe(5 * MIN - 61_000);
    expect(remainingMs(reloaded, FIRST + 10 * MIN)).toBe(0);
    expect(remainingMs(zoo(0), FIRST)).toBe(0);
  });

  it('часы назад не делают время больше длительности', () => {
    const s = startTimer(zoo(0), 'dishes', FIRST);
    expect(remainingMs(s, FIRST - 5 * MIN)).toBe(1 * MIN);
  });

  it('минуты:секунды, секунды вверх', () => {
    expect(clockText(5 * MIN)).toBe('5:00');
    expect(clockText(5 * MIN - 1)).toBe('5:00');
    expect(clockText(5 * MIN - 1000)).toBe('4:59');
    expect(clockText(61_000)).toBe('1:01');
    expect(clockText(1)).toBe('0:01');
    expect(clockText(0)).toBe('0:00');
    expect(clockText(-500)).toBe('0:00');
  });
});

describe('окончание таймера', () => {
  it('пока идёт — ничего не меняется', () => {
    const s = startTimer(zoo(1), 'shower', FIRST);
    const r = settleTimer(s, FIRST + 5 * MIN - 1, rng());
    expect(r.state).toBe(s);
    expect(r.reward).toBeNull();
  });

  it('засчитывается в момент окончания, а не когда заметили', () => {
    const start = at(2026, 12, 1, 19);
    const s = frozen(startTimer(zoo(0), 'shower', start));
    const r = settleTimer(s, at(2026, 12, 1, 21), rng());
    expect(r.reward).toEqual({ kind: 'animal', animalId: r.state.animals[0]!.id });
    expect(r.state.activeTimer).toBeNull();
    expect(r.state.completions).toMatchObject([{ taskId: 'shower', day: '2026-12-01', completedAt: start + 5 * MIN }]);
    expect(r.state.animals[0]!.createdAt).toBe(start + 5 * MIN);
  });

  it('после окончания кнопка показывает «сделано»', () => {
    const start = at(2026, 12, 1, 19);
    const s = startTimer(zoo(0), 'dishes', start);
    expect(taskStatus(s, 'dishes', start + MIN)).toBe('running');
    const r = settleTimer(s, start + 2 * MIN, rng());
    expect(taskStatus(r.state, 'dishes', start + 3 * MIN)).toBe('done');
  });

  it('таймер, закончившийся в 04:03, — уже следующий день', () => {
    const start = at(2026, 12, 3, 3, 58); // ещё 2 декабря
    const s = startTimer(zoo(0), 'shower', start);
    const r = settleTimer(s, at(2026, 12, 3, 4, 10), rng());
    expect(r.state.completions[0]!.day).toBe('2026-12-03');
  });

  it('если задание в день окончания уже выполнено — таймер снимается без награды', () => {
    const s: ZooState = {
      ...zoo(1, [done('shower', '2026-12-01')]),
      activeTimer: { taskId: 'shower', startedAt: FIRST, durationSec: 300 },
    };
    const r = settleTimer(s, FIRST + 10 * MIN, rng());
    expect(r.reward).toBeNull();
    expect(r.state.activeTimer).toBeNull();
    expect(r.state.completions).toHaveLength(1);
    expect(r.state.animals).toHaveLength(1);
  });
});

describe('проверка при запуске: сначала таймер, потом пропуски', () => {
  it('душ закончился вчера ночью при закрытом приложении — вчера не пропуск', () => {
    // 2 декабря посуда сделана, душ начат в 23:56, закончился в 00:01 — это всё ещё 2 декабря.
    const s: ZooState = {
      ...zoo(10, [done('dishes', '2026-12-02')]),
      activeTimer: { taskId: 'shower', startedAt: at(2026, 12, 2, 23, 56), durationSec: 300 },
    };
    // Приложение открыли 4 декабря днём: 3 декабря пропущены оба задания.
    const r = catchUp(frozen(s), at(2026, 12, 4, 10), rng());
    expect(r.reward?.kind).toBe('animal');
    expect(r.state.activeTimer).toBeNull();
    expect(r.state.completions.find((c) => c.taskId === 'shower')?.day).toBe('2026-12-02');
    expect(r.state.sicknessEvents.map((e) => `${e.day} ${e.taskId}`)).toEqual(['2026-12-03 shower', '2026-12-03 dishes']);
    expect(r.state.animals.filter((a) => a.sick)).toHaveLength(2);
    expect(r.state.lastProcessedDay).toBe('2026-12-03');
  });

  it('награда выдаётся до болезни: за вчерашний душ — зверёк, хотя сегодня есть больные', () => {
    const s: ZooState = {
      ...zoo(3),
      activeTimer: { taskId: 'shower', startedAt: at(2026, 12, 2, 20), durationSec: 300 },
    };
    const r = catchUp(s, at(2026, 12, 4, 10), rng());
    expect(r.reward?.kind).toBe('animal');
    expect(r.state.animals).toHaveLength(4);
  });

  it('повторная проверка ничего не меняет', () => {
    const s: ZooState = {
      ...zoo(5),
      activeTimer: { taskId: 'dishes', startedAt: at(2026, 12, 2, 20), durationSec: 120 },
    };
    const now = at(2026, 12, 4, 10);
    const first = catchUp(s, now, rng());
    const second = catchUp(first.state, now + MIN, rng());
    expect(second.state).toBe(first.state);
    expect(second.reward).toBeNull();
  });

  it('таймер ещё идёт — он не трогается, пропуски считаются', () => {
    const now = at(2026, 12, 3, 10);
    const s = startTimer(zoo(4), 'shower', now - MIN);
    const r = catchUp(s, now, rng());
    expect(r.reward).toBeNull();
    expect(r.state.activeTimer).toEqual(s.activeTimer);
    expect(r.state.lastProcessedDay).toBe('2026-12-02');
    expect(r.state.animals.filter((a) => a.sick)).toHaveLength(2);
  });
});

describe('состояние кнопки', () => {
  it('доступно, идёт таймер, занято другим таймером, сделано', () => {
    const now = at(2026, 12, 1, 19);
    const s = zoo(0, [done('dishes', '2026-12-01')]);
    expect(taskStatus(s, 'shower', now)).toBe('available');
    expect(taskStatus(s, 'dishes', now)).toBe('done');
    expect(taskStatus(s, 'homework', now)).toBe('available');
    const running = startTimer(s, 'shower', now);
    expect(taskStatus(running, 'shower', now)).toBe('running');
    expect(taskStatus(running, 'homework', now)).toBe('busy');
    expect(taskStatus(running, 'dishes', now)).toBe('done');
  });

  it('домашку можно делать сколько угодно; ежедневное снова доступно с 04:00', () => {
    const s = zoo(0, [done('homework', '2026-12-01'), done('shower', '2026-12-01')]);
    expect(taskStatus(s, 'homework', at(2026, 12, 1, 20))).toBe('available');
    expect(taskStatus(s, 'shower', at(2026, 12, 2, 3, 59))).toBe('done');
    expect(taskStatus(s, 'shower', at(2026, 12, 2, 4, 0))).toBe('available');
  });
});
