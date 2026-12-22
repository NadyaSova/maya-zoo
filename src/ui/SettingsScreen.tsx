// Настройки: статистика, календарь месяца, сохранение и загрузка копии.
// Нажатие на плитку «зверьков» — страница «Кто живёт в зоопарке» (AnimalsScreen.tsx).
// По паролю — отладка или забытые отметки: тогда дни календаря нажимаются (ForgottenDialog.tsx).
// По паролю же — выбрать, кто придёт следующим: страница зверьков, где карточку можно заказать (AnimalsScreen.tsx).
// SPEC.md, разделы «Статистика», «Забытые отметки» и «Хранение и установка». Открывается нажатием на шестерёнку.

import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { TASKS, type TaskId } from '../config/tasks';
import { dayKey } from '../logic/days';
import { forgottenTasks } from '../logic/rules';
import { compareMonths, counters, dayStatus, monthGrid, monthOf, shiftMonth, type Month } from '../logic/stats';
import type { AnimalLook, DayKey, ZooState } from '../model/types';
import { validateImport } from '../storage/backup';
import { checkPassword } from '../storage/debugMode';
import { APP_VERSION } from '../version';
import { AnimalsScreen } from './AnimalsScreen';
import { ask, tell } from './confirm';
import { ForgottenDialog } from './ForgottenDialog';
import { plural } from './plural';
import { TaskIcon } from './TaskIcon';

interface Props {
  state: ZooState;
  now: number;
  onClose: () => void;
  /** Скачать копию. */
  onExport: () => void;
  /** Заменить зоопарк состоянием из копии (уже проверенным и подтверждённым). */
  onReplace: (state: ZooState) => void;
  /** Отметить задания, забытые в прошедший день (одно или несколько). Сцены награды начнутся, когда настройки закроют. */
  onMarkForgotten: (taskIds: TaskId[], day: DayKey) => void;
  /** Заказать, кто придёт следующим (null — снять заказ). SPEC.md, «Следующий зверёк на заказ». */
  onOrderNext: (look: AnimalLook | null) => void;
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

export function SettingsScreen({ state, now, onClose, onExport, onReplace, onMarkForgotten, onOrderNext, debug, onEnterDebug, onLeaveDebug }: Props) {
  const today = dayKey(now);
  const thisMonth = monthOf(today);
  const firstMonth = monthOf(state.firstDay);
  const [month, setMonth] = useState<Month>(thisMonth);
  const [animalsOpen, setAnimalsOpen] = useState(false);
  /** Страница зверьков открыта для заказа следующего (после пароля или в отладке). */
  const [ordering, setOrdering] = useState(false);
  /** Отмечаем забытое: дни, где есть что отметить, нажимаются. Кончается с закрытием настроек. */
  const [marking, setMarking] = useState(false);
  /** День, для которого открыто окно с забытыми заданиями. */
  const [markDay, setMarkDay] = useState<DayKey | null>(null);
  /**
   * Пароль отладки введён (DebugLogin). Хранится здесь, а не в DebugLogin: пока отмечают забытое, DebugLogin
   * убран с экрана, и после «Больше не отмечать» снова виден выбор без пароля. Кончается с закрытием настроек.
   */
  const [unlocked, setUnlocked] = useState(false);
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
  if (ordering) return <AnimalsScreen state={state} onBack={() => setOrdering(false)} onOrder={onOrderNext} />;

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
              const className = `calendar-day${day === today ? ' calendar-today' : ''}${active ? '' : ' calendar-inactive'}`;
              const content = (
                <>
                  <span class="calendar-num">{Number(day.slice(8))}</span>
                  {marks && (
                    <span class="calendar-marks">
                      {TASKS.map((t) => (
                        <span key={t.id} class={`calendar-mark mark-${marks[t.id]}`} title={t.title}>
                          <TaskIcon task={t} />
                        </span>
                      ))}
                    </span>
                  )}
                </>
              );
              if (marking && forgottenTasks(state, day, now).length > 0) {
                return (
                  <button key={day} type="button" class={`${className} calendar-markable`} onClick={() => setMarkDay(day)}>
                    {content}
                  </button>
                );
              }
              return (
                <div key={day} class={className}>
                  {content}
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
            <Tile key={t.id} icon={<TaskIcon task={t} />} value={c.byTask[t.id]} label={t.label.toLowerCase()} />
          ))}
        </div>

        {/* Пока отмечают забытое, копия не нужна: на её месте подсказка, и всё помещается на экран. */}
        {!marking && (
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
        )}

        {marking ? (
          <div class="marking">
            <p class="marking-hint">Нажми на день в календаре и выбери, что Майя сделала. Зверьки придут, когда закроешь настройки.</p>
            <button class="debug-entry debug-entry-on" type="button" onClick={() => setMarking(false)}>
              Больше не отмечать
            </button>
          </div>
        ) : debug ? (
          <div class="debug-choice">
            <button class="debug-entry debug-entry-on" type="button" onClick={() => setMarking(true)}>
              ✏️ Отметить забытое
            </button>
            <button class="debug-entry debug-entry-on" type="button" onClick={() => setOrdering(true)}>
              🎁 Кто придёт следующим
            </button>
            <button class="debug-entry debug-entry-on" type="button" onClick={onLeaveDebug}>
              🛠 Выйти из отладки
            </button>
          </div>
        ) : (
          <DebugLogin unlocked={unlocked} onUnlock={() => setUnlocked(true)} onEnter={onEnterDebug} onMark={() => setMarking(true)} onOrder={() => setOrdering(true)} />
        )}
      </section>

      {markDay && (
        <ForgottenDialog
          day={markDay}
          tasks={forgottenTasks(state, markDay, now)}
          onMark={(taskIds) => {
            onMarkForgotten(taskIds, markDay);
            setMarkDay(null);
          }}
          onClose={() => setMarkDay(null)}
        />
      )}
    </div>
  );
}

/**
 * Вход в отладку: неприметная кнопка, по ней — поле пароля. Пароль — storage/debugMode.ts.
 * После пароля (unlocked) выбор: отметить забытое или заказать следующего зверька в настоящем зоопарке, или открыть отладочный.
 * Отладка нужна взрослым, поэтому кнопки здесь меньше 120 px.
 */
function DebugLogin({
  unlocked,
  onUnlock,
  onEnter,
  onMark,
  onOrder,
}: {
  unlocked: boolean;
  onUnlock: () => void;
  onEnter: () => Promise<void>;
  onMark: () => void;
  onOrder: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open && !unlocked) {
    return (
      <button class="debug-entry" type="button" onClick={() => setOpen(true)}>
        🛠 Отладка
      </button>
    );
  }

  function onSubmit(e: Event) {
    e.preventDefault();
    if (checkPassword(password)) {
      onUnlock();
    } else {
      setWrong(true);
      setPassword('');
    }
  }

  async function enter() {
    setBusy(true);
    try {
      await onEnter(); // страница перезагрузится
    } catch (err) {
      setBusy(false);
      await tell(`Не получилось войти в отладку: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (unlocked) {
    return (
      <div class="debug-choice">
        <button class="debug-entry debug-entry-on" type="button" disabled={busy} onClick={onMark}>
          ✏️ Отметить забытое
        </button>
        <button class="debug-entry debug-entry-on" type="button" disabled={busy} onClick={onOrder}>
          🎁 Кто придёт следующим
        </button>
        <button class="debug-entry debug-entry-on" type="button" disabled={busy} onClick={() => void enter()}>
          🛠 Отладочный зоопарк
        </button>
      </div>
    );
  }

  return (
    <form class="debug-login" onSubmit={onSubmit}>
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
      <button type="submit" disabled={password === ''}>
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
function Tile({ icon, value, label, onPress }: { icon: ComponentChildren; value: number; label: string; onPress?: () => void }) {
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
