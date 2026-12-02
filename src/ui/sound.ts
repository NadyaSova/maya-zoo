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

/** Ноты мелодии окончания таймера: частота, Гц; начало и длительность, с. Звонкое «до-ми-соль-до» два раза. */
const FINISH: readonly [number, number, number][] = [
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
  const c = audio();
  if (!c) return;
  void c.resume().catch(() => {});
  const t0 = c.currentTime + 0.05;
  for (const [freq, start, dur] of FINISH) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const t = t0 + start;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.45, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}
