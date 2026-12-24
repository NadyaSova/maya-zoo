// Следы на снегу: где зверёк оставляет отпечатки, пока идёт. SPEC.md, раздел «Зима».
// Вольер время от времени сообщает, где зверёк сейчас; отпечатки ложатся вдоль его дороги через равные шаги.

interface Point {
  x: number;
  y: number;
}

/** Дорога зверька до последнего отпечатка: где он и сколько отпечатков уже было. */
export interface Trail {
  at: Point;
  count: number;
}

export interface Print extends Point {
  /** Куда шёл зверёк, градусы: 0 — вправо, 90 — вниз. */
  deg: number;
  /** С какой стороны дороги отпечаток: они чередуются. */
  side: -1 | 1;
}

/**
 * Зверёк дошёл до here: какие отпечатки он оставил с прошлого раза. step — расстояние между ними, gap — насколько
 * отпечаток в стороне от дороги. Прошёл меньше шага — отпечатков нет, дорога копится.
 */
export function leavePrints(trail: Trail, here: Point, step: number, gap: number): { trail: Trail; prints: Print[] } {
  const [dx, dy] = [here.x - trail.at.x, here.y - trail.at.y];
  const n = Math.floor(Math.hypot(dx, dy) / step);
  if (n === 0) return { trail, prints: [] };
  const a = Math.atan2(dy, dx);
  const point = (i: number) => ({ x: trail.at.x + Math.cos(a) * step * i, y: trail.at.y + Math.sin(a) * step * i });
  const prints = Array.from({ length: n }, (_, i): Print => {
    const p = point(i + 1);
    const side = (trail.count + i) % 2 ? 1 : -1;
    return { x: p.x - Math.sin(a) * gap * side, y: p.y + Math.cos(a) * gap * side, deg: (a * 180) / Math.PI, side };
  });
  return { trail: { at: point(n), count: trail.count + n }, prints };
}
