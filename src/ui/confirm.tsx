// Окно подтверждения в стиле приложения вместо confirm() браузера
// (у того в заголовке всегда адрес сайта). Вызов: `if (await ask('…')) …`.
// Взято из «Просвета»; добавлено cancel: null — окно-сообщение с одной кнопкой.

import { useEffect, useRef, useState } from 'preact/hooks';

type Options = {
  /** Надпись на кнопке согласия. */
  ok?: string;
  /** Надпись на кнопке отказа; null — кнопки отказа нет (просто сообщение). */
  cancel?: string | null;
  /** Кнопка согласия красная: действие что-то удаляет или заменяет. */
  danger?: boolean;
};

type Request = Options & { text: string; resolve: (yes: boolean) => void };

let show: ((r: Request) => void) | null = null;

/** Спросить подтверждение. Промис вернёт true, если нажали кнопку согласия. */
export function ask(text: string, options: Options = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show({ ...options, text, resolve });
    else resolve(window.confirm(text)); // окно ещё не смонтировано — запасной путь
  });
}

/** Показать сообщение с одной кнопкой «Понятно». */
export function tell(text: string): Promise<void> {
  return ask(text, { ok: 'Понятно', cancel: null }).then(() => undefined);
}

/** Одно окно на всё приложение; монтируется рядом с <App />. */
export function ConfirmHost() {
  const [request, setRequest] = useState<Request | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    show = (r) => {
      setRequest((prev) => {
        prev?.resolve(false);
        return r;
      });
    };
    return () => {
      show = null;
    };
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (request && !d.open) d.showModal();
    if (!request && d.open) d.close();
  }, [request]);

  function answer(yes: boolean) {
    request?.resolve(yes);
    setRequest(null);
  }

  return (
    <dialog
      ref={dialogRef}
      class="confirm"
      onCancel={(e) => {
        e.preventDefault(); // Esc или «Назад» на Android — это «нет»
        answer(false);
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) answer(false); // нажали мимо окна
      }}
    >
      {request && (
        <div class="confirm-box">
          <p class="confirm-text">{request.text}</p>
          <div class="confirm-actions">
            {request.cancel !== null && (
              <button type="button" class="confirm-btn" onClick={() => answer(false)}>
                {request.cancel ?? 'Нет'}
              </button>
            )}
            <button
              type="button"
              class={`confirm-btn confirm-ok${request.danger ? ' confirm-danger' : ''}`}
              autoFocus
              onClick={() => answer(true)}
            >
              {request.ok ?? 'Да'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
