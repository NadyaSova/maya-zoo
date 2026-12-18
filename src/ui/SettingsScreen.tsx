// Настройки: статистика, календарь месяца, сохранение и загрузка копии.
// Нажатие на плитку «зверьков» — страница «Кто живёт в зоопарке» (AnimalsScreen.tsx).
// SPEC.md, разделы «Статистика» и «Хранение и установка». Открывается нажатием на шестерёнку.

import { useRef, useState } from 'preact/hooks';
import { TASKS } from '../config/tasks';
import { dayKey } from '../logic/days';
import { compareMonths, counters, dayStatus, monthGrid, monthOf, shiftMonth, type Month } from '../logic/stats';
import type { ZooState } from '../model/types';
import { validateImport } from '../storage/backup';
import { checkPassword } from '../storage/debugMode';
import { APP_VERSION } from '../version';
import { AnimalsScreen } from './AnimalsScreen';
import { ask, tell } from './confirm';
import { plural } from './plural';

interface Props {
  state: ZooState;
  now: number;
  onClose: () => void;
  /** Скачать копию. */
  onExport: () => void;
  /** Заменить зоопарк состоянием из копии (уже проверенным и подтверждённым). */
  onReplace: (state: ZooState) => void;
  /** Открыт отладочный зоопарк (storage/debugMode.ts). */
  debug: boolean;
  /** Пароль отладки верный: перезапуститься с отладочным зоопарком. */
  onEnterDebug: () => Promise<void>;
  onLeaveDebug: () => void;
}

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

/** Местная дата ДД.ММ.ГГГГ. */
function shortDate(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function SettingsScreen({ state, now, onClose, onExport, onReplace, debug, onEnterDebug, onLeaveDebug }: Props) {
  const today = dayKey(now);
  const thisMonth = monthOf(today);
  const firstMonth = monthOf(state.firstDay);
  const [month, setMonth] = useState<Month>(thisMonth);
  const [animalsOpen, setAnimalsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const c = counters(state, now);

  const canPrev = compareMonths(month, firstMonth) > 0;
  const canNext = compareMonths(month, thisMonth) < 0;

  async function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // тот же файл можно выбрать ещё раз
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      await tell('Не получилось прочитать файл.');
      return;
    }
    const check = validateImport(text);
    if (!check.ok) {
      await tell(check.error);
      return;
    }
    const { animals, exportedAt } = check.summary;
    const yes = await ask(
      `В копии ${plural(animals, 'зверёк', 'зверька', 'зверьков')}, копия от ${shortDate(exportedAt)}. ` +
        'Заменить ею зоопарк на этом планшете?',
      { ok: 'Заменить', cancel: 'Отмена', danger: true },
    );
    if (yes) onReplace(check.state);
  }

  if (animalsOpen) return <AnimalsScreen state={state} onBack={() => setAnimalsOpen(false)} />;

  return (
    <div class="settings" role="dialog" aria-label="Настройки">
      <button class="settings-close" type="button" aria-label="Закрыть" onClick={onClose}>
        ✕
      </button>

      <section class="calendar" aria-label="Календарь">
        <header class="calendar-head">
          <button class="calendar-arrow" type="button" aria-label="Предыдущий месяц" disabled={!canPrev} onClick={() => setMonth(shiftMonth(month, -1))}>
            ‹
          </button>
          <h2 class="calendar-title">
            {MONTHS[month.month - 1]} {month.year}
          </h2>
          <button class="calendar-arrow" type="button" aria-label="Следующий месяц" disabled={!canNext} onClick={() => setMonth(shiftMonth(month, 1))}>
            ›
          </button>
        </header>
        <div class="calendar-grid">
          {WEEKDAYS.map((w) => (
            <div key={w} class="calendar-weekday">
              {w}
            </div>
          ))}
          {monthGrid(month)
            .flat()
            .map((day, i) => {
              if (!day) return <div key={`empty-${i}`} class="calendar-day calendar-out" />;
              const active = day >= state.firstDay && day <= today;
              const marks = active ? dayStatus(state, day) : null;
              return (
                <div key={day} class={`calendar-day${day === today ? ' calendar-today' : ''}${active ? '' : ' calendar-inactive'}`}>
                  <span class="calendar-num">{Number(day.slice(8))}</span>
                  {marks && (
                    <span class="calendar-marks">
                      {TASKS.map((t) => (
                        <span key={t.id} class={`calendar-mark mark-${marks[t.id]}`} title={t.title}>
                          {t.icon}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
        <p class="settings-version">Версия {APP_VERSION}</p>
      </section>

      <section class="stats" aria-label="Статистика">
        <div class="tiles">
          <Tile icon="🐾" value={c.animals} label="зверьков" onPress={() => setAnimalsOpen(true)} />
          <Tile icon="🤒" value={c.sick} label="болеют" />
          <Tile icon="💊" value={c.healed} label="вылечено" />
          <Tile icon="🔥" value={c.streak} label="подряд" />
          <Tile icon="🏆" value={c.bestStreak} label="рекорд" />
        </div>
        <div class="tiles">
          {TASKS.map((t) => (
            <Tile key={t.id} icon={t.icon} value={c.byTask[t.id]} label={t.label.toLowerCase()} />
          ))}
        </div>

        <div class="backup">
          <button class="backup-btn" type="button" onClick={onExport}>
            <span aria-hidden="true">💾</span> Сохранить копию
          </button>
          <button class="backup-btn" type="button" onClick={() => fileRef.current?.click()}>
            <span aria-hidden="true">📂</span> Загрузить копию
          </button>
          {/* Без accept: на Android файл .json в «Загрузках» может иметь другой тип и пропасть из списка. */}
          <input ref={fileRef} type="file" hidden onChange={onFile} />
        </div>

        {debug ? (
          <button class="debug-entry debug-entry-on" type="button" onClick={onLeaveDebug}>
            🛠 Выйти из отладки
          </button>
        ) : (
          <DebugLogin onEnter={onEnterDebug} />
        )}
      </section>
    </div>
  );
}

/**
 * Вход в отладку: неприметная кнопка, по ней — поле пароля. Пароль — storage/debugMode.ts.
 * Отладка нужна взрослым, поэтому кнопки здесь меньше 120 px.
 */
function DebugLogin({ onEnter }: { onEnter: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <button class="debug-entry" type="button" onClick={() => setOpen(true)}>
        🛠 Отладка
      </button>
    );
  }

  async function onSubmit(e: Event) {
    e.preventDefault();
    if (busy) return;
    if (!checkPassword(password)) {
      setWrong(true);
      setPassword('');
      return;
    }
    setBusy(true);
    try {
      await onEnter(); // страница перезагрузится
    } catch (err) {
      setBusy(false);
      await tell(`Не получилось войти в отладку: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <form class="debug-login" onSubmit={(e) => void onSubmit(e)}>
      <input
        type="password"
        aria-label="Пароль отладки"
        placeholder="Пароль"
        autoComplete="off"
        autoCapitalize="off"
        autoFocus
        value={password}
        onInput={(e) => {
          setPassword(e.currentTarget.value);
          setWrong(false);
        }}
      />
      <button type="submit" disabled={busy || password === ''}>
        Войти
      </button>
      <button type="button" onClick={() => setOpen(false)}>
        Отмена
      </button>
      {wrong && <span class="debug-wrong">Неверный пароль</span>}
    </form>
  );
}

/** Плитка со счётчиком. С onPress — кнопка. */
function Tile({ icon, value, label, onPress }: { icon: string; value: number; label: string; onPress?: () => void }) {
  const content = (
    <>
      <span class="tile-icon" aria-hidden="true">
        {icon}
      </span>
      <span class="tile-value">{value}</span>
      <span class="tile-label">{label}</span>
    </>
  );
  if (!onPress) return <div class="tile">{content}</div>;
  return (
    <button class="tile tile-btn" type="button" onClick={onPress}>
      {content}
    </button>
  );
}
