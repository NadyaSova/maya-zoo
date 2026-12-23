import { describe, expect, it } from 'vitest';
import { HIP_Y, HOLD_SPOT, RIGS, bodyDrop, frontHand, mixRig, type MayaRig } from '../art/mayaRig';
import { ART_POINTS } from '../art/points';
import { findSpecies, SPECIES, type SpeciesId } from '../config/species';
import { ANIMAL_SCALE, GROUND, SCENE_CUE, SCENE_DURATION, SCENE_TYPES, STAGE, sceneFrame, type SceneFrame, type SceneType } from './sceneTimeline';

/** Все кадры сцены через каждые step мс, включая последний. */
function frames(type: SceneType, step = 10, rare = false): { t: number; f: SceneFrame }[] {
  const out: { t: number; f: SceneFrame }[] = [];
  for (let t = 0; t <= SCENE_DURATION[type]; t += step) out.push({ t, f: sceneFrame(type, t, { rare }) });
  return out;
}

/** Где предмет в руке Майи, в координатах сцены. */
function handOnStage(f: SceneFrame): { x: number; y: number } {
  const h = frontHand(f.maya.rig);
  return { x: f.maya.x + h.x, y: GROUND + h.y };
}

/** Где зверёк на руках (середина клубка), в координатах сцены. */
function heldOnStage(f: SceneFrame): { x: number; y: number } {
  const held = f.maya.held!;
  const b = (f.maya.rig.bend * Math.PI) / 180;
  const dy = held.y - HIP_Y;
  const x = held.x * Math.cos(b) - dy * Math.sin(b);
  const y = held.x * Math.sin(b) + dy * Math.cos(b) + HIP_Y;
  return { x: f.maya.x + x, y: GROUND + y + bodyDrop(f.maya.rig) - f.maya.rig.lift };
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('сцены: общее', () => {
  it.each(SCENE_TYPES)('%s длится 5–7 секунд (SPEC.md)', (type) => {
    expect(SCENE_DURATION[type]).toBeGreaterThanOrEqual(5000);
    expect(SCENE_DURATION[type]).toBeLessThanOrEqual(7000);
  });

  it.each(SCENE_TYPES)('%s: звук события звучит посреди сцены, а не в самом конце', (type) => {
    expect(SCENE_CUE[type]).toBeGreaterThan(SCENE_DURATION[type] / 3);
    expect(SCENE_CUE[type]).toBeLessThan(SCENE_DURATION[type] - 500);
  });

  it('звук совпадает с событием: зверёк у груди, «+1» у аптечки, зверёк встал', () => {
    expect(sceneFrame('adopt', SCENE_CUE.adopt).hearts).not.toBeNull();
    expect(sceneFrame('adopt', SCENE_CUE.adopt - 20).hearts).toBeNull();
    expect(sceneFrame('medicine', SCENE_CUE.medicine).plusOne).not.toBeNull();
    expect(sceneFrame('medicine', SCENE_CUE.medicine - 20).plusOne).toBeNull();
    expect(sceneFrame('heal', SCENE_CUE.heal).animal?.pose).toBe('stand');
    expect(sceneFrame('heal', SCENE_CUE.heal - 20).animal?.pose).toBe('lie');
  });

  it.each(SCENE_TYPES)('%s: время до начала — первый кадр, после конца — последний (нажатие проматывает к нему)', (type) => {
    expect(sceneFrame(type, -500)).toEqual(sceneFrame(type, 0));
    expect(sceneFrame(type, SCENE_DURATION[type] + 10_000)).toEqual(sceneFrame(type, SCENE_DURATION[type]));
  });

  it.each(SCENE_TYPES)('%s: Майя входит из-за левого края и останавливается на сцене', (type) => {
    expect(sceneFrame(type, 0).maya.x).toBeLessThan(-60);
    const end = sceneFrame(type, SCENE_DURATION[type]).maya.x;
    expect(end).toBeGreaterThan(60);
    expect(end).toBeLessThan(STAGE.width - 60);
  });

  it.each(SCENE_TYPES)('%s: Майя двигается плавно, без скачков', (type) => {
    const all = frames(type);
    const keys = (r: MayaRig) => [r.bend, r.head, r.backArm.shoulder, r.backArm.elbow, r.frontArm.shoulder, r.frontArm.elbow, r.backLeg.hip, r.backLeg.knee, r.frontLeg.hip, r.frontLeg.knee];
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1]!.f.maya;
      const b = all[i]!.f.maya;
      expect(Math.abs(b.x - a.x), `x в ${all[i]!.t} мс`).toBeLessThan(4);
      const ka = keys(a.rig);
      // Самое быстрое — колени, когда Майя приседает: 120° за полсекунды.
      keys(b.rig).forEach((v, j) => expect(Math.abs(v - ka[j]!), `угол ${j} в ${all[i]!.t} мс`).toBeLessThan(6));
      expect(Math.abs(bodyDrop(b.rig) - bodyDrop(a.rig)), `приседание в ${all[i]!.t} мс`).toBeLessThan(3);
    }
  });

  it.each(SCENE_TYPES)('%s: таблетка, выпущенная из руки, начинает полёт там, где была рука', (type) => {
    const all = frames(type);
    for (let i = 1; i < all.length; i++) {
      const prev = all[i - 1]!.f;
      const cur = all[i]!.f;
      if (prev.maya.pill && !cur.maya.pill && cur.flyingPill) {
        expect(dist(handOnStage(prev), cur.flyingPill)).toBeLessThan(6);
      }
    }
  });
});

describe('сцена «Новый друг»', () => {
  it('зверёк лежит на траве, пока Майя его не поднимет, потом — у неё на руках', () => {
    const start = sceneFrame('adopt', 0);
    expect(start.animal).toEqual({ x: expect.any(Number), pose: 'lie', sick: true, hop: 0 });
    expect(start.maya.held).toBeNull();

    const end = sceneFrame('adopt', SCENE_DURATION.adopt);
    expect(end.animal).toBeNull();
    expect(end.maya.held).toEqual(HOLD_SPOT);
    expect(end.maya.rig).toEqual(RIGS.hold);
    expect(end.maya.face).toBe('joy');
  });

  it('больной, пока Майя не прижмёт его к груди; потом здоровый, и дождь кончается', () => {
    expect(sceneFrame('adopt', 0).evening?.clear).toBe(0);
    const before = sceneFrame('adopt', SCENE_CUE.adopt - 20).maya;
    expect(before.held).not.toBeNull();
    expect(before.heldSick).toBe(true);
    expect(before.face).toBe('worry');
    const hug = sceneFrame('adopt', SCENE_CUE.adopt);
    expect(hug.maya.heldSick).toBe(false);
    expect(hug.sparkles).not.toBeNull();
    const end = sceneFrame('adopt', SCENE_DURATION.adopt);
    expect(end.maya.heldSick).toBe(false);
    expect(end.evening?.clear).toBe(1);
  });

  it('Майя поднимает зверька с того места, где он лежал, — без скачка', () => {
    const all = frames('adopt');
    const i = all.findIndex(({ f }) => f.maya.held);
    const lying = all[i - 1]!.f.animal!;
    const lyingCenter = { x: lying.x, y: GROUND - (162 - 123) * ANIMAL_SCALE };
    expect(dist(heldOnStage(all[i]!.f), lyingCenter)).toBeLessThan(2);
    // Дальше зверёк едет к груди плавно.
    for (let j = i + 1; j < all.length; j++) {
      expect(dist(heldOnStage(all[j]!.f), heldOnStage(all[j - 1]!.f))).toBeLessThan(6);
    }
  });

  it('Майя присела так, что руки у зверька', () => {
    const all = frames('adopt');
    const i = all.findIndex(({ f }) => f.maya.held);
    const before = all[i - 1]!.f;
    const hand = handOnStage(before);
    expect(Math.abs(hand.x - before.animal!.x)).toBeLessThan(30);
    expect(GROUND - hand.y).toBeLessThan(50);
  });

  it('звёздочка «Редкий!» — только у редкой раскраски', () => {
    const t = SCENE_DURATION.adopt;
    expect(sceneFrame('adopt', t, { rare: true }).star).not.toBeNull();
    expect(sceneFrame('adopt', t, { rare: false }).star).toBeNull();
    expect(sceneFrame('adopt', t).star).toBeNull();
    expect(frames('adopt', 50).some(({ f }) => f.star)).toBe(false);
  });
});

describe('сцена «Лекарство»', () => {
  it('аптечка сначала закрыта, в конце открыта; таблетка улетела в угол, +1', () => {
    const start = sceneFrame('medicine', 0);
    expect(start.medkit?.lid).toBe(0);
    expect(start.animal).toBeNull();
    const end = sceneFrame('medicine', SCENE_DURATION.medicine);
    expect(end.medkit?.lid).toBe(1);
    expect(end.maya.pill).toBe(false);
    expect(end.plusOne?.k).toBe(1);
  });

  it('Майя достаёт таблетку, когда аптечка уже открыта, и рука при этом над аптечкой', () => {
    const all = frames('medicine');
    const i = all.findIndex(({ f }) => f.maya.pill);
    const f = all[i]!.f;
    expect(f.medkit!.lid).toBe(1);
    const hand = handOnStage(f);
    expect(Math.abs(hand.x - f.medkit!.x)).toBeLessThan(50);
    expect(GROUND - hand.y).toBeLessThan(100);
  });
});

describe('сцена «Лечение»', () => {
  it('больной зверёк лежит → в конце стоит здоровым', () => {
    const start = sceneFrame('heal', 0);
    expect(start.animal).toMatchObject({ pose: 'lie', sick: true });
    expect(start.maya.pill).toBe(true);
    const end = sceneFrame('heal', SCENE_DURATION.heal);
    expect(end.animal).toMatchObject({ pose: 'stand', sick: false, hop: 0 });
    expect(end.maya.pill).toBe(false);
  });

  it('зверёк выздоравливает после таблетки, под искорками, и встаёт уже здоровым', () => {
    const all = frames('heal');
    const swallowed = all.findIndex(({ f }) => f.flyingPill) + all.filter(({ f }) => f.flyingPill).length;
    const healed = all.findIndex(({ f }) => f.animal && !f.animal.sick);
    const stood = all.findIndex(({ f }) => f.animal?.pose === 'stand');
    expect(healed).toBeGreaterThan(swallowed);
    expect(all[healed]!.f.sparkles).not.toBeNull();
    expect(stood).toBeGreaterThan(healed);
  });
});

describe('виды разного размера (src/config/species.ts, src/art/points.ts)', () => {
  const speciesFrames = (type: SceneType, species: SpeciesId) => {
    const out: SceneFrame[] = [];
    for (let t = 0; t <= SCENE_DURATION[type]; t += 10) out.push(sceneFrame(type, t, { species }));
    return out;
  };

  it.each(SPECIES.map((s) => s.id))('%s: масштаб на траве — ANIMAL_SCALE × размер вида', (species) => {
    expect(sceneFrame('adopt', 0, { species }).animalScale).toBeCloseTo(ANIMAL_SCALE * findSpecies(species)!.size);
  });

  it.each(SPECIES.map((s) => s.id))('%s: Майя поднимает зверька с того места, где он лежал', (species) => {
    const all = speciesFrames('adopt', species);
    const i = all.findIndex((f) => f.maya.held);
    const lying = all[i - 1]!;
    const pts = ART_POINTS[species];
    const center = { x: lying.animal!.x, y: GROUND - (pts.lieBottom - pts.lieCenter.y) * lying.animalScale };
    expect(dist(heldOnStage(all[i]!), center)).toBeLessThan(2);
    expect(Math.abs(handOnStage(lying).x - lying.animal!.x)).toBeLessThan(30 * (lying.animalScale / ANIMAL_SCALE));
  });

  it.each(SPECIES.map((s) => s.id))('%s: таблетка долетает до носа лежачего', (species) => {
    const all = speciesFrames('heal', species);
    const last = all.filter((f) => f.flyingPill).at(-1)!;
    const pts = ART_POINTS[species];
    const nose = { x: last.animal!.x - (pts.lieNose.x - 100) * last.animalScale, y: GROUND - (pts.lieBottom - pts.lieNose.y) * last.animalScale };
    expect(dist(last.flyingPill!, nose)).toBeLessThan(4);
  });
});

describe('скелет Майи', () => {
  it('смешение поз: 0 — первая, 1 — вторая', () => {
    expect(mixRig(RIGS.stand, RIGS.bend, 0)).toEqual(RIGS.stand);
    expect(mixRig(RIGS.stand, RIGS.bend, 1)).toEqual(RIGS.bend);
  });

  it('стоя ноги прямые, присев — тело опускается так, что ноги на земле', () => {
    expect(bodyDrop(RIGS.stand)).toBeLessThan(0.5);
    expect(bodyDrop(RIGS.hold)).toBeLessThan(0.5);
    expect(bodyDrop(RIGS.bend)).toBeGreaterThan(30);
    expect(bodyDrop(RIGS.bend)).toBeLessThan(50);
  });

  it('стоя рука висит вдоль тела, протянутая — впереди на уровне груди', () => {
    const hang = frontHand(RIGS.stand);
    expect(Math.abs(hang.x)).toBeLessThan(25);
    expect(hang.y).toBeGreaterThan(-110);
    const give = frontHand(RIGS.give);
    expect(give.x).toBeGreaterThan(70);
    expect(give.y).toBeLessThan(-140);
  });
});
