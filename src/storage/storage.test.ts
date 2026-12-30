import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createInitialState, STATE_VERSION } from '../model/state';
import { createRng } from '../logic/rng';
import { MEADOW_LIMIT, onMeadow } from '../logic/meadow';
import type { ZooState } from '../model/types';
import { BackupError, backupFileName, exportState, importState, validateImport } from './backup';
import { openZooDb } from './db';
import { migrate, StateError } from './migrate';
import { loadState, saveState, STATE_KEY } from './repo';

const NOW = new Date(2026, 11, 1, 12, 0).getTime();
const DAY_MS = 86_400_000;
let dbCounter = 0;
/** Каждый тест — в своей базе. */
const freshDb = () => openZooDb(`test-${dbCounter++}`);

/** Зоопарк с данными во всех полях. */
function filledState(): ZooState {
  return {
    ...createInitialState(NOW),
    lastProcessedDay: '2026-12-03',
    animals: [
      { id: 'a1', species: 'hamster', coloring: 'ginger', createdAt: NOW, sick: false, sickSince: null, x: 0.2, y: 0.5, blocky: false, releasedAt: null, housedAt: NOW + 5 },
      { id: 'a2', species: 'hamster', coloring: 'gray-triangle', createdAt: NOW + 1, sick: true, sickSince: '2026-12-02', x: 1, y: 0, blocky: true, releasedAt: NOW + 1, housedAt: null },
    ],
    medicines: 1,
    completions: [
      { id: 'c1', taskId: 'homework', day: '2026-12-01', completedAt: NOW, reward: { kind: 'animal', animalId: 'a1' } },
      { id: 'c2', taskId: 'shower', day: '2026-12-03', completedAt: NOW + 2 * DAY_MS, reward: { kind: 'medicine' } },
    ],
    sicknessEvents: [
      { day: '2026-12-02', taskId: 'dishes', animalId: 'a2' },
      { day: '2026-12-02', taskId: 'shower', animalId: null },
    ],
    healEvents: [{ animalId: 'a1', healedAt: NOW + DAY_MS }],
    undoEvents: [
      {
        completion: { id: 'c0', taskId: 'homework', day: '2026-12-01', completedAt: NOW - 1, reward: { kind: 'animal', animalId: 'a0' } },
        undoneAt: NOW,
        completionsLeft: 0,
      },
    ],
    activeTimer: { taskId: 'dishes', startedAt: NOW + 3 * DAY_MS, durationSec: 120 },
    walkMode: { until: NOW + 3600_000, completionId: 'c1', bonus: true },
    walkBonus: false,
    nextAnimal: { species: 'cat', coloring: 'calico' },
    prizes: [
      { id: 'p1', kind: 'bed', look: 'royal', completionId: 'c1', createdAt: NOW, x: 0.3, y: 0.7 },
      { id: 'p2', kind: 'bed', look: 'strawberry', completionId: null, createdAt: NOW + 1, x: null, y: null },
      { id: 'p3', kind: 'cube', look: null, completionId: 'c2', createdAt: NOW + 2, x: 0.5, y: 0.1 },
    ],
    optionalTasks: [{ day: '2026-12-05', taskId: 'hamster' }],
  };
}

/** То же состояние до волшебного куба (форматы 1–6): куба нет, все зверьки обычные, и все на поляне: домиков нет. plain — оно же в нынешнем формате. */
function beforeCube() {
  const filled = filledState();
  const prizes = filled.prizes.filter((p) => p.kind === 'bed');
  const plain: ZooState = { ...filled, prizes, optionalTasks: [], animals: filled.animals.map((a) => ({ ...a, blocky: false, releasedAt: NOW, housedAt: null })) };
  return { plain, old: { ...plain, animals: filled.animals.map(({ blocky: _, releasedAt: _r, housedAt: _h, ...a }) => a) } };
}

describe('начальное состояние', () => {
  it('пустой вольер, день первого запуска уже обработан', () => {
    expect(createInitialState(NOW)).toEqual({
      version: STATE_VERSION,
      firstDay: '2026-12-01',
      lastProcessedDay: '2026-12-01',
      animals: [],
      medicines: 0,
      completions: [],
      sicknessEvents: [],
      healEvents: [],
      undoEvents: [],
      activeTimer: null,
      walkMode: null,
      walkBonus: false,
      nextAnimal: null,
      prizes: [],
      optionalTasks: [],
    });
  });

  it('ночью до 04:00 первый день — вчерашний', () => {
    expect(createInitialState(new Date(2026, 11, 1, 3, 59).getTime()).firstDay).toBe('2026-11-30');
  });
});

describe('сохранение и загрузка', () => {
  it('первый запуск создаёт и сохраняет пустой зоопарк; позже он не пересоздаётся', async () => {
    const db = await freshDb();
    const state = await loadState(db, NOW);
    expect(state).toEqual(createInitialState(NOW));
    expect(await db.get('kv', STATE_KEY)).toEqual(state);
    expect((await loadState(db, NOW + 5 * DAY_MS)).firstDay).toBe('2026-12-01');
  });

  it('сохранённое состояние переживает переоткрытие базы', async () => {
    const name = `test-reopen-${dbCounter++}`;
    const db = await openZooDb(name);
    await saveState(db, filledState());
    db.close();
    const again = await openZooDb(name);
    expect(await loadState(again, NOW)).toEqual(filledState());
  });

  it('испорченная запись не ломает запуск: зоопарк заново, старая запись сохранена рядом', async () => {
    const db = await freshDb();
    await db.put('kv', { version: 1, animals: 'мусор' }, STATE_KEY);
    const state = await loadState(db, NOW);
    expect(state).toEqual(createInitialState(NOW));
    expect(await db.get('kv', `${STATE_KEY}-broken-${NOW}`)).toEqual({ version: 1, animals: 'мусор' });
  });

  it('запись из более новой версии приложения не затирается', async () => {
    const db = await freshDb();
    const newer = { ...filledState(), version: STATE_VERSION + 1 };
    await db.put('kv', newer, STATE_KEY);
    await expect(loadState(db, NOW)).rejects.toThrow(StateError);
    expect(await db.get('kv', STATE_KEY)).toEqual(newer);
  });
});

describe('проверка состояния', () => {
  const broken = (patch: Record<string, unknown>) => () => migrate({ ...filledState(), ...patch });
  const withAnimal = (patch: Record<string, unknown>) => broken({ animals: [{ ...filledState().animals[0], ...patch }] });

  it('правильное состояние проходит без изменений', () => {
    expect(migrate(filledState())).toEqual(filledState());
  });

  it('лишние поля отбрасываются', () => {
    expect(migrate({ ...filledState(), лишнее: 1 })).toEqual(filledState());
  });

  it('испорченное состояние отклоняется', () => {
    expect(() => migrate(null)).toThrow(StateError);
    expect(() => migrate([])).toThrow(StateError);
    expect(broken({ version: undefined })).toThrow(StateError);
    expect(broken({ version: 0 })).toThrow(StateError);
    expect(broken({ firstDay: '1.12.2026' })).toThrow(StateError);
    expect(broken({ lastProcessedDay: '2026-11-30' })).toThrow(StateError);
    expect(broken({ medicines: -1 })).toThrow(StateError);
    expect(broken({ medicines: 1.5 })).toThrow(StateError);
    expect(broken({ animals: {} })).toThrow(StateError);
    expect(broken({ completions: undefined })).toThrow(StateError);
    expect(broken({ activeTimer: { taskId: 'shower', startedAt: NOW, durationSec: 0 } })).toThrow(StateError);
    expect(broken({ activeTimer: undefined })).toThrow(StateError);
  });

  it('зверёк неизвестного вида или с неизвестной раскраской отклоняется', () => {
    expect(withAnimal({ species: 'dragon' })).toThrow(StateError);
    expect(withAnimal({ coloring: 'purple' })).toThrow(StateError);
  });

  it('зверёк с неверными полями отклоняется', () => {
    expect(withAnimal({ id: '' })).toThrow(StateError);
    expect(withAnimal({ x: 1.5 })).toThrow(StateError);
    expect(withAnimal({ y: Number.NaN })).toThrow(StateError);
    expect(withAnimal({ blocky: undefined })).toThrow(StateError);
    // Больной без дня болезни и здоровый с днём болезни — противоречие.
    expect(withAnimal({ sick: true, sickSince: null })).toThrow(StateError);
    expect(withAnimal({ sick: false, sickSince: '2026-12-01' })).toThrow(StateError);
    const a = filledState().animals[0]!;
    expect(broken({ animals: [a, a] })).toThrow(StateError);
  });

  it('неизвестное задание и непонятная награда отклоняются', () => {
    const c = filledState().completions[0]!;
    expect(broken({ completions: [{ ...c, taskId: 'sleep' }] })).toThrow(StateError);
    expect(broken({ completions: [{ ...c, reward: { kind: 'gold' } }] })).toThrow(StateError);
    expect(broken({ completions: [{ ...c, reward: { kind: 'animal' } }] })).toThrow(StateError);
    expect(broken({ sicknessEvents: [{ day: '2026-12-02', taskId: 'sleep', animalId: null }] })).toThrow(StateError);
    const u = filledState().undoEvents[0]!;
    expect(broken({ undoEvents: undefined })).toThrow(StateError);
    expect(broken({ undoEvents: [{ ...u, completion: { ...u.completion, taskId: 'sleep' } }] })).toThrow(StateError);
    expect(broken({ undoEvents: [{ ...u, completionsLeft: -1 }] })).toThrow(StateError);
    expect(broken({ undoEvents: [{ ...u, undoneAt: 'вчера' }] })).toThrow(StateError);
  });

  it('режим прогулки с неверными полями отклоняется', () => {
    const w = filledState().walkMode!;
    expect(broken({ walkBonus: undefined })).toThrow(StateError);
    expect(broken({ walkMode: undefined })).toThrow(StateError);
    expect(broken({ walkMode: { ...w, until: 'потом' } })).toThrow(StateError);
    expect(broken({ walkMode: { ...w, completionId: '' } })).toThrow(StateError);
    expect(broken({ walkMode: { ...w, bonus: 1 } })).toThrow(StateError);
    expect(migrate({ ...filledState(), walkMode: { ...w, completionId: null } }).walkMode?.completionId).toBeNull();
  });

  it('отменённый зверёк с неверными полями отклоняется', () => {
    expect(broken({ nextAnimal: undefined })).toThrow(StateError);
    expect(broken({ nextAnimal: { species: 'dragon', coloring: 'calico' } })).toThrow(StateError);
    expect(broken({ nextAnimal: { species: 'cat', coloring: 'purple' } })).toThrow(StateError);
    expect(migrate({ ...filledState(), nextAnimal: null }).nextAnimal).toBeNull();
  });

  it('формат 1 (до отмены наград) переводится в 4: история отмен пустая, режима прогулки нет, подарок есть', () => {
    const { undoEvents: _, walkMode: _w, walkBonus: _b, nextAnimal: _n, prizes: _p, ...v1 } = { ...beforeCube().old, version: 1 };
    expect(migrate(v1, NOW)).toEqual({ ...beforeCube().plain, undoEvents: [], walkMode: null, walkBonus: true, nextAnimal: null, prizes: [] });
  });

  it('формат 2 (до режима прогулки) переводится в 4: режима нет, следующий зверёк его включит', () => {
    const { walkMode: _w, walkBonus: _b, nextAnimal: _n, prizes: _p, ...v2 } = { ...beforeCube().old, version: 2 };
    expect(migrate(v2, NOW)).toEqual({ ...beforeCube().plain, walkMode: null, walkBonus: true, nextAnimal: null, prizes: [] });
  });

  it('формат 3 (до возврата отменённого зверька) переводится в 4: следующий зверёк случайный', () => {
    const { nextAnimal: _n, prizes: _p, ...v3 } = { ...beforeCube().old, version: 3 };
    expect(migrate(v3, NOW)).toEqual({ ...beforeCube().plain, nextAnimal: null, prizes: [] });
  });

  it('формат 4 (до призов) переводится в 5: призов нет', () => {
    const { prizes: _p, ...v4 } = { ...beforeCube().old, version: 4 };
    expect(migrate(v4, NOW)).toEqual({ ...beforeCube().plain, prizes: [] });
  });

  it('формат 5 (до клубничной лежанки) переводится в 6: все лежанки королевские', () => {
    const { plain, old } = beforeCube();
    const v5 = { ...old, version: 5, prizes: old.prizes.map(({ look: _l, ...p }) => p) };
    expect(migrate(v5, NOW)).toEqual({ ...plain, prizes: plain.prizes.map((p) => ({ ...p, look: 'royal' })) });
  });

  it('формат 6 (до волшебного куба) переводится в 7: все зверьки обычные, лежанки те же', () => {
    const { plain, old } = beforeCube();
    expect(migrate({ ...old, version: 6 }, NOW)).toEqual(plain);
  });

  /** Зоопарк формата 7: healthy здоровых и sick больных, без полей домиков. */
  function version7(healthy: number, sick: number) {
    const animals = Array.from({ length: healthy + sick }, (_, i) => ({
      ...{ id: `z${i}`, species: 'cat', coloring: 'black', createdAt: NOW, x: 0.5, y: 0.5, blocky: false },
      ...(i < healthy ? { sick: false, sickSince: null } : { sick: true, sickSince: '2026-12-01' }),
    }));
    return { ...createInitialState(NOW), version: 7, animals };
  }

  it('формат 7 (до домиков) переводится в 8: больные на поляне, до 20 — случайные здоровые, остальные в домиках', () => {
    const s = migrate(version7(44, 6), NOW, createRng(1));
    expect(s.animals).toHaveLength(50);
    expect(s.animals.filter(onMeadow)).toHaveLength(MEADOW_LIMIT);
    expect(s.animals.filter((a) => a.sick).every(onMeadow)).toBe(true);
    expect(migrate(s)).toEqual(s);
    const ids = (seed: number) => migrate(version7(44, 6), NOW, createRng(seed)).animals.filter(onMeadow).map((a) => a.id);
    expect(ids(1)).toEqual(ids(1));
    expect(ids(1)).not.toEqual(ids(2));
  });

  it('формат 7, больных больше 20: все больные на поляне, здоровые в домиках; мало зверьков — все на поляне', () => {
    const s = migrate(version7(5, 23), NOW, createRng(1));
    expect(s.animals.filter(onMeadow)).toHaveLength(23);
    expect(s.animals.filter((a) => !a.sick).some(onMeadow)).toBe(false);
    expect(migrate(version7(8, 2), NOW).animals.every(onMeadow)).toBe(true);
  });

  it('старая копия (формат 7) загружается и расселяется так же', () => {
    const s = importState(JSON.stringify({ app: 'maya-zoo', exportedAt: new Date(NOW).toISOString(), state: version7(47, 3) }));
    expect(s.version).toBe(STATE_VERSION);
    expect(s.animals.filter(onMeadow)).toHaveLength(MEADOW_LIMIT);
  });

  it('формат 8 (до необязательных заданий) переводится в 9: необязательных нет', () => {
    const { optionalTasks: _, ...v8 } = { ...filledState(), version: 8 };
    expect(migrate(v8, NOW)).toEqual({ ...filledState(), optionalTasks: [] });
  });

  it('необязательное задание с неверными полями отклоняется', () => {
    expect(broken({ optionalTasks: undefined })).toThrow(StateError);
    expect(broken({ optionalTasks: [{ day: 'завтра', taskId: 'hamster' }] })).toThrow(StateError);
    expect(broken({ optionalTasks: [{ day: '2026-12-05', taskId: 'sleep' }] })).toThrow(StateError);
  });

  it('зверёк и на поляне, и в домике, или нигде, или больной в домике — отклоняется', () => {
    const [a1, a2] = filledState().animals;
    expect(broken({ animals: [{ ...a1, releasedAt: NOW }] })).toThrow(StateError);
    expect(broken({ animals: [{ ...a1, housedAt: null }] })).toThrow(StateError);
    expect(broken({ animals: [{ ...a1, housedAt: undefined }] })).toThrow(StateError);
    expect(broken({ animals: [{ ...a2, releasedAt: null, housedAt: NOW }] })).toThrow(StateError);
  });

  it('приз с неверными полями отклоняется', () => {
    const prize = filledState().prizes[0]!;
    const withPrize = (patch: Record<string, unknown>) => () => migrate({ ...filledState(), prizes: [{ ...prize, ...patch }] });
    expect(() => migrate({ ...filledState(), prizes: undefined })).toThrow(StateError);
    expect(withPrize({ id: '' })).toThrow(StateError);
    expect(withPrize({ kind: 'sofa' })).toThrow(StateError);
    expect(withPrize({ look: 'golden' })).toThrow(StateError);
    expect(withPrize({ look: undefined })).toThrow(StateError);
    expect(withPrize({ look: null })).toThrow(StateError);
    expect(withPrize({ kind: 'cube' })).toThrow(StateError);
    expect(withPrize({ completionId: 5 })).toThrow(StateError);
    expect(withPrize({ createdAt: 'вчера' })).toThrow(StateError);
    expect(withPrize({ x: 1.5 })).toThrow(StateError);
    expect(withPrize({ x: null })).toThrow(StateError);
    expect(withPrize({ y: undefined })).toThrow(StateError);
    expect(() => migrate({ ...filledState(), prizes: [prize, prize] })).toThrow(StateError);
    expect(migrate({ ...filledState(), prizes: [{ ...prize, x: null, y: null }] }).prizes[0]).toMatchObject({ x: null, y: null });
  });

  it('более новая версия — отдельная причина', () => {
    try {
      migrate({ ...filledState(), version: STATE_VERSION + 1 });
      expect.unreachable();
    } catch (e) {
      expect((e as StateError).reason).toBe('newer');
    }
  });
});

describe('резервная копия', () => {
  it('экспорт → импорт возвращает то же состояние', () => {
    const json = exportState(filledState(), NOW);
    expect(importState(json)).toEqual(filledState());
  });

  it('копия через базу: выгрузка из одной, загрузка в другую', async () => {
    const source = await freshDb();
    await saveState(source, filledState());
    const json = exportState(await loadState(source, NOW), NOW);

    const target = await freshDb();
    await loadState(target, NOW + DAY_MS);
    await saveState(target, importState(json));
    expect(await loadState(target, NOW + DAY_MS)).toEqual(filledState());
  });

  it('сводка: число зверьков и дата копии', () => {
    const check = validateImport(exportState(filledState(), NOW));
    expect(check).toMatchObject({ ok: true, summary: { animals: 2, exportedAt: NOW } });
  });

  it('битый JSON отклоняется', () => {
    expect(validateImport('не json')).toEqual({ ok: false, error: 'Этот файл не похож на копию Зоопарка Майи.' });
    expect(validateImport('')).toMatchObject({ ok: false });
    expect(validateImport(exportState(filledState(), NOW).slice(0, 100))).toMatchObject({ ok: false });
  });

  it('чужой JSON отклоняется', () => {
    expect(validateImport('[]')).toMatchObject({ ok: false });
    expect(validateImport('null')).toMatchObject({ ok: false });
    expect(validateImport('{"app":"prosvet","schemaVersion":4,"data":{}}')).toEqual({
      ok: false,
      error: 'Этот файл не похож на копию Зоопарка Майи.',
    });
  });

  it('наша копия с испорченными данными отклоняется', () => {
    const file = JSON.parse(exportState(filledState(), NOW));
    const damaged = (patch: object) => JSON.stringify({ ...file, ...patch });
    expect(validateImport(damaged({ state: { ...file.state, animals: [{ id: 'x' }] } }))).toEqual({
      ok: false,
      error: 'Копия повреждена, её нельзя загрузить.',
    });
    expect(validateImport(damaged({ state: undefined }))).toMatchObject({ ok: false });
    expect(validateImport(damaged({ exportedAt: 'вчера' }))).toMatchObject({ ok: false });
  });

  it('копия из более новой версии отклоняется с понятным объяснением', () => {
    const file = JSON.parse(exportState(filledState(), NOW));
    const check = validateImport(JSON.stringify({ ...file, state: { ...file.state, version: STATE_VERSION + 1 } }));
    expect(check).toMatchObject({ ok: false, error: expect.stringMatching(/более новой версии/) });
  });

  it('importState на плохой копии бросает BackupError', () => {
    expect(() => importState('{}')).toThrow(BackupError);
  });

  it('имя файла — по местной дате', () => {
    expect(backupFileName(NOW)).toBe('maya-zoo-2026-12-01.json');
    // Имя по календарной дате, а не по дню приложения: в 01:00 — уже сегодняшнее число.
    expect(backupFileName(new Date(2026, 11, 2, 1, 0).getTime())).toBe('maya-zoo-2026-12-02.json');
  });
});
