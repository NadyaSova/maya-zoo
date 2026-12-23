// Расписание сцен с Майей: кадр — чистая функция от времени с начала сцены. Без Preact и SVG.
// Рисует кадр src/ui/Scene.tsx. Нажатие «к концу» — это просто кадр в момент SCENE_DURATION.
//
// Сцена — в координатах STAGE (640×400), трава — от y = GROUND. Майя ростом около 285, хомяк — в масштабе
// ANIMAL_SCALE от своего рисунка 200×200, зверёк другого вида — ещё в size раз крупнее (src/config/species.ts).
// Точки рисунка (нос и середина лежачего, низ стоящего) — по виду, из src/art/points.ts.
// Где остановиться Майе, считается от того, куда дотянется её рука (frontHand), поэтому правка поз
// в src/art/mayaRig.ts не ломает сцены.

import { HIP_Y, HOLD_SPOT, RIGS, bodyDrop, frontHand, mixRig, type MayaRig } from '../art/mayaRig';
import { ART_POINTS, BED, CUBE, type ArtPoints } from '../art/points';
import type { PrizeKind } from '../config/prizes';
import { speciesSize, type SpeciesId } from '../config/species';

export type SceneType = 'adopt' | 'medicine' | 'heal' | PrizeKind;

export const SCENE_TYPES: readonly SceneType[] = ['adopt', 'medicine', 'heal', 'bed', 'cube'];

/**
 * Темп: расписание ниже записано в «быстрых» миллисекундах, а идёт в PACE раз медленнее.
 * Чтобы ускорить или замедлить все сцены разом, достаточно поменять PACE.
 */
const PACE = 1.5;

/** «Лежанка» и «Волшебный куб»: когда над призом всплывают сердечки (по расписанию, в «быстрых» мс). Куб тут загорается. */
const PRIZE_HEARTS = 3200;

/** Длительность по расписанию, в «быстрых» миллисекундах. */
const BASE_DURATION: Record<SceneType, number> = { adopt: 4200, medicine: 4300, heal: 4500, bed: 4400, cube: 4400 };

/** Длительность сцены, мс. SPEC.md: 5–7 секунд. */
export const SCENE_DURATION: Record<SceneType, number> = {
  adopt: BASE_DURATION.adopt * PACE,
  medicine: BASE_DURATION.medicine * PACE,
  heal: BASE_DURATION.heal * PACE,
  bed: BASE_DURATION.bed * PACE,
  cube: BASE_DURATION.cube * PACE,
};

/**
 * Главный момент сцены, мс: тут звучит звук события. «Новый друг» — зверёк у груди Майи и выздоровел,
 * «Лекарство» — таблетка долетела до значка аптечки, «Лечение» — зверёк встаёт здоровым,
 * «Лежанка» — Майя взбила подушку, над лежанкой сердечки; «Волшебный куб» — куб загорается.
 */
export const SCENE_CUE: Record<SceneType, number> = {
  adopt: 2800 * PACE,
  medicine: 3900 * PACE,
  heal: 3100 * PACE,
  bed: PRIZE_HEARTS * PACE,
  cube: PRIZE_HEARTS * PACE,
};

export const STAGE = { width: 640, height: 400 };
export const GROUND = 352;
/** Масштаб хомяка в сцене. */
export const ANIMAL_SCALE = 0.5;

export type MayaFaceKind = 'smile' | 'joy' | 'worry';

export interface SceneFrame {
  /**
   * Масштаб рисунка зверька 200×200 на траве: ANIMAL_SCALE × размер вида. На руках у Майи зверёк
   * крупнее хомяка во столько же раз, во сколько animalScale больше ANIMAL_SCALE.
   */
  animalScale: number;
  maya: {
    /** Где стоит Майя (ноги) по горизонтали; по вертикали — на GROUND. */
    x: number;
    rig: MayaRig;
    face: MayaFaceKind;
    /** Таблетка в руке. */
    pill: boolean;
    /**
     * Что на руках: где середина зверька (клубка) или приза (PRIZE_SHAPE.grip), в координатах корпуса Майи
     * (до наклона). null — руки пустые.
     */
    held: { x: number; y: number } | null;
    /** На руках приз, а не зверёк. */
    carries: PrizeKind | null;
    /** Зверёк на руках ещё больной. */
    heldSick: boolean;
  };
  /**
   * Сумрачный дождливый вечер вместо ясного дня. clear — насколько распогодилось (0 — дождь и тучи,
   * 1 — дождя нет, видны луна и звёзды), fall — сколько мс уже идёт дождь (от него — где сейчас капли).
   */
  evening: { clear: number; fall: number } | null;
  /**
   * Приз на траве: x — середина, дно на GROUND, масштаб — PRIZE_SCALE. squish — насколько его примяли
   * ладонью (0..1): чуть ниже и шире. lit — куб загорелся.
   */
  prize: { kind: PrizeKind; x: number; squish: number; lit: boolean } | null;
  /**
   * Зверёк на траве (null — его нет или он на руках). x — середина, нижний край на GROUND.
   * Лежачий повёрнут мордочкой к Майе (влево), стоящий — как в вольере. hop — подпрыгнул вверх на столько.
   */
  animal: { x: number; pose: 'lie' | 'stand'; sick: boolean; hop: number } | null;
  /** Аптечка на траве: x — середина, lid — насколько открыта (0..1). */
  medkit: { x: number; lid: number } | null;
  /** Таблетка в полёте, в координатах сцены. */
  flyingPill: { x: number; y: number; scale: number; opacity: number } | null;
  /** Ход вспышки (0..1) вокруг точки. */
  sparkles: { x: number; y: number; k: number } | null;
  hearts: { x: number; y: number; k: number } | null;
  /** «Редкий!»: ход появления звёздочки 0..1. */
  star: { x: number; y: number; k: number } | null;
  /** Значок аптечки в углу и «+1»: ход появления 0..1. */
  plusOne: { x: number; y: number; k: number } | null;
}

export interface SceneOptions {
  /** Редкая раскраска: в сцене «Новый друг» звёздочка и «Редкий!». */
  rare?: boolean;
  /** Вид зверька: от него размер и точки рисунка. По умолчанию — хомяк. */
  species?: SpeciesId;
}

/** Зверёк сцены: масштаб на траве и точки рисунка. */
interface Critter {
  scale: number;
  pts: ArtPoints;
}

/** Кадр сцены в момент t (мс с начала). t за пределами сцены — первый или последний кадр. */
export function sceneFrame(type: SceneType, t: number, options: SceneOptions = {}): SceneFrame {
  const time = Math.min(Math.max(t / PACE, 0), BASE_DURATION[type]);
  const species = options.species ?? 'hamster';
  const c: Critter = { scale: ANIMAL_SCALE * speciesSize(species), pts: ART_POINTS[species] };
  if (type === 'adopt') return adopt(time, options.rare ?? false, c);
  if (type === 'medicine') return medicine(time, c);
  if (type === 'bed' || type === 'cube') return prize(type, time);
  return heal(time, c);
}

// --- Сцены ---

/** Откуда входит Майя и сколько идёт: целое число шагов, чтобы шаг закончился ровно на месте. */
const START_X = -90;
const STEP_MS = 280;
const WALK_MS = STEP_MS * 5;
const SETTLE_MS = 180;

const ANIMAL_X = 452;
const MEDKIT_X = 470;

/**
 * Новый друг: сумрачный вечер, дождь, больной зверёк лежит один → Майя входит, наклоняется, поднимает его на руки →
 * у груди он выздоравливает и радуется, дождь стихает (редкий — звёздочка).
 */
function adopt(t: number, rare: boolean, { scale, pts }: Critter): SceneFrame {
  const bendHand = frontHand(RIGS.bend);
  // Руки — у ближнего к Майе края зверька, чтобы колени и кроссовки на него не наезжали.
  // Зверёк крупнее — край дальше от середины.
  const stopX = ANIMAL_X - 14 * (scale / ANIMAL_SCALE) - bendHand.x;
  const PICK = 2250;
  const HUG = 2800;

  let rig = walkRig(t);
  if (t >= WALK_MS + SETTLE_MS) rig = mixRig(RIGS.stand, RIGS.bend, ease(seg(t, 1580, 2080)));
  if (t >= PICK) rig = mixRig(RIGS.bend, RIGS.hold, ease(seg(t, PICK, 2800)));

  let held: SceneFrame['maya']['held'] = null;
  if (t >= PICK) {
    // Зверёк поднимается с травы на руки: от места на траве (в координатах корпуса) к месту у груди.
    // Тело Майи опущено на bodyDrop (присела): точку травы переводим в координаты опущенного тела.
    const ground = toBody({ x: ANIMAL_X - stopX, y: -(pts.lieBottom - pts.lieCenter.y) * scale - bodyDrop(rig) + rig.lift }, rig.bend);
    const k = ease(seg(t, PICK, 2800));
    held = { x: ground.x + (HOLD_SPOT.x - ground.x) * k, y: ground.y + (HOLD_SPOT.y - ground.y) * k };
  }

  return {
    ...EMPTY,
    animalScale: scale,
    maya: { x: walkX(t, stopX), rig, face: t >= HUG ? 'joy' : 'worry', pill: false, held, carries: null, heldSick: held !== null && t < HUG },
    evening: { clear: ease(seg(t, PICK, 3400)), fall: t * PACE },
    animal: t < PICK ? { x: ANIMAL_X, pose: 'lie', sick: true, hop: 0 } : null,
    sparkles: t >= HUG && t < 3500 ? { x: stopX + HOLD_SPOT.x, y: GROUND + HOLD_SPOT.y, k: seg(t, HUG, 3500) } : null,
    hearts: t >= 2800 ? { x: stopX + HOLD_SPOT.x + 62, y: GROUND + HOLD_SPOT.y - 20, k: seg(t, 2800, 4200) } : null,
    star: rare && t >= 2650 ? { x: stopX + 92, y: 70, k: seg(t, 2650, 3100) } : null,
  };
}

/** Лекарство: Майя подходит к аптечке, открывает её, достаёт таблетку, показывает → таблетка улетает в угол, +1. */
function medicine(t: number, { scale }: Critter): SceneFrame {
  const reachHand = frontHand(RIGS.reach);
  const stopX = MEDKIT_X - 16 - reachHand.x;
  // Рука ныряет в аптечку: чуть ниже, чем просто тянется.
  const dip = mixRig(RIGS.reach, RIGS.bend, 0.45);

  let rig = walkRig(t);
  if (t >= WALK_MS + SETTLE_MS) rig = mixRig(RIGS.stand, RIGS.reach, ease(seg(t, 1580, 2000)));
  if (t >= 2350) rig = mixRig(RIGS.reach, dip, Math.sin(Math.PI * seg(t, 2350, 2650)));
  if (t >= 2650) rig = mixRig(RIGS.reach, RIGS.give, ease(seg(t, 2650, 3100)));

  const FLY = 3450;
  const pillInHand = t >= 2500 && t < FLY;
  // Значок — под кнопкой аптечки на главном экране (левый верхний угол панели заданий):
  // на планшете 1280×800 её середина приходится на x ≈ 564 сцены, чуть выше верхнего края поп-апа.
  const badge = { x: STAGE.width - 76, y: 50 };
  let flyingPill: SceneFrame['flyingPill'] = null;
  if (t >= FLY) {
    const from = handOnStage(stopX, RIGS.give);
    const k = ease(seg(t, FLY, 4000));
    // Дугой вверх: к прямой добавляется горб.
    flyingPill = {
      x: from.x + (badge.x - from.x) * k,
      y: from.y + (badge.y - from.y) * k - Math.sin(Math.PI * k) * 60,
      scale: 1 - 0.4 * k,
      opacity: k < 1 ? 1 : 0,
    };
  }

  return {
    ...EMPTY,
    animalScale: scale,
    maya: { x: walkX(t, stopX), rig, face: t >= 2700 ? 'joy' : 'smile', pill: pillInHand, held: null, carries: null, heldSick: false },
    medkit: { x: MEDKIT_X, lid: ease(seg(t, 2000, 2350)) },
    flyingPill,
    plusOne: t >= 3900 ? { ...badge, k: seg(t, 3900, 4250) } : null,
  };
}

/** Лечение: больной зверёк лежит → Майя подходит с таблеткой, наклоняется, даёт её → искорки → зверёк встаёт здоровым. */
function heal(t: number, { scale, pts }: Critter): SceneFrame {
  const bendHand = frontHand(RIGS.bend);
  const nose = { x: ANIMAL_X - (pts.lieNose.x - 100) * scale, y: GROUND - (pts.lieBottom - pts.lieNose.y) * scale };
  const stopX = nose.x - 10 - bendHand.x;

  let rig = walkRig(t);
  if (t >= WALK_MS + SETTLE_MS) rig = mixRig(RIGS.stand, RIGS.bend, ease(seg(t, 1580, 2080)));
  if (t >= 2650) rig = mixRig(RIGS.bend, RIGS.stand, ease(seg(t, 2650, 3150)));

  const GIVE = 2080;
  let flyingPill: SceneFrame['flyingPill'] = null;
  if (t >= GIVE && t < 2330) {
    const from = handOnStage(stopX, RIGS.bend);
    const k = ease(seg(t, GIVE, 2330));
    flyingPill = { x: from.x + (nose.x - from.x) * k, y: from.y + (nose.y - from.y) * k, scale: 1 - 0.5 * k, opacity: 1 - 0.6 * k };
  }

  const STAND_UP = 3100;
  const standing = t >= STAND_UP;
  const hop = standing && t < 3450 ? Math.sin(Math.PI * seg(t, STAND_UP, 3450)) * 26 : 0;
  const center = { x: ANIMAL_X, y: GROUND - 60 * scale };

  return {
    ...EMPTY,
    animalScale: scale,
    maya: { x: walkX(t, stopX), rig, face: t >= 2800 ? 'joy' : 'smile', pill: t < GIVE, held: null, carries: null, heldSick: false },
    animal: { x: ANIMAL_X, pose: standing ? 'stand' : 'lie', sick: t < 2700, hop },
    flyingPill,
    sparkles: t >= 2330 && t < 3100 ? { ...center, k: seg(t, 2330, 3100) } : null,
    hearts: t >= 3450 ? { x: ANIMAL_X, y: GROUND - pts.standBottom * scale - 20, k: seg(t, 3450, BASE_DURATION.heal) } : null,
  };
}

/**
 * Масштаб приза в сцене (он в единицах рисунка хомяка, BED и CUBE в src/art/points.ts). Зверька в сцене нет,
 * поэтому приз чуть крупнее, чем был бы рядом с хомяком: он здесь главный.
 */
export const PRIZE_SCALE = ANIMAL_SCALE * 1.2;
/**
 * Размеры приза, в его единицах: half — полуширина, base — дно, grip — за какую точку его несут,
 * center — вокруг чего искорки.
 */
export const PRIZE_SHAPE: Record<PrizeKind, { half: number; base: number; grip: { x: number; y: number }; center: { x: number; y: number } }> = {
  bed: { half: BED.right, base: BED.base, grip: BED.sideCenter, center: BED.center },
  cube: { half: CUBE.right, base: CUBE.base, grip: CUBE.center, center: CUBE.center },
};
/** Где Майя несёт приз (точку grip), в координатах корпуса: перед собой, чуть ниже груди. */
export const CARRY_SPOT = { x: 62, y: -146 };
const PRIZE_X = 452;

/**
 * Приз: Майя входит с ним в руках → наклоняется и ставит на траву → дважды хлопает по нему ладонью
 * (у лежанки проминается подушка) → выпрямляется и радуется, над призом искорки и сердечки; куб загорается.
 */
function prize(kind: PrizeKind, t: number): SceneFrame {
  const shape = PRIZE_SHAPE[kind];
  // Носки кроссовок — перед левым краем приза, ладонь — над его левой половиной.
  const stopX = PRIZE_X - shape.half * PRIZE_SCALE - 46;
  const PUT = 2180;
  const PAT_END = 2900;

  // Идёт как обычно, но руки держат приз.
  const walking = walkRig(t);
  let rig: MayaRig = { ...walking, head: RIGS.hold.head, backArm: RIGS.hold.backArm, frontArm: RIGS.hold.frontArm };
  if (t >= WALK_MS + SETTLE_MS) rig = mixRig(RIGS.hold, RIGS.bend, ease(seg(t, WALK_MS + SETTLE_MS, PUT)));
  let squish = 0;
  if (t >= PUT) {
    // Две примашки: ладонь поднимается и опускается на подушку, подушка проминается.
    const u = seg(t, PUT, PAT_END);
    const up = Math.sin(Math.PI * 2 * u) ** 2;
    rig = { ...RIGS.bend, frontArm: { ...RIGS.bend.frontArm, shoulder: RIGS.bend.frontArm.shoulder - 16 * up } };
    squish = Math.max(0, 1 - Math.abs(u - 0.5) / 0.14) + Math.max(0, 1 - Math.abs(u - 1) / 0.14);
  }
  if (t >= PAT_END) rig = mixRig(RIGS.bend, RIGS.stand, ease(seg(t, PAT_END, 3400)));

  let held: SceneFrame['maya']['held'] = null;
  if (t < PUT) {
    held = CARRY_SPOT;
    const start = WALK_MS + SETTLE_MS;
    if (t >= start) {
      // Приз опускается от груди к траве — туда, где встанет: в координатах опущенного и наклонённого корпуса.
      const ground = toBody({ x: PRIZE_X - stopX, y: -(shape.base - shape.grip.y) * PRIZE_SCALE - bodyDrop(rig) + rig.lift }, rig.bend);
      const k = ease(seg(t, start, PUT));
      held = { x: CARRY_SPOT.x + (ground.x - CARRY_SPOT.x) * k, y: CARRY_SPOT.y + (ground.y - CARRY_SPOT.y) * k };
    }
  }

  const center = { x: PRIZE_X, y: GROUND - (shape.base - shape.center.y) * PRIZE_SCALE };
  return {
    ...EMPTY,
    animalScale: ANIMAL_SCALE,
    maya: { x: walkX(t, stopX), rig, face: t >= 3100 ? 'joy' : 'smile', pill: false, held, carries: held && kind, heldSick: false },
    prize: t >= PUT ? { kind, x: PRIZE_X, squish, lit: kind === 'cube' && t >= PRIZE_HEARTS } : null,
    sparkles: t >= 3000 && t < 3800 ? { ...center, k: seg(t, 3000, 3800) } : null,
    hearts: t >= PRIZE_HEARTS ? { x: PRIZE_X, y: center.y - 30, k: seg(t, PRIZE_HEARTS, BASE_DURATION[kind]) } : null,
  };
}

// --- Помощники ---

const EMPTY: Omit<SceneFrame, 'maya' | 'animalScale'> = {
  evening: null,
  prize: null,
  animal: null,
  medkit: null,
  flyingPill: null,
  sparkles: null,
  hearts: null,
  star: null,
  plusOne: null,
};

/** Доля пройденного отрезка [a, b]: 0 до начала, 1 после конца. */
export function seg(t: number, a: number, b: number): number {
  return Math.min(Math.max((t - a) / (b - a), 0), 1);
}

/** Плавно разогнаться и плавно остановиться. */
export function ease(k: number): number {
  return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
}

/** Где Майя: идёт равномерно от START_X до stopX, потом стоит. */
function walkX(t: number, stopX: number): number {
  return START_X + (stopX - START_X) * seg(t, 0, WALK_MS);
}

/** Поза на ходу: кадры шага сменяют друг друга плавно, на каждом шаге Майя чуть подпрыгивает; потом встаёт. */
function walkRig(t: number): MayaRig {
  const step = (Math.min(t, WALK_MS) / STEP_MS) * Math.PI;
  const walking = mixRig(RIGS.walk1, RIGS.walk2, (1 - Math.cos(step)) / 2);
  walking.lift = Math.abs(Math.sin(step)) * 5;
  if (t <= WALK_MS) return walking;
  return mixRig(walking, RIGS.stand, ease(seg(t, WALK_MS, WALK_MS + SETTLE_MS)));
}

/** Точку в координатах рисунка Майи перевести в координаты корпуса (до наклона вокруг бёдер). */
function toBody(p: { x: number; y: number }, bend: number): { x: number; y: number } {
  const b = (-bend * Math.PI) / 180;
  const dy = p.y - HIP_Y;
  return { x: p.x * Math.cos(b) - dy * Math.sin(b), y: p.x * Math.sin(b) + dy * Math.cos(b) + HIP_Y };
}

/** Кисть ближней руки в координатах сцены. */
function handOnStage(mayaX: number, rig: MayaRig): { x: number; y: number } {
  const h = frontHand(rig);
  return { x: mayaX + h.x, y: GROUND + h.y };
}
