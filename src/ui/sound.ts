// Звуки через Web Audio API, без файлов.
// Браузер разрешает звук только после нажатия пользователя: unlockAudio() вызывается по нажатию
// на кнопку задания, тогда мелодия в конце таймера прозвучит, даже если экран не трогали 5 минут.
// После перезагрузки страницы до первого нажатия звук может не сыграть — это не ошибка.

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null; // Web Audio нет — работаем без звука
  }
  return ctx;
}

/** Разрешить звук: вызывать в обработчике нажатия. */
export function unlockAudio(): void {
  const c = audio();
  if (c?.state === 'suspended') void c.resume().catch(() => {});
}

/** Нота: частота, Гц; начало и длительность, с. */
type Note = readonly [number, number, number];

/** Сыграть ноты. Громкость — пик каждой ноты (0..1). */
function playNotes(notes: readonly Note[], type: OscillatorType, volume: number): void {
  const c = audio();
  if (!c) return;
  void c.resume().catch(() => {});
  const t0 = c.currentTime + 0.05;
  for (const [freq, start, dur] of notes) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = t0 + start;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

/** Мелодия окончания таймера: звонкое «до-ми-соль-до» два раза. */
const FINISH: readonly Note[] = [
  [523.25, 0, 0.18],
  [659.25, 0.18, 0.18],
  [783.99, 0.36, 0.18],
  [1046.5, 0.54, 0.45],
  [523.25, 1.2, 0.18],
  [659.25, 1.38, 0.18],
  [783.99, 1.56, 0.18],
  [1046.5, 1.74, 0.6],
];

/** Короткая мелодия: таймер закончился. */
export function playFinishMelody(): void {
  playNotes(FINISH, 'triangle', 0.45);
}

/** Новый зверёк: весёлое «соль-до-ми-соль» вверх, последняя нота подольше. */
const ADOPT: readonly Note[] = [
  [392.0, 0, 0.12],
  [523.25, 0.11, 0.12],
  [659.25, 0.22, 0.12],
  [783.99, 0.33, 0.4],
];

/** Лекарство в аптечку: два коротких высоких «дзинь». */
const MEDICINE: readonly Note[] = [
  [1318.5, 0, 0.16],
  [1760.0, 0.14, 0.32],
];

/** Выздоровление: быстрая искристая лесенка вверх и аккорд. */
const HEAL: readonly Note[] = [
  [783.99, 0, 0.1],
  [987.77, 0.07, 0.1],
  [1174.66, 0.14, 0.1],
  [1567.98, 0.21, 0.12],
  [1046.5, 0.32, 0.55],
  [1318.5, 0.32, 0.55],
  [1567.98, 0.32, 0.55],
];

/** Лежанка: мягкое «пуф-пуф» внизу и нежная распевка вверх. */
const BED_NOTES: readonly Note[] = [
  [261.63, 0, 0.14],
  [261.63, 0.16, 0.14],
  [523.25, 0.34, 0.14],
  [659.25, 0.46, 0.14],
  [880.0, 0.58, 0.5],
];

/** Волшебный куб: таинственная лесенка через тон, последняя нота долгая. */
const CUBE_NOTES: readonly Note[] = [
  [392.0, 0, 0.12],
  [493.88, 0.1, 0.12],
  [622.25, 0.2, 0.12],
  [783.99, 0.3, 0.12],
  [987.77, 0.4, 0.5],
];

/** Превращение: короткое «бульк» вверх. */
const PUFF_NOTES: readonly Note[] = [
  [330, 0, 0.07],
  [494, 0.06, 0.07],
  [740, 0.12, 0.16],
];

/** Колокольчик на поляне: «динь-дон-динь» с долгим хвостом. */
const BELL_NOTES: readonly Note[] = [
  [1568.0, 0, 0.5],
  [1244.5, 0.22, 0.5],
  [1568.0, 0.44, 0.9],
];

/** Фонарик загорелся: две тихие ноты вниз, «пора домой». */
const LANTERN_NOTES: readonly Note[] = [
  [659.25, 0, 0.3],
  [523.25, 0.2, 0.6],
];

export function playLanternSound(): void {
  playNotes(LANTERN_NOTES, 'sine', 0.35);
}

export function playBellSound(): void {
  playNotes(BELL_NOTES, 'sine', 0.35);
}

export function playCubeSound(): void {
  playNotes(CUBE_NOTES, 'triangle', 0.35);
}

export function playPuffSound(): void {
  playNotes(PUFF_NOTES, 'square', 0.08);
}

export function playBedSound(): void {
  playNotes(BED_NOTES, 'sine', 0.4);
}

export function playAdoptSound(): void {
  playNotes(ADOPT, 'triangle', 0.4);
}

export function playMedicineSound(): void {
  playNotes(MEDICINE, 'sine', 0.4);
}

export function playHealSound(): void {
  playNotes(HEAL, 'sine', 0.3);
}
