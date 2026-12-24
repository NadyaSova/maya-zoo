// Каталог призов за каждые 25 зверьков. SPEC.md, раздел «Призы за каждые 25 зверьков».
// Новый вид приза — запись в PRIZES, рисунок в src/art/ и его место в вольере (src/ui/Enclosure.tsx).
// Конфиг не импортирует рисунки: правила (src/logic/) пользуются им без Preact и SVG.

export interface PrizeConfig {
  id: string;
  title: string;
}

export const PRIZES = [
  { id: 'bed', title: 'Лежанка' },
  { id: 'cube', title: 'Волшебный куб' },
] as const satisfies readonly PrizeConfig[];

export type PrizeKind = (typeof PRIZES)[number]['id'];

/** Приз даёт новый зверёк, после которого зверьков стало 25, 50, 75… */
export const PRIZE_EVERY = 25;

/**
 * Каким по счёту призом за зверьков приходит волшебный куб (3 — с 75-м зверьком, 4 — со 100-м). Все остальные призы — лежанки.
 * null — куб выключен: за зверьков приходят только лежанки. Чтобы включить, поставить номер приза, который ещё не выдан.
 */
export const CUBE_PRIZE_NUMBER: number | null = null;

export function isPrizeKind(x: unknown): x is PrizeKind {
  return typeof x === 'string' && PRIZES.some((p) => p.id === x);
}

/**
 * Виды лежанки (SPEC.md, «Лежанка»). Рисунок каждого — в src/art/bed.tsx.
 * Виды распределяются ровно: лежанок одного вида больше, чем другого, не более чем на 1.
 */
export const BED_LOOKS = [
  { id: 'royal', title: 'Королевская' },
  { id: 'strawberry', title: 'Клубничная' },
] as const satisfies readonly PrizeConfig[];

export type BedLook = (typeof BED_LOOKS)[number]['id'];

export function isBedLook(x: unknown): x is BedLook {
  return typeof x === 'string' && BED_LOOKS.some((b) => b.id === x);
}
