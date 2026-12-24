import { describe, expect, it } from 'vitest';
import type { SpeciesId } from '../config/species';
import { createInitialState } from '../model/state';
import type { Animal, ZooState } from '../model/types';
import { migrate } from '../storage/migrate';
import { BELL_COUNT, houseContents, houseSpecies, MEADOW_LIMIT, onMeadow, releaseFromHouse, ringBell, sendHome, trimMeadow } from './meadow';
import { createRng } from './rng';

const FIRST = new Date(2026, 11, 1, 10).getTime();
const NOW = FIRST + 3_600_000;

function animal(id: string, patch: Partial<Animal> = {}): Animal {
  return { id, species: 'hamster', coloring: 'ginger', createdAt: FIRST, sick: false, sickSince: null, x: 0.5, y: 0.5, blocky: false, releasedAt: FIRST, housedAt: null, ...patch };
}

/** healthy и sick гуляют (o0 — дольше всех), housed — в домиках (h0 сидит дольше всех). */
function zoo(healthy: number, sick: number, housed: number): ZooState {
  const list = (n: number, make: (i: number) => Animal) => Array.from({ length: n }, (_, i) => make(i));
  return {
    ...createInitialState(FIRST),
    animals: [
      ...list(healthy, (i) => animal(`o${i}`, { releasedAt: FIRST + i })),
      ...list(sick, (i) => animal(`s${i}`, { releasedAt: FIRST - 1000 + i, sick: true, sickSince: '2026-12-01' })),
      ...list(housed, (i) => animal(`h${i}`, { releasedAt: null, housedAt: FIRST + i })),
    ],
  };
}

const outside = (s: ZooState) => s.animals.filter(onMeadow).map((a) => a.id);
const cameOut = (s: ZooState) => outside(s).filter((id) => id.startsWith('h'));
const wentHome = (s: ZooState) => s.animals.filter((a) => !onMeadow(a) && !a.id.startsWith('h')).map((a) => a.id);

describe('trimMeadow', () => {
  it('лишние уходят домой: сначала те, кто гуляет дольше всех; больные и keep остаются', () => {
    const { animals } = zoo(20, 3, 0);
    const home = trimMeadow(animals, NOW, new Set(['o1'])).filter((a) => !onMeadow(a));
    expect(home.map((a) => a.id)).toEqual(['o0', 'o2', 'o3']);
    expect(home[0]).toMatchObject({ releasedAt: null, housedAt: NOW });
  });

  it('лимит не превышен — тот же список', () => {
    const { animals } = zoo(MEADOW_LIMIT, 0, 5);
    expect(trimMeadow(animals, NOW)).toBe(animals);
  });
});

describe('releaseFromHouse', () => {
  it('выходит тот, кто сидел дольше всех; домой — кто гуляет дольше всех', () => {
    const s = releaseFromHouse(zoo(20, 0, 5), 'hamster', 'ginger', NOW);
    expect(cameOut(s)).toEqual(['h0']);
    expect(wentHome(s)).toEqual(['o0']);
    expect(s.animals.find((a) => a.id === 'h0')).toMatchObject({ releasedAt: NOW, housedAt: null });
    expect(migrate(s)).toEqual(s);
  });

  it('на поляне есть место — никто не уходит; все больные — выходит сверх лимита', () => {
    expect(wentHome(releaseFromHouse(zoo(19, 0, 5), 'hamster', 'ginger', NOW))).toEqual([]);
    expect(outside(releaseFromHouse(zoo(0, 20, 5), 'hamster', 'ginger', NOW))).toHaveLength(21);
  });

  it('такого в домике нет — ничего не меняется', () => {
    const s = zoo(20, 0, 5);
    expect(releaseFromHouse(s, 'hamster', 'white', NOW)).toBe(s);
    expect(releaseFromHouse(s, 'cat', 'black', NOW)).toBe(s);
  });
});

describe('ringBell', () => {
  it('10 случайных выходят, 10 гуляющих дольше всех уходят', () => {
    const s = ringBell(zoo(20, 0, 30), NOW, createRng(1));
    expect(cameOut(s)).toHaveLength(BELL_COUNT);
    expect(wentHome(s)).toEqual(Array.from({ length: 10 }, (_, i) => `o${i}`));
    expect(cameOut(ringBell(zoo(20, 0, 30), NOW, createRng(2)))).not.toEqual(cameOut(s));
    expect(migrate(s)).toEqual(s);
  });

  it('в домиках меньше 10 — выходят все, уходит столько же', () => {
    const s = ringBell(zoo(20, 0, 4), NOW, createRng(1));
    expect(cameOut(s)).toHaveLength(4);
    expect(wentHome(s)).toHaveLength(4);
  });

  it('на поляне были свободные места — сначала занимаются они', () => {
    const s = ringBell(zoo(15, 0, 30), NOW, createRng(1));
    expect(cameOut(s)).toHaveLength(10);
    expect(wentHome(s)).toHaveLength(5);
  });

  it('здоровых на поляне мало: выходят всё равно 10, уходят все здоровые, лимит превышен', () => {
    const s = ringBell(zoo(3, 17, 30), NOW, createRng(1));
    expect(cameOut(s)).toHaveLength(10);
    expect(wentHome(s)).toEqual(['o0', 'o1', 'o2']);
    expect(outside(s)).toHaveLength(27);
    // Следующее нажатие: снова 10 вышли, и ушли все лишние, каких можно.
    const again = ringBell(s, NOW + 1, createRng(2));
    expect(outside(again)).toHaveLength(27);
    expect(again.animals.filter((a) => a.releasedAt === NOW + 1)).toHaveLength(10);
  });

  it('домики пустые — ничего не меняется', () => {
    const s = zoo(12, 0, 0);
    expect(ringBell(s, NOW, createRng(1))).toBe(s);
  });

  it('много нажатий подряд: на поляне всегда 20, никто не пропадает', () => {
    let s = zoo(20, 0, 30);
    for (let i = 0; i < 20; i++) {
      s = ringBell(s, NOW + i, createRng(i));
      expect(outside(s)).toHaveLength(20);
      expect(s.animals).toHaveLength(50);
    }
  });
});

describe('sendHome', () => {
  it('здоровый уходит в домик, остальных это не трогает', () => {
    const before = zoo(5, 1, 3);
    const s = sendHome(before, 'o2', NOW);
    expect(wentHome(s)).toEqual(['o2']);
    expect(cameOut(s)).toEqual([]);
    expect(s.animals.find((a) => a.id === 'o2')).toMatchObject({ releasedAt: null, housedAt: NOW });
    expect(migrate(s)).toEqual(s);
  });

  it('больной, уже сидящий в домике и неизвестный — ничего не меняется', () => {
    const s = zoo(5, 1, 3);
    for (const id of ['s0', 'h0', 'nobody']) expect(sendHome(s, id, NOW)).toBe(s);
  });

  it('отправленного может снова выпустить колокольчик', () => {
    const s = sendHome(zoo(5, 0, 0), 'o2', NOW);
    expect(outside(ringBell(s, NOW + 1, createRng(1)))).toContain('o2');
  });
});

describe('домики', () => {
  const of = (id: string, species: SpeciesId, coloring: string, home = true) =>
    animal(id, { species, coloring, ...(home ? { releasedAt: null, housedAt: FIRST } : {}) });

  it('домик у каждого вида, который есть, по порядку появления', () => {
    expect(houseSpecies([])).toEqual([]);
    expect(houseSpecies([of('1', 'tiger', 'ginger', false), of('2', 'cat', 'black'), of('3', 'tiger', 'ginger')])).toEqual(['tiger', 'cat']);
  });

  it('в окне — только раскраски, которые сейчас в домике, с числом', () => {
    const animals = [of('1', 'cat', 'calico'), of('2', 'cat', 'black'), of('3', 'cat', 'calico'), of('4', 'cat', 'siamese', false), of('5', 'tiger', 'ginger')];
    expect(houseContents(animals, 'cat').map((c) => [c.coloring.id, c.count])).toEqual([
      ['black', 1],
      ['calico', 2],
    ]);
    expect(houseContents(animals, 'snake')).toEqual([]);
  });
});
