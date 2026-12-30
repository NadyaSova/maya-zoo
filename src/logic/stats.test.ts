import { describe, expect, it } from 'vitest';
import { SPECIES } from '../config/species';
import type { TaskId } from '../config/tasks';
import { createInitialState } from '../model/state';
import type { Animal, Completion, ZooState } from '../model/types';
import { createRng } from './rng';
import { processMissedDays, setOptional } from './rules';
import { animalsByColoring, compareMonths, counters, dayStatus, monthGrid, monthOf, rareAnimals, shiftMonth } from './stats';

/** Момент по местным часам (часовой пояс тестов — Asia/Jerusalem). */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
/** День первого запуска во всех тестах — 01.12.2026. */
const FIRST = at(2026, 12, 1, 10);

function animal(i: number, sick = false): Animal {
  return { id: `a${i}`, species: 'hamster', coloring: 'ginger', createdAt: FIRST, sick, sickSince: sick ? '2026-12-01' : null, x: 0.5, y: 0.5, blocky: false, releasedAt: FIRST, housedAt: null };
}

function done(taskId: TaskId, day: string, n = 0): Completion {
  return { id: `c-${taskId}-${day}-${n}`, taskId, day, completedAt: FIRST, reward: { kind: 'medicine' } };
}

/** Все ежедневные задания в каждый из дней. */
function allDaily(...days: string[]): Completion[] {
  return days.flatMap((d) => [done('shower', d), done('dishes', d), done('hamster', d)]);
}

function zoo(completions: Completion[] = [], animals: Animal[] = []): ZooState {
  return { ...createInitialState(FIRST), animals, completions };
}

describe('dayStatus', () => {
  it('сделано, пропущено и ни то ни другое', () => {
    // 01.12 — душ; 02.12 — ничего; 03.12 (сегодня) — домашка.
    const s0 = zoo([done('shower', '2026-12-01'), done('homework', '2026-12-03')], [animal(1), animal(2), animal(3)]);
    const s = processMissedDays(s0, at(2026, 12, 3), createRng(1));

    // День первого запуска не штрафуется: посуда там «none», а не «missed».
    expect(dayStatus(s, '2026-12-01')).toEqual({ shower: 'done', dishes: 'none', hamster: 'off', homework: 'none' });
    expect(dayStatus(s, '2026-12-02')).toEqual({ shower: 'missed', dishes: 'missed', hamster: 'off', homework: 'none' });
    // Сегодня ещё не кончилось — пропусков нет.
    expect(dayStatus(s, '2026-12-03')).toEqual({ shower: 'none', dishes: 'none', hamster: 'off', homework: 'done' });
  });

  it('домашка никогда не бывает пропущенной', () => {
    const s = processMissedDays(zoo(), at(2026, 12, 10), createRng(1));
    for (let d = 2; d <= 9; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      expect(dayStatus(s, day).homework).toBe('none');
      // 04.12 — пятница, выходной душа.
      expect(dayStatus(s, day).shower).toBe(d === 4 ? 'off' : 'missed');
    }
  });

  it('выходной задания: не сделано — «off», сделано — «done»', () => {
    const s0 = zoo([done('dishes', '2026-12-05')], [animal(1)]);
    const s = processMissedDays(s0, at(2026, 12, 7), createRng(1));
    // 04.12 — пятница: душ не нужен. 05.12 — суббота: посуда не нужна, но сделана.
    expect(dayStatus(s, '2026-12-04')).toEqual({ shower: 'off', dishes: 'missed', hamster: 'off', homework: 'none' });
    expect(dayStatus(s, '2026-12-05')).toEqual({ shower: 'missed', dishes: 'done', hamster: 'off', homework: 'none' });
    // Сегодняшний выходной виден сразу, не дожидаясь конца дня. 11.12 — пятница.
    expect(dayStatus(s, '2026-12-11').shower).toBe('off');
  });

  it('хомяк до 08.12 — «off», с 08.12 — пропуск', () => {
    const s = processMissedDays(zoo(), at(2026, 12, 10), createRng(1));
    expect(dayStatus(s, '2026-12-07').hamster).toBe('off');
    expect(dayStatus(s, '2026-12-08').hamster).toBe('missed');
    expect(dayStatus(s, '2026-12-09').hamster).toBe('missed');
  });

  it('пропуск записан, даже если заражать было некого', () => {
    const s = processMissedDays(zoo(), at(2026, 12, 3), createRng(1));
    expect(s.animals).toHaveLength(0);
    expect(dayStatus(s, '2026-12-02').shower).toBe('missed');
  });
});

describe('необязательные задания в статистике', () => {
  it('не сделано — «optional», серия не прерывается; сделано — «done»', () => {
    const now = at(2026, 12, 11);
    const s0 = zoo(allDaily('2026-12-08', '2026-12-10').concat(done('shower', '2026-12-09'), done('dishes', '2026-12-09')), [animal(1)]);
    const missed = processMissedDays(s0, now, createRng(1));
    expect(dayStatus(missed, '2026-12-09').hamster).toBe('missed');
    expect(counters(missed, now).streak).toBe(1);

    const s = setOptional(missed, 'hamster', '2026-12-09', true, now, createRng(1));
    expect(dayStatus(s, '2026-12-09')).toEqual({ shower: 'done', dishes: 'done', hamster: 'optional', homework: 'none' });
    expect(counters(s, now).streak).toBe(3);
    expect(counters(s, now).byTask.hamster).toBe(2);
    expect(dayStatus(setOptional(s, 'dishes', '2026-12-20', true, now, createRng(1)), '2026-12-20').dishes).toBe('optional');
    expect(dayStatus({ ...s, completions: [...s.completions, done('hamster', '2026-12-09')] }, '2026-12-09').hamster).toBe('done');
  });
});

describe('animalsByColoring', () => {
  it('считает по виду и раскраске, вместе с больными и кубическими', () => {
    const s = zoo([], [
      animal(1),
      animal(2, true),
      { ...animal(3), coloring: 'white', blocky: true },
      { ...animal(4), species: 'weasel', coloring: 'brown' },
      { ...animal(5), species: 'wombat', coloring: 'brown' },
      { ...animal(6), species: 'wombat', coloring: 'brown' },
    ]);
    const list = animalsByColoring(s);
    const counts = (species: string) =>
      Object.fromEntries(list.find((x) => x.species === species)!.colorings.map((c) => [c.coloring.id, c.count]));
    expect(counts('hamster')).toEqual({ ginger: 2, white: 1, 'gray-triangle': 0 });
    // Одинаковый id раскраски у разных видов — разные зверьки.
    expect(counts('weasel')).toEqual({ brown: 1, 'winter-white': 0 });
    expect(counts('wombat')).toEqual({ brown: 2, gray: 0 });
    expect(list.map((x) => x.total)).toEqual([3, 0, 1, 2, 0, 0]);
  });

  it('пустой зоопарк — все виды и раскраски каталога с нулями', () => {
    const list = animalsByColoring(zoo());
    expect(list.map((x) => x.species)).toEqual(SPECIES.map((x) => x.id));
    expect(list.map((x) => x.colorings.length)).toEqual(SPECIES.map((x) => x.colorings.length));
    expect(list.flatMap((x) => x.colorings).every((c) => c.count === 0)).toBe(true);
  });
});

describe('порядок раскрасок в animalsByColoring', () => {
  it('сначала обычные, потом редкие, потом очень редкие', () => {
    const list = animalsByColoring(zoo());
    const order = ['common', 'rare', 'very-rare'];
    for (const s of list) {
      const ranks = s.colorings.map((c) => order.indexOf(c.coloring.rarity));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
    expect(list.find((s) => s.species === 'snake')!.colorings.map((c) => c.coloring.id)).toEqual([
      'green',
      'yellow',
      'python-brown',
      'coral-striped',
      'python-yellow',
    ]);
  });
});

describe('rareAnimals', () => {
  it('считает редких и очень редких, вместе с больными и кубическими', () => {
    const s = zoo([], [
      animal(1),
      { ...animal(2, true), coloring: 'gray-triangle' },
      { ...animal(3), species: 'cat', coloring: 'calico', blocky: true },
      { ...animal(4), species: 'snake', coloring: 'python-yellow' },
      { ...animal(5), species: 'snake', coloring: 'python-brown' },
    ]);
    expect(rareAnimals(s)).toBe(3);
  });

  it('пустой зоопарк — 0', () => {
    expect(rareAnimals(zoo())).toBe(0);
  });
});

describe('counters', () => {
  it('зверьки, больные, вылечено, выполнения по заданиям', () => {
    const s: ZooState = {
      ...zoo(
        [done('shower', '2026-12-01'), done('homework', '2026-12-01', 1), done('homework', '2026-12-01', 2)],
        [animal(1), animal(2, true), animal(3, true)],
      ),
      healEvents: [
        { animalId: 'a1', healedAt: FIRST },
        { animalId: 'a1', healedAt: FIRST + 1 },
      ],
    };
    const c = counters(s, at(2026, 12, 1, 20));
    expect(c.animals).toBe(3);
    expect(c.sick).toBe(2);
    expect(c.healed).toBe(2);
    expect(c.byTask).toEqual({ shower: 1, dishes: 0, hamster: 0, homework: 2 });
  });

  it('пустой зоопарк — всё по нулям', () => {
    const c = counters(zoo(), FIRST);
    expect(c).toEqual({ animals: 0, sick: 0, healed: 0, streak: 0, bestStreak: 0, byTask: { shower: 0, dishes: 0, hamster: 0, homework: 0 } });
  });

  it('серия считает дни, когда сделаны все ежедневные задания; домашка не нужна', () => {
    const s = zoo(allDaily('2026-12-01', '2026-12-02', '2026-12-03'));
    expect(counters(s, at(2026, 12, 3, 21)).streak).toBe(3);
  });

  it('сегодня ещё не всё сделано — серия тянется со вчера, а не обнуляется', () => {
    const s = zoo([...allDaily('2026-12-01', '2026-12-02'), done('shower', '2026-12-03')]);
    expect(counters(s, at(2026, 12, 3, 9)).streak).toBe(2);
  });

  it('сегодня всё сделано — сегодня входит в серию', () => {
    const s = zoo(allDaily('2026-12-01', '2026-12-02', '2026-12-03'));
    expect(counters(s, at(2026, 12, 3, 9)).streak).toBe(3);
  });

  it('вчера не всё сделано — серия обнулилась, рекорд остался', () => {
    // 01–03 — всё; 04 — только душ; 05 — всё; 06 — сегодня, ещё ничего.
    const s = zoo([...allDaily('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'), done('shower', '2026-12-04')]);
    const c = counters(s, at(2026, 12, 6, 9));
    expect(c.streak).toBe(1);
    expect(c.bestStreak).toBe(3);
  });

  it('вчера пропуск, сегодня ещё ничего — серия 0', () => {
    const s = zoo(allDaily('2026-12-01', '2026-12-02'));
    const c = counters(s, at(2026, 12, 4, 9));
    expect(c.streak).toBe(0);
    expect(c.bestStreak).toBe(2);
  });

  it('выходной задания серию не прерывает', () => {
    // 03.12 — всё; 04.12 (пт) — только посуда; 05.12 (сб) — только душ; 06.12 — всё.
    const s = zoo([...allDaily('2026-12-03', '2026-12-06'), done('dishes', '2026-12-04'), done('shower', '2026-12-05')]);
    expect(counters(s, at(2026, 12, 6, 21)).streak).toBe(4);
  });

  it('хомяка кормить нужно с 08.12: старые дни без него — серия', () => {
    // 06.12 (вс) и 07.12 (пн) — душ и посуда, хомяка ещё не было: серия 2.
    const old = ['2026-12-06', '2026-12-07'].flatMap((d) => [done('shower', d), done('dishes', d)]);
    expect(counters(zoo(old), at(2026, 12, 7, 21)).streak).toBe(2);
    // 08.12 — душ и посуда, хомяк не накормлен: день не засчитан, серия прервалась.
    const s = zoo([...old, done('shower', '2026-12-08'), done('dishes', '2026-12-08')]);
    const c = counters(s, at(2026, 12, 9, 9));
    expect(c.streak).toBe(0);
    expect(c.bestStreak).toBe(2);
  });

  it('в пятницу душ не нужен, но посуда нужна', () => {
    const s = zoo([...allDaily('2026-12-03'), done('shower', '2026-12-04')]);
    const c = counters(s, at(2026, 12, 5, 9));
    expect(c.streak).toBe(0);
    expect(c.bestStreak).toBe(1);
  });

  it('утро до 04:00 — ещё вчерашний день', () => {
    const s = zoo(allDaily('2026-12-01', '2026-12-02'));
    // 03.12 в 03:30 — это ещё 02.12, и он сделан.
    expect(counters(s, at(2026, 12, 3, 3, 30)).streak).toBe(2);
  });
});

describe('календарь', () => {
  it('декабрь 2026: неделя с воскресенья, 1-е — вторник', () => {
    const g = monthGrid({ year: 2026, month: 12 });
    expect(g).toHaveLength(5);
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(g[4]).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
  });

  it('февраль 2026 начинается в воскресенье и занимает ровно 4 недели', () => {
    const g = monthGrid({ year: 2026, month: 2 });
    expect(g).toHaveLength(4);
    expect(g[0]![0]).toBe('2026-02-01');
    expect(g[3]![6]).toBe('2026-02-28');
  });

  it('високосный февраль 2028 — 29 дней', () => {
    expect(monthGrid({ year: 2028, month: 2 }).flat().filter(Boolean)).toHaveLength(29);
  });

  it('листание через границу года', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth({ year: 2026, month: 3 }, -15)).toEqual({ year: 2024, month: 12 });
    expect(monthOf('2026-12-05')).toEqual({ year: 2026, month: 12 });
    expect(compareMonths({ year: 2026, month: 12 }, { year: 2027, month: 1 })).toBeLessThan(0);
    expect(compareMonths({ year: 2027, month: 1 }, { year: 2027, month: 1 })).toBe(0);
  });
});
