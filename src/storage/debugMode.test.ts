import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as clock from '../logic/clock';
import { addTestAnimals } from '../logic/debug';
import { createRng } from '../logic/rng';
import { createInitialState } from '../model/state';
import { DB_NAME, openZooDb } from './db';
import {
  checkPassword,
  DEBUG_DB_NAME,
  DEBUG_PASSWORD,
  enterDebugMode,
  isDebugMode,
  leaveDebugMode,
  readRealZoo,
  setClockOffset,
  startupDbName,
} from './debugMode';
import { loadState, saveState, STATE_KEY } from './repo';

const NOW = new Date(2026, 11, 2, 12, 0).getTime();

/** sessionStorage в памяти: в тестах нет браузера. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

let reload: ReturnType<typeof vi.fn>;

beforeEach(() => {
  reload = vi.fn();
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('window', { location: { reload } });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  clock.setOffset(0);
  // Базы с одинаковыми именами живут между тестами — стереть.
  const { deleteDB } = await import('idb');
  await deleteDB(DB_NAME);
  await deleteDB(DEBUG_DB_NAME);
});

/** Настоящий зоопарк с тремя зверьками. */
async function saveRealZoo() {
  const db = await openZooDb(DB_NAME);
  const state = addTestAnimals(createInitialState(NOW), 3, NOW, createRng(1));
  await saveState(db, state);
  db.close();
  return state;
}

async function readState(name: string) {
  const db = await openZooDb(name);
  const raw = await db.get('kv', STATE_KEY);
  db.close();
  return raw;
}

describe('пароль', () => {
  it('без учёта больших букв и пробелов по краям', () => {
    expect(checkPassword(DEBUG_PASSWORD)).toBe(true);
    expect(checkPassword(` ${DEBUG_PASSWORD.toUpperCase()} `)).toBe(true);
    expect(checkPassword('')).toBe(false);
    expect(checkPassword(`${DEBUG_PASSWORD}1`)).toBe(false);
  });
});

describe('отладочный режим', () => {
  it('без отладки — настоящая база, часы без сдвига', () => {
    clock.setOffset(5000);
    expect(isDebugMode()).toBe(false);
    expect(startupDbName()).toBe(DB_NAME);
    expect(clock.getOffset()).toBe(0);
  });

  it('вход: флаг, перезагрузка; после неё — отладочная база, сдвиг часов переживает перезагрузку', async () => {
    await enterDebugMode();
    expect(reload).toHaveBeenCalledOnce();
    expect(isDebugMode()).toBe(true);
    setClockOffset(3_600_000);
    clock.setOffset(0); // «перезагрузка»: память страницы пропала, sessionStorage остался
    expect(startupDbName()).toBe(DEBUG_DB_NAME);
    expect(clock.getOffset()).toBe(3_600_000);
  });

  it('отладочный зоопарк не трогает настоящий и начинается пустым', async () => {
    const real = await saveRealZoo();
    await enterDebugMode();
    const db = await openZooDb(startupDbName());
    const debugZoo = await loadState(db, NOW);
    expect(debugZoo.animals).toHaveLength(0);
    await saveState(db, addTestAnimals(debugZoo, 10, NOW, createRng(2)));
    db.close();
    expect(await readState(DB_NAME)).toEqual(real);
  });

  it('копия настоящего зоопарка читается, настоящий не меняется', async () => {
    expect(await readRealZoo()).toBeNull();
    const real = await saveRealZoo();
    expect(await readRealZoo()).toEqual(real);
    expect(await readState(DB_NAME)).toEqual(real);
  });

  it('выход: флаг и сдвиг сброшены, при запуске отладочная база стёрта', async () => {
    await enterDebugMode();
    setClockOffset(86_400_000);
    const db = await openZooDb(startupDbName());
    await saveState(db, addTestAnimals(createInitialState(NOW), 2, NOW, createRng(3)));
    db.close();

    leaveDebugMode();
    expect(reload).toHaveBeenCalledTimes(2);
    expect(isDebugMode()).toBe(false);
    expect(startupDbName()).toBe(DB_NAME);
    expect(clock.getOffset()).toBe(0);
    expect(await readState(DEBUG_DB_NAME)).toBeUndefined();
  });

  it('новый вход стирает старый отладочный зоопарк, даже если его не стёрли при выходе', async () => {
    const db = await openZooDb(DEBUG_DB_NAME);
    await saveState(db, addTestAnimals(createInitialState(NOW), 2, NOW, createRng(4)));
    db.close();
    await enterDebugMode();
    expect(await readState(DEBUG_DB_NAME)).toBeUndefined();
  });
});
