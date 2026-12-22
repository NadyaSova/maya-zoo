// Каталог зверьков: виды и раскраски. SPEC.md, раздел «Зверьки».
// Новый вид — одна запись в SPECIES_LIST и рисунок в src/art/ (палитры раскрасок — там же, по id раскраски).
// Конфиг не импортирует рисунки: правила (src/logic/) пользуются им без Preact и SVG.

/** very-rare — ещё реже редкой (жёлтый питон). */
export type Rarity = 'common' | 'rare' | 'very-rare';

/**
 * Вес раскраски при выборе нового зверька: обычная выпадает в 3 раза чаще редкой (из пары «обычная + редкая»
 * редкая — 1 случай из 4), очень редкая — вдвое реже редкой. Какая из обычных — решает ровное распределение
 * раскрасок (rollColoring в src/logic/rules.ts).
 */
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 6, rare: 2, 'very-rare': 1 };

/** Редкая или очень редкая: в сцене «Новый друг» звёздочка и «Редкий!», звёздочка и на странице «Кто живёт в зоопарке». */
export function isRare(rarity: Rarity | undefined): boolean {
  return rarity === 'rare' || rarity === 'very-rare';
}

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
  /** Ползёт плавно, покачиваясь, а не переваливаясь на лапках (змея). */
  glides?: boolean;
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
      // Вся серая, без полосок; уши сложены вперёд и вниз, бирюзовые глаза.
      { id: 'gray-fold', title: 'Серая вислоухая', rarity: 'rare' },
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
  {
    id: 'snake',
    title: 'Змея',
    size: 1.2,
    glides: true,
    colorings: [
      { id: 'green', title: 'Зелёная', rarity: 'common' },
      { id: 'yellow', title: 'Жёлтая', rarity: 'common' },
      // Коралловая с чёрными полосами в жёлтой кайме.
      { id: 'coral-striped', title: 'Коралловая полосатая', rarity: 'rare' },
      // Королевский питон: светло-коричневый с крупными светлыми ромбами.
      { id: 'python-brown', title: 'Коричневый питон', rarity: 'common' },
      // Кремово-белый с жёлтыми ромбами.
      { id: 'python-yellow', title: 'Жёлтый питон', rarity: 'very-rare' },
    ],
  },
  {
    id: 'tiger',
    title: 'Тигр',
    size: 1.5,
    colorings: [
      // Как настоящие клубничные (золотые) тигры: абрикосово-розоватый, бледные полосы цвета корицы.
      { id: 'strawberry', title: 'Клубничный', rarity: 'common' },
      // Обычный тигр: рыжий с тёмно-коричневыми полосами.
      { id: 'ginger', title: 'Рыжий', rarity: 'common' },
      // Розовее и светлее клубничного, голубые глаза, немного другие полоски, белый кончик хвоста.
      { id: 'strawberry-blue-eyed', title: 'Клубничный голубоглазый', rarity: 'common' },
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

/** Ползёт ли вид плавно (без лапок): в вольере он покачивается, а не переваливается. */
export function speciesGlides(id: string): boolean {
  return findSpecies(id)?.glides ?? false;
}

export function findColoring(speciesId: string, coloringId: string): ColoringConfig | undefined {
  return findSpecies(speciesId)?.colorings.find((c) => c.id === coloringId);
}
