// Каталог зверьков: виды и раскраски. SPEC.md, раздел «Зверьки».
// Новый вид — одна запись в SPECIES_LIST и рисунок в src/art/ (палитры раскрасок — там же, по id раскраски).
// Конфиг не импортирует рисунки: правила (src/logic/) пользуются им без Preact и SVG.

export type Rarity = 'common' | 'rare';

/** Вес раскраски при выборе нового зверька: обычная выпадает в 5 раз чаще редкой. */
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 10, rare: 2 };

export interface ColoringConfig {
  id: string;
  title: string;
  rarity: Rarity;
}

export interface SpeciesConfig {
  id: string;
  title: string;
  /**
   * Во сколько раз зверёк крупнее хомяка — в вольере и в сценах. Настоящие размеры не соблюдаются:
   * кошка лишь чуть больше хомяка, вомбат — примерно как кошка, тигр — самый крупный.
   */
  size: number;
  colorings: readonly ColoringConfig[];
}

const SPECIES_LIST = [
  {
    id: 'hamster',
    title: 'Хомяк',
    size: 1,
    colorings: [
      { id: 'ginger', title: 'Рыжий', rarity: 'common' },
      { id: 'white', title: 'Белый', rarity: 'common' },
      // Светлый хомяк с серым треугольником от носа к ушам.
      { id: 'gray-triangle', title: 'Серый треугольник', rarity: 'rare' },
    ],
  },
  {
    id: 'cat',
    title: 'Кошка',
    size: 1.2,
    colorings: [
      { id: 'gray-tabby', title: 'Серая полосатая', rarity: 'common' },
      { id: 'black', title: 'Чёрная', rarity: 'common' },
      // Белая с рыжими и чёрными пятнами.
      { id: 'calico', title: 'Трёхцветная', rarity: 'rare' },
      // Кремовая, тёмно-коричневые уши, маска, лапы и хвост, голубые глаза.
      { id: 'siamese', title: 'Сиамская', rarity: 'rare' },
    ],
  },
  {
    id: 'weasel',
    title: 'Ласка',
    size: 1.1,
    colorings: [
      // Коричневая со светлой манишкой от подбородка до живота.
      { id: 'brown', title: 'Коричневая', rarity: 'common' },
      // Вся белая, кончик хвоста чёрный — как горностай зимой.
      { id: 'winter-white', title: 'Белая зимняя', rarity: 'rare' },
    ],
  },
  {
    id: 'wombat',
    title: 'Вомбат',
    size: 1.25,
    colorings: [
      { id: 'brown', title: 'Коричневый', rarity: 'common' },
      { id: 'gray', title: 'Серый', rarity: 'common' },
    ],
  },
] as const satisfies readonly SpeciesConfig[];

export type SpeciesId = (typeof SPECIES_LIST)[number]['id'];

/**
 * id раскрасок вида. По нему рисунок вида (src/art/) задаёт палитры: Record<ColoringId<'hamster'>, …>.
 * Новая раскраска здесь без палитры в рисунке — ошибка сборки, а не пустой зверёк.
 */
export type ColoringId<S extends SpeciesId> = Extract<(typeof SPECIES_LIST)[number], { id: S }>['colorings'][number]['id'];

export const SPECIES: readonly (SpeciesConfig & { id: SpeciesId })[] = SPECIES_LIST;

export function findSpecies(id: string): (SpeciesConfig & { id: SpeciesId }) | undefined {
  return SPECIES.find((s) => s.id === id);
}

export function isSpeciesId(x: unknown): x is SpeciesId {
  return typeof x === 'string' && findSpecies(x) !== undefined;
}

/** Размер вида относительно хомяка; неизвестный вид — как хомяк. */
export function speciesSize(id: string): number {
  return findSpecies(id)?.size ?? 1;
}

export function findColoring(speciesId: string, coloringId: string): ColoringConfig | undefined {
  return findSpecies(speciesId)?.colorings.find((c) => c.id === coloringId);
}
