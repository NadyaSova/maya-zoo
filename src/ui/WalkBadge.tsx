// Значок режима прогулки в левом верхнем углу вольера: режим идёт и сколько минут осталось.
// Нажатия не ловит — под ним трава вольера.

export function WalkBadge({ minutes }: { minutes: number }) {
  return (
    <div class="walk-badge" role="status" aria-label={`Можно водить зверьков, осталось ${minutes} мин`}>
      <span class="walk-badge-icon" aria-hidden="true">
        👆🐾
      </span>
      <span>{minutes} мин</span>
    </div>
  );
}
