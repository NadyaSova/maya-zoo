import { describe, expect, it } from 'vitest';
import { createInitialState } from '../model/state';
import { migrate } from '../storage/migrate';
import { addMedicine, addPrize, addTestAnimals, makeSick } from './debug';
import { createRng } from './rng';

const NOW = new Date(2026, 11, 1, 12, 0).getTime();

describe('addTestAnimals', () => {
  it('добавляет здоровых зверьков с разными id, состояние проходит проверку', () => {
    const before = createInitialState(NOW);
    const after = addTestAnimals(before, 30, NOW, createRng(1));
    expect(after.animals).toHaveLength(30);
    expect(new Set(after.animals.map((a) => a.id)).size).toBe(30);
    expect(after.animals.every((a) => !a.sick)).toBe(true);
    expect(() => migrate(after)).not.toThrow();
    expect(before.animals).toHaveLength(0);
    expect(after.completions).toEqual([]);
  });

  it('отказывает на дробном и отрицательном числе', () => {
    const s = createInitialState(NOW);
    expect(() => addTestAnimals(s, -1, NOW, createRng(1))).toThrow();
    expect(() => addTestAnimals(s, 1.5, NOW, createRng(1))).toThrow();
  });
});

describe('makeSick', () => {
  it('болеют только здоровые, не больше, чем есть; история не меняется', () => {
    const s = addTestAnimals(createInitialState(NOW), 2, NOW, createRng(2));
    const sick = makeSick(s, 3, NOW, createRng(3));
    expect(sick.animals.filter((a) => a.sick)).toHaveLength(2);
    expect(sick.sicknessEvents).toEqual([]);
    expect(() => migrate(sick)).not.toThrow();
    expect(s.animals.some((a) => a.sick)).toBe(false);
  });

  it('уже больные не считаются', () => {
    const s = addTestAnimals(createInitialState(NOW), 5, NOW, createRng(4));
    const once = makeSick(s, 2, NOW, createRng(5));
    const twice = makeSick(once, 2, NOW, createRng(6));
    expect(twice.animals.filter((a) => a.sick)).toHaveLength(4);
  });
});

describe('addMedicine', () => {
  it('кладёт лекарство даже без больных; история не меняется, состояние проходит проверку', () => {
    const s = createInitialState(NOW);
    const after = addMedicine(addMedicine(s, 1), 2);
    expect(after.medicines).toBe(3);
    expect(s.medicines).toBe(0);
    expect(after.completions).toEqual([]);
    expect(() => migrate(after)).not.toThrow();
    expect(() => addMedicine(s, -1)).toThrow();
  });
});

describe('addPrize', () => {
  it('лежанка без награды: не поставлена, без выполнения; история не меняется', () => {
    const before = createInitialState(NOW);
    const { state, prize } = addPrize(before, 'bed', NOW, createRng(1));
    expect(prize).toMatchObject({ kind: 'bed', completionId: null, createdAt: NOW, x: null, y: null });
    expect(state.prizes).toEqual([prize]);
    expect(state.completions).toEqual([]);
    expect(before.prizes).toEqual([]);
    const second = addPrize(state, 'bed', NOW, createRng(1));
    expect(second.state.prizes).toHaveLength(2);
    expect(second.prize.id).not.toBe(prize.id);
    const cube = addPrize(state, 'cube', NOW, createRng(1));
    expect(cube.prize).toMatchObject({ kind: 'cube', look: null, completionId: null, x: null });
    expect(migrate(cube.state)).toEqual(cube.state);
    expect(migrate(second.state)).toEqual(second.state);
  });
});
