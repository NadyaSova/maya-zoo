// Экран не гаснет, пока идёт таймер: Screen Wake Lock API.
// Браузер снимает блокировку, когда вкладку сворачивают, поэтому при возвращении она запрашивается снова.
// Если API нет или браузер отказал — работаем без него.

import { useEffect } from 'preact/hooks';

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let stopped = false;

    const request = async () => {
      if (stopped || lock || asking || document.visibilityState !== 'visible') return;
      asking = true;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (stopped) {
          void got.release();
          return;
        }
        lock = got;
        got.addEventListener('release', () => {
          if (lock === got) lock = null;
        });
      } catch (e) {
        console.warn('Wake Lock не получен', e);
      } finally {
        asking = false;
      }
    };

    void request();
    const onVisible = () => void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => {});
      lock = null;
    };
  }, [active]);
}
