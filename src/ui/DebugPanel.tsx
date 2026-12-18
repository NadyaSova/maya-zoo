// Отладочная панель: видна только в отладочном режиме (storage/debugMode.ts), в левом нижнем углу,
// поверх вольера и экрана таймера. Переводит часы приложения, добавляет зверьков, болезни, лекарства и призы,
// стирает отладочный зоопарк или берёт копию настоящего. Настоящий зоопарк отсюда не меняется.
// Оранжевая рамка по краю экрана — чтобы не отдать планшет Майе, забыв выйти из отладки.

import { useEffect, useState } from 'preact/hooks';
import { PRIZES } from '../config/prizes';
import * as clock from '../logic/clock';
import { dayKey } from '../logic/days';
import { addMedicine, addPrize, addTestAnimals, makeSick, startWalkMode } from '../logic/debug';
import { createInitialState } from '../model/state';
import type { Prize, ZooState } from '../model/types';
import { readRealZoo } from '../storage/debugMode';
import { ask, tell } from './confirm';
import { plural } from './plural';

interface Props {
  state: ZooState;
  /** Новый сдвиг часов, мс. */
  onClock: (offset: number) => void;
  /** Новое состояние (зверьки, болезни, лекарства). */
  onChange: (next: ZooState) => void;
  /** Новое состояние с новым призом: дальше сцена приза, как после настоящего. */
  onPrize: (next: ZooState, prize: Prize) => void;
  /** Зоопарк целиком заменён: стёрт или взят настоящий. */
  onReplace: (next: ZooState) => void;
  onLeave: () => void;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function timeText(t: number): string {
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${WEEKDAYS[d.getDay()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function DebugPanel({ state, onClock, onChange, onPrize, onReplace, onLeave }: Props) {
  const [open, setOpen] = useState(true);
  const [t, setT] = useState(clock.now());
  useEffect(() => {
    const id = setInterval(() => setT(clock.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // Часы переведены — показать сразу, не дожидаясь следующей секунды.
  const offset = clock.getOffset();
  useEffect(() => setT(clock.now()), [offset]);

  const sick = state.animals.filter((a) => a.sick).length;

  async function onErase() {
    if (await ask('Стереть отладочный зоопарк? Настоящий зоопарк не изменится.', { ok: 'Стереть', cancel: 'Отмена', danger: true })) {
      onReplace(createInitialState(clock.now()));
    }
  }

  async function onTakeReal() {
    let real: ZooState | null;
    try {
      real = await readRealZoo();
    } catch (e) {
      await tell(`Настоящий зоопарк не прочитался: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    if (!real) {
      await tell('Настоящего зоопарка на этом планшете ещё нет.');
      return;
    }
    const text =
      `Заменить отладочный зоопарк копией настоящего (${plural(real.animals.length, 'зверёк', 'зверька', 'зверьков')})? ` +
      'Настоящий зоопарк не изменится.';
    if (await ask(text, { ok: 'Взять копию', cancel: 'Отмена' })) onReplace(real);
  }

  return (
    <>
      <div class="debug-frame" aria-hidden="true" />
      <div class="debug-panel" role="region" aria-label="Отладка">
        <button class="debug-head" type="button" onClick={() => setOpen((o) => !o)}>
          <span class="debug-title">🛠 Отладка {open ? '▾' : '▸'}</span>
          <span>
            {timeText(t)} · день {dayKey(t).slice(5).split('-').reverse().join('.')}
          </span>
          <span class="debug-dim">
            {clock.offsetText(offset)} · 🐹 {state.animals.length} · 🤒 {sick} · 💊 {state.medicines}
          </span>
          {/* Размер экрана в точках CSS и плотность: чтобы подогнать раскладку под планшет.
              Обновляется вместе с часами, раз в секунду. */}
          <span class="debug-dim">
            экран {window.innerWidth}×{window.innerHeight} · ×{Math.round(window.devicePixelRatio * 100) / 100}
          </span>
        </button>
        {open && (
          <div class="debug-actions">
            <button type="button" onClick={() => onClock(offset + HOUR)}>
              +1 час
            </button>
            <button type="button" onClick={() => onClock(offset + DAY)}>
              +1 день
            </button>
            <button type="button" onClick={() => onClock(clock.nextLocalTime(clock.now(), 3, 59) - Date.now())}>
              к 03:59
            </button>
            <button type="button" disabled={offset === 0} onClick={() => onClock(0)}>
              сбросить сдвиг
            </button>
            <button type="button" onClick={() => onChange(addTestAnimals(state, 5, clock.now(), Math.random))}>
              +5 зверей
            </button>
            <button type="button" onClick={() => onChange(makeSick(state, 3, clock.now(), Math.random))}>
              заболеть 3
            </button>
            <button type="button" onClick={() => onChange(addMedicine(state, 1))}>
              +1 лекарство
            </button>
            <button type="button" onClick={() => onChange(startWalkMode(state, clock.now()))}>
              прогулка на час
            </button>
            {PRIZES.map(({ id, title }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  const { state: next, prize } = addPrize(state, id, clock.now(), Math.random);
                  onPrize(next, prize);
                }}
              >
                + {title.toLowerCase()}
              </button>
            ))}
            <button type="button" onClick={() => void onTakeReal()}>
              взять настоящий
            </button>
            <button type="button" class="debug-danger" onClick={() => void onErase()}>
              стереть всё
            </button>
            <button type="button" class="debug-danger" onClick={onLeave}>
              выйти из отладки
            </button>
          </div>
        )}
      </div>
    </>
  );
}
