// Шестерёнка настроек в углу главного экрана. Открывает настройки обычным нажатием.

export function SettingsGear({ onOpen }: { onOpen: () => void }) {
  return (
    <button class="settings-btn" type="button" aria-label="Настройки" onClick={onOpen}>
      <span class="settings-icon" aria-hidden="true">
        ⚙️
      </span>
    </button>
  );
}
