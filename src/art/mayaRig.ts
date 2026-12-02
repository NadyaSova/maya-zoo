// Скелет Майи: поза — набор углов. Без Preact и SVG, чтобы сцены (src/ui/sceneTimeline.ts) и тесты
// могли смешивать позы для плавных переходов. Рисунок — src/art/maya.tsx.
//
// Майя смотрит вправо. Углы в градусах:
// - bend — наклон корпуса вперёд вокруг бёдер;
// - руки: shoulder — плечо от «висит вдоль тела» вперёд (90 — под прямым углом к телу),
//   elbow — сгиб в локте вперёд относительно плеча. Рука считается от корпуса: когда Майя наклонилась
//   на 50°, рука с shoulder = 50 висит отвесно вниз;
// - ноги: от «прямо вниз» вперёд (шаг вперёд — плюс, назад — минус).

export type MayaPose = 'stand' | 'walk1' | 'walk2' | 'bend' | 'hold' | 'reach' | 'give';

export const MAYA_POSES: readonly MayaPose[] = ['stand', 'walk1', 'walk2', 'bend', 'hold', 'reach', 'give'];

export interface Arm {
  shoulder: number;
  elbow: number;
}

/** Нога: hip — бедро от «прямо вниз» вперёд, knee — сгиб в колене (голень уходит назад). */
export interface Leg {
  hip: number;
  knee: number;
}

export interface MayaRig {
  bend: number;
  /** Наклон головы вперёд, сверх наклона корпуса. */
  head: number;
  /** Дальняя рука (за телом) и ближняя (перед телом). */
  backArm: Arm;
  frontArm: Arm;
  backLeg: Leg;
  frontLeg: Leg;
  /** Подъём всего тела (подпрыгивает на ходу), вверх — плюс. Присесть не нужно: тело само опускается так, чтобы нога доставала до земли. */
  lift: number;
}

const STRAIGHT: Leg = { hip: 3, knee: 0 };
const STRAIGHT_BACK: Leg = { hip: -3, knee: 0 };

export const RIGS: Record<MayaPose, MayaRig> = {
  stand: { bend: 0, head: 0, backArm: { shoulder: 6, elbow: 8 }, frontArm: { shoulder: -4, elbow: 10 }, backLeg: STRAIGHT_BACK, frontLeg: STRAIGHT, lift: 0 },
  // Два кадра шага: ноги и руки идут навстречу друг другу, задняя нога чуть согнута.
  walk1: {
    bend: 3,
    head: 0,
    backArm: { shoulder: -20, elbow: 12 },
    frontArm: { shoulder: 28, elbow: 24 },
    backLeg: { hip: 22, knee: 4 },
    frontLeg: { hip: -16, knee: 22 },
    lift: 0,
  },
  walk2: {
    bend: 3,
    head: 0,
    backArm: { shoulder: 28, elbow: 24 },
    frontArm: { shoulder: -20, elbow: 12 },
    backLeg: { hip: -16, knee: 22 },
    frontLeg: { hip: 22, knee: 4 },
    lift: 0,
  },
  // Присела и наклонилась: колени вперёд, корпус вперёд, обе руки тянутся к земле.
  bend: {
    bend: 44,
    head: 4,
    backArm: { shoulder: 58, elbow: 6 },
    frontArm: { shoulder: 64, elbow: 6 },
    backLeg: { hip: 62, knee: 112 },
    frontLeg: { hip: 76, knee: 122 },
    lift: 0,
  },
  // Держит зверька на руках у груди: ближняя рука поперёк, под зверьком.
  hold: { bend: 0, head: 10, backArm: { shoulder: 24, elbow: 100 }, frontArm: { shoulder: 4, elbow: 92 }, backLeg: STRAIGHT_BACK, frontLeg: STRAIGHT, lift: 0 },
  // Тянется в аптечку: чуть присела и наклонилась, ближняя рука вытянута вперёд и вниз.
  reach: {
    bend: 34,
    head: 6,
    backArm: { shoulder: 40, elbow: 8 },
    frontArm: { shoulder: 64, elbow: 4 },
    backLeg: { hip: 16, knee: 28 },
    frontLeg: { hip: 26, knee: 34 },
    lift: 0,
  },
  // Протягивает таблетку: ближняя рука вперёд, на уровне груди.
  give: { bend: 6, head: 4, backArm: { shoulder: 14, elbow: 10 }, frontArm: { shoulder: 84, elbow: 18 }, backLeg: STRAIGHT_BACK, frontLeg: STRAIGHT, lift: 0 },
};

/** Смешать две позы: t = 0 → a, t = 1 → b. */
export function mixRig(a: MayaRig, b: MayaRig, t: number): MayaRig {
  const m = (x: number, y: number) => x + (y - x) * t;
  const arm = (x: Arm, y: Arm): Arm => ({ shoulder: m(x.shoulder, y.shoulder), elbow: m(x.elbow, y.elbow) });
  const leg = (x: Leg, y: Leg): Leg => ({ hip: m(x.hip, y.hip), knee: m(x.knee, y.knee) });
  return {
    bend: m(a.bend, b.bend),
    head: m(a.head, b.head),
    backArm: arm(a.backArm, b.backArm),
    frontArm: arm(a.frontArm, b.frontArm),
    backLeg: leg(a.backLeg, b.backLeg),
    frontLeg: leg(a.frontLeg, b.frontLeg),
    lift: m(a.lift, b.lift),
  };
}

// Размеры скелета (в координатах рисунка: ноги на y = 0, середина x = 0). Нужны и рисунку, и сценам —
// узнать, где окажется кисть.
export const HIP_Y = -92;
/** Щиколотка прямой ноги; ниже — кроссовок. Бедро и голень одной длины. */
export const ANKLE_Y = -12;
export const THIGH = (ANKLE_Y - HIP_Y) / 2;
export const SHIN = THIGH;
export const SHOULDER_Y = -174;
export const BACK_SHOULDER_X = 4;
export const FRONT_SHOULDER_X = 0;
export const UPPER_ARM = 36;
export const FOREARM = 34;
/** Предмет в кисти — на столько дальше запястья по предплечью. */
export const ITEM_OFFSET = 6;
/** Где у позы hold лежит зверёк на руках (середина клубка), в координатах рисунка. */
export const HOLD_SPOT = { x: 44, y: -160 };
/** Масштаб зверька на руках (рисунок зверька — 200×200). */
export const HOLD_SCALE = 0.56;

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * На сколько опустить тело, чтобы согнутые ноги доставали до земли: по ноге, которая ниже.
 * Прямые ноги — 0, присела — около 40.
 */
export function bodyDrop(rig: MayaRig): number {
  const reach = (l: Leg) => THIGH * Math.cos(rad(l.hip)) + SHIN * Math.cos(rad(l.hip - l.knee));
  return ANKLE_Y - HIP_Y - Math.max(reach(rig.backLeg), reach(rig.frontLeg));
}

/** Где предмет в ближней руке (чуть дальше запястья, как его рисует src/art/maya.tsx), в координатах рисунка Майи. */
export function frontHand(rig: MayaRig): { x: number; y: number } {
  // Плечо поворачивается вместе с корпусом вокруг бёдер.
  const b = rad(rig.bend);
  const sx = FRONT_SHOULDER_X;
  const sy = SHOULDER_Y - HIP_Y;
  const shoulderX = sx * Math.cos(b) - sy * Math.sin(b);
  const shoulderY = sx * Math.sin(b) + sy * Math.cos(b) + HIP_Y;
  // Рука вдоль корпуса смотрит назад-вниз на угол наклона; угол плеча отсчитывается от неё.
  const a1 = rad(rig.frontArm.shoulder - rig.bend);
  const a2 = rad(rig.frontArm.shoulder - rig.bend + rig.frontArm.elbow);
  const handX = shoulderX + UPPER_ARM * Math.sin(a1) + (FOREARM + ITEM_OFFSET) * Math.sin(a2);
  const handY = shoulderY + UPPER_ARM * Math.cos(a1) + (FOREARM + ITEM_OFFSET) * Math.cos(a2);
  return { x: handX, y: handY + bodyDrop(rig) - rig.lift };
}
