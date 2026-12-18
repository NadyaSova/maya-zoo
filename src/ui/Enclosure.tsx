// Вольер: лужайка и зверьки, которые неспешно бродят вокруг своего дома.
// Дом — сохранённое место зверька (x, y), раздвинутое так, чтобы соседи не налезали друг на друга (ui/layout.ts).
// Прогулки только на экране: в состояние они не записываются, после перезагрузки зверёк снова у дома.
// В режиме прогулки (SPEC.md, «Режим прогулки») нажатие на зверька выбирает его, нажатие на траву —
// новое место: onMove сохраняет его как x, y зверька, дом переезжает туда, и зверёк идёт к нему.
// Лежанки (SPEC.md, «Лежанка»): поставленные стоят на траве, дома и прогулки зверьков их обходят; первая
// непоставленная пульсирует посреди вольера, нажатие на траву ставит её (onPlacePrize). В режиме прогулки
// поставленную лежанку можно выбрать и переставить, как зверька.
// У каждой поставленной лежанки по очереди бывают жильцы: здоровый зверёк приходит, ложится в неё, над ним
// всплывают сердечки, через 20–40 секунд он уходит к дому. Кто где лежит — только на экране, в состоянии не хранится.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { BedBack, BedFront } from '../art/bed';
import type { BedLook } from '../config/prizes';
import { POSES, type Pose } from '../art/common';
import { HeartShape } from '../art/heart';
import { Lawn } from '../art/lawn';
import { ART_POINTS, BED, bedHeartSpot, poseDrop } from '../art/points';
import { speciesGlides, speciesSize } from '../config/species';
import type { Prize, Animal as ZooAnimal } from '../model/types';
import {
  BED_SPOT,
  bedEntry,
  bedRoute,
  bedWay,
  freeWanderTarget,
  HOME_GAP,
  homeRoute,
  isClear,
  layoutAnimals,
  placeIn,
  shareIn,
  type Box,
  type Field,
  type Gap,
  type Point,
  type Spot,
  wayAround,
} from './layout';

/** Скорость прогулки здорового зверька, px/с. */
const SPEED = 36;
/** Больной всё делает в 4 раза реже и медленнее. */
const SICK_SLOW = 4;
/**
 * Сколько места зверёк оставляет до соседей, выбирая, куда пойти: столько же, сколько между домами.
 * Без этого 20 зверьков налезали друг на друга в среднем 2.4 пары, с этим — 0 (сравнивали на review.html).
 */
const WALK_GAP: Gap = HOME_GAP;
/** Сколько зверёк лежит или сидит клубочком после нажатия, прежде чем встать: REST_MIN + до REST_EXTRA секунд. */
const REST_MIN = 6;
const REST_EXTRA = 6;
/** На новое место, куда отвела Майя, зверёк идёт быстрее, чем гуляет: во столько раз. */
const SENT_FASTER = 2;
/** Как часто идущий зверёк пересчитывает порядок наложения по тому месту, где он сейчас, мс. */
const Z_TICK = 100;
/** Слой непоставленной лежанки: над всеми зверьками (их z-index — глубина, меньше высоты вольера), под значками. */
const WAITING_Z = 3000;
/** Сколько жилец лежит в лежанке, с: STAY_MIN + до STAY_EXTRA (считается с той минуты, как лёг). */
const STAY_MIN = 20;
const STAY_EXTRA = 20;
/** Пауза между жильцами одной лежанки, с: PAUSE_MIN + до PAUSE_EXTRA. */
const PAUSE_MIN = 5;
const PAUSE_EXTRA = 10;
/**
 * Только что поставленная (или открытая) лежанка зовёт первого жильца через FIRST_CALL + до FIRST_EXTRA секунд:
 * пусть сначала «плюхнется», а несколько лежанок не живут в такт.
 */
const FIRST_CALL = 2;
const FIRST_EXTRA = 6;
/** Свободных здоровых нет (или ни у кого нет дороги в обход соседей) — лежанка пробует снова через столько секунд. */
const RETRY = 4;
/** У скольких зверьков за раз лежанка проверяет дорогу к себе (поиск дороги — около миллисекунды). */
const ROUTE_TRIES = 8;
/** Не дошёл до лежанки за столько секунд (больной медленный, долгая дорога) — лежанка его отпускает. */
const REACH_MAX = 60;
/** Как часто вольер проверяет, не пора ли жильцу уходить или новому приходить, мс. */
const BED_TICK = 1000;
/** Сердечко над жильцом — раз в HEART_MIN + до HEART_EXTRA секунд. */
const HEART_MIN = 6;
const HEART_EXTRA = 4;
/** Ширина сердечка, в единицах рисунка хомяка (само сердечко — 20, на review.html — ×1.4). */
const HEART_W = 20 * 1.6;
/** Сколько сердечко всплывает и тает, мс. */
const HEART_MS = 3200;

export interface EnclosureProps {
  animals: readonly ZooAnimal[];
  /** Нажатие на зверька. Здоровый ещё и сам подпрыгивает или меняет позу (стоит, лежит, клубочком). */
  onAnimalTap?: (animal: ZooAnimal) => void;
  /** Режим лечения: больные подсвечены и пульсируют, нажимаются целиком; остальное приглушено. */
  healMode?: boolean;
  /**
   * Зверьки, которых пока не видно: новый зверёк, пока идёт сцена «Новый друг». Место в раскладке
   * у них уже есть; когда зверёк перестаёт быть скрытым, он появляется со свечением.
   */
  hiddenIds?: ReadonlySet<string>;
  /** Режим прогулки: зверька можно выбрать и отвести на новое место. В режиме лечения не действует. */
  walkMode?: boolean;
  /** Новое место выбранного зверька: доли 0..1 его поля, как Animal.x, Animal.y (могут выйти за 0..1 — прижать к краю). */
  onMove?: (animal: ZooAnimal, x: number, y: number) => void;
  /** Призы. Скрытые (hiddenIds — идёт сцена «Лежанка») не рисуются и не ждут. */
  prizes?: readonly Prize[];
  /** Лежанку ставят или переставляют: доли 0..1 поля лежанки (layout.bedField; могут выйти за 0..1 — прижать к краю). */
  onPlacePrize?: (prize: Prize, x: number, y: number) => void;
}

const NONE: ReadonlySet<string> = new Set();
const NO_PRIZES: readonly Prize[] = [];

/** Что выбрано в режиме прогулки: зверёк или лежанка. */
type Choice = { kind: 'animal' | 'bed'; id: string };

/** Жилец лежанки: кто, с какого места его позвали и где тогда стояла лежанка. */
interface Stay {
  animalId: string;
  /** Место зверька (x, y), когда его позвали: отвели на новое место в режиме прогулки — уходит. */
  place: string;
  /** Место лежанки, когда его позвали: лежанку переставили — уходит. */
  bedAt: string;
  /** Когда позвали, мс. */
  since: number;
  /** Когда уйдёт, мс; null — ещё идёт к лежанке. */
  until: number | null;
}

const placeOf = (p: { x: number | null; y: number | null }) => `${p.x},${p.y}`;

/**
 * Дорога зверька к лежанке или от неё занята на время пути: точки вдоль неё лежат в spots под ключами
 * «id~номер», и соседи не выбирают там точку прогулки.
 */
const WAY_MARK = '~';
/** Шаг точек занятой дороги, в долях размера хомяка. */
const WAY_MARK_STEP = 0.3;

/**
 * Соседи зверька animalId из spots: все, кроме него самого и его занятой дороги. bed — своя лежанка
 * (точка на подушке): её неподвижного соседа тоже не считать, к ней зверёк идёт (обход — nearBed в layout.ts).
 */
function othersOf(spots: Map<string, Spot>, animalId: string, bed: Point | null): Spot[] {
  return [...spots].flatMap(([id, p]) =>
    id === animalId ||
    id.startsWith(animalId + WAY_MARK) ||
    (bed && id.startsWith('bed:') && Math.hypot(p.x - bed.x, p.y - bed.y) < 1)
      ? []
      : [p],
  );
}

/** На сколько точка зверька (низ квадрата рисунка) ниже его лап: (200 − standBottom) рисунка. size — хомяка, px. */
function liftOf(species: ZooAnimal['species'], size: number): number {
  return ((200 - ART_POINTS[species].standBottom) * size * speciesSize(species)) / 200;
}

/** Может ли жилец оставаться в лежанке (кроме срока): здоров, виден, не отведён, лежанка на месте. */
function stillThere(stay: Stay, bed: Prize, animal: ZooAnimal | undefined, hiddenIds: ReadonlySet<string>): boolean {
  return !!animal && !animal.sick && !hiddenIds.has(animal.id) && placeOf(animal) === stay.place && placeOf(bed) === stay.bedAt;
}

export function Enclosure({
  animals,
  onAnimalTap,
  healMode = false,
  hiddenIds = NONE,
  walkMode = false,
  onMove,
  prizes = NO_PRIZES,
  onPlacePrize,
}: EnclosureProps) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  /** Где стоит или куда идёт каждый зверёк и где стоят лежанки: по этим точкам соседи выбирают, куда пойти. */
  const spots = useRef(new Map<string, Spot>()).current;
  const commanding = walkMode && !healMode;
  const placed = prizes.filter((p) => p.kind === 'bed' && p.x !== null && p.y !== null && !hiddenIds.has(p.id));
  /** Лежанка, которая ждёт, куда её поставят: нажатие на траву ставит её (не в режиме лечения). */
  const waiting = prizes.find((p) => p.kind === 'bed' && p.x === null && !hiddenIds.has(p.id)) ?? null;
  /** Выбранный в режиме прогулки зверёк или лежанка: следующее нажатие на траву отведёт его туда. */
  const [selected, setSelected] = useState<Choice | null>(null);
  useEffect(() => {
    if (!commanding) setSelected(null);
  }, [commanding]);
  const chosen =
    commanding &&
    selected &&
    (selected.kind === 'animal'
      ? animals.some((a) => a.id === selected.id && !hiddenIds.has(a.id))
      : placed.some((p) => p.id === selected.id))
      ? selected
      : null;
  const toggle = (kind: Choice['kind'], id: string) =>
    setSelected((s) => (s?.kind === kind && s.id === id ? null : { kind, id }));

  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setBox((old) => (old && old.w === el.clientWidth && old.h === el.clientHeight ? old : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Раскладка меняется, только когда меняются места, виды или размер вольера (а не, например, болезнь).
  const placesKey = animals.map((a) => `${a.species},${a.x},${a.y}`).join(';');
  const bedsKey = placed.map((p) => `${p.x},${p.y}`).join(';');
  const layout = useMemo(
    () =>
      box
        ? layoutAnimals(
            animals.map((a) => ({ x: a.x, y: a.y, scale: speciesSize(a.species) })),
            box,
            placed.map((p) => ({ x: p.x!, y: p.y! })),
          )
        : null,
    [placesKey, bedsKey, box],
  );
  /** Лежанки как неподвижные соседи: в spots (прогулки их обходят) и у каждого зверька (стоять на них нельзя). */
  // Новый массив — только когда лежанки сдвинулись: иначе каждый зверёк заново заводил бы свою прогулку.
  const bedPointsKey = layout ? layout.beds.map((b) => `${b.x},${b.y}`).join(';') : '';
  const bedSpots = useMemo<Spot[]>(() => (layout ? layout.beds.map((b) => ({ ...b, s: BED_SPOT })) : []), [bedPointsKey]);
  const bedIds = placed.map((p) => p.id).join(';');
  useLayoutEffect(() => {
    for (const id of [...spots.keys()]) if (id.startsWith('bed:')) spots.delete(id);
    placed.forEach((p, i) => spots.set(`bed:${p.id}`, bedSpots[i]!));
  }, [bedSpots, bedIds]);

  // Жильцы лежанок. Одна таблица на все лежанки, чтобы один зверёк не шёл в две сразу.
  /** Лежанка → её жилец (лежит или идёт к ней). */
  const stays = useRef(new Map<string, Stay>()).current;
  /** Лежанка → кто лежал в ней последним: следующим по возможности будет другой. */
  const lastIn = useRef(new Map<string, string>()).current;
  /** Лежанка → когда звать следующего жильца, мс. */
  const callAt = useRef(new Map<string, number>()).current;
  const [, setStaysShown] = useState(0);
  /** Текущее для проверки по таймеру: она идёт и между перерисовками. */
  const live = useRef({ animals, placed, hiddenIds, chosen, layout });
  live.current = { animals, placed, hiddenIds, chosen, layout };
  /**
   * «Номер лежанки:зверёк» → есть ли у зверька дорога к лежанке, когда все стоят по домам (как их расставила Майя).
   * Запоминается до новой раскладки или другого набора видимых зверьков.
   */
  const homeReach = useRef({ key: null as unknown, hidden: '', map: new Map<string, boolean>() }).current;

  /**
   * Дорога к лежанке из дома в обход домов соседей и других лежанок. Без этой проверки зверька, запертого
   * соседями, звали, пока соседи гуляли в стороне, а назад он шёл уже прямо по ним.
   */
  const reachesFromHome = (a: ZooAnimal, bedIndex: number): boolean => {
    const { animals, hiddenIds, layout } = live.current;
    if (!layout) return false;
    const hidden = [...hiddenIds].join(';');
    if (homeReach.key !== layout || homeReach.hidden !== hidden) {
      homeReach.key = layout;
      homeReach.hidden = hidden;
      homeReach.map.clear();
    }
    const id = `${bedIndex}:${a.id}`;
    const known = homeReach.map.get(id);
    if (known !== undefined) return known;
    const scales = animals.map((b) => (hiddenIds.has(b.id) ? null : speciesSize(b.species)));
    const ok = homeRoute(layout, scales, animals.indexOf(a), bedIndex, liftOf(a.species, layout.size)) !== null;
    homeReach.map.set(id, ok);
    return ok;
  };

  /** Отпустить жильцов, которым пора, и позвать новых к пустым лежанкам. Поменялось — перерисовать. */
  const tickBeds = () => {
    const { animals, placed, hiddenIds, chosen, layout } = live.current;
    const now = Date.now();
    const byId = new Map(animals.map((a) => [a.id, a]));
    let changed = false;
    for (const bedId of [...stays.keys()]) {
      if (placed.some((p) => p.id === bedId)) continue;
      // Лежанку убрали (отмена награды, другой зоопарк).
      stays.delete(bedId);
      changed = true;
    }
    for (const [bedIndex, bed] of placed.entries()) {
      const stay = stays.get(bed.id);
      if (stay) {
        const timeUp = stay.until !== null ? now >= stay.until : now - stay.since >= REACH_MAX * 1000;
        if (!timeUp && stillThere(stay, bed, byId.get(stay.animalId), hiddenIds)) continue;
        stays.delete(bed.id);
        lastIn.set(bed.id, stay.animalId);
        callAt.set(bed.id, now + (PAUSE_MIN + Math.random() * PAUSE_EXTRA) * 1000);
        changed = true;
      }
      const at = callAt.get(bed.id);
      if (at === undefined) {
        callAt.set(bed.id, now + (FIRST_CALL + Math.random() * FIRST_EXTRA) * 1000);
        continue;
      }
      if (now < at) continue;
      const busy = new Set([...stays.values()].map((s) => s.animalId));
      const free = animals.filter(
        (a) => !a.sick && !hiddenIds.has(a.id) && !busy.has(a.id) && !(chosen?.kind === 'animal' && chosen.id === a.id),
      );
      // Зовём только того, у кого есть дорога к лежанке в обход соседей: иначе он шёл бы прямо по ним.
      // Дорога нужна и от его дома, когда все стоят по домам (reachesFromHome), и от того места, где он сейчас.
      // Сначала — не тот, кто лежал здесь последним; среди них — в случайном порядке, не больше ROUTE_TRIES проверок
      // дороги «сейчас» (дорога от дома запоминается и много раз не ищется).
      const shuffled = [...free].filter((a) => reachesFromHome(a, bedIndex)).sort(() => Math.random() - 0.5);
      const order = [...shuffled.filter((a) => a.id !== lastIn.get(bed.id)), ...shuffled.filter((a) => a.id === lastIn.get(bed.id))];
      const pillow = layout?.beds[bedIndex];
      const animal =
        layout && pillow
          ? order.slice(0, ROUTE_TRIES).find((a) => {
              const from = spots.get(a.id);
              const field = layout.fields[animals.indexOf(a)]!;
              const others = othersOf(spots, a.id, pillow);
              return !!from && bedRoute(pillow, from, others, layout.size, speciesSize(a.species), liftOf(a.species, layout.size), field) !== null;
            })
          : undefined;
      if (!animal) {
        callAt.set(bed.id, now + RETRY * 1000);
        continue;
      }
      stays.set(bed.id, { animalId: animal.id, place: placeOf(animal), bedAt: placeOf(bed), since: now, until: null });
      changed = true;
    }
    if (changed) setStaysShown((n) => n + 1);
  };
  useEffect(() => {
    const timer = setInterval(() => tickBeds(), BED_TICK);
    return () => clearInterval(timer);
  }, []);
  // И сразу после каждой перерисовки: заболел, отвели, лежанку переставили — уходит без ожидания таймера.
  useEffect(() => tickBeds());
  /** Жилец лёг: срок считается отсюда. */
  const onBedReached = useRef((animalId: string) => {
    for (const stay of stays.values()) {
      if (stay.animalId === animalId && stay.until === null) stay.until = Date.now() + (STAY_MIN + Math.random() * STAY_EXTRA) * 1000;
    }
  }).current;
  /** Зверёк → точка на подушке его лежанки (px вольера). Проверка — сразу при отрисовке, без ожидания таймера. */
  const bedOf = new Map<string, Point>();
  if (layout) {
    const byId = new Map(animals.map((a) => [a.id, a]));
    placed.forEach((bed, i) => {
      const stay = stays.get(bed.id);
      if (stay && stillThere(stay, bed, byId.get(stay.animalId), hiddenIds)) bedOf.set(stay.animalId, layout.beds[i]!);
    });
  }

  /**
   * Нажатие на траву (не на зверька и не на лежанку). Ждёт лежанка — она встаёт сюда (точка на подушке).
   * Иначе выбран зверёк — туда встанут его лапы; выбрана лежанка — она переезжает сюда.
   */
  const onLawnDown = (e: PointerEvent) => {
    if (!layout || healMode || (e.target as Element | null)?.closest('.zoo-animal, .zoo-bed')) return;
    const r = ref.current!.getBoundingClientRect();
    const at = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (waiting) {
      setSelected(null);
      const s = shareIn(at, layout.bedField);
      onPlacePrize?.(waiting, s.x, s.y);
      return;
    }
    if (!chosen) return;
    setSelected(null);
    if (chosen.kind === 'bed') {
      const prize = placed.find((p) => p.id === chosen.id)!;
      const s = shareIn(at, layout.bedField);
      onPlacePrize?.(prize, s.x, s.y);
      return;
    }
    const i = animals.findIndex((a) => a.id === chosen.id);
    const s = shareIn(at, layout.fields[i]!);
    onMove?.(animals[i]!, s.x, s.y);
  };

  const classes = ['enclosure', healMode && 'heal-mode', commanding && 'walk-mode'].filter(Boolean).join(' ');
  const k = layout ? layout.size / 200 : 0;
  return (
    <section ref={ref} class={classes} aria-label="Вольер" onPointerDown={onLawnDown}>
      <Lawn />
      {layout &&
        placed.map((p, i) => (
          <ZooBed
            key={p.id}
            look={p.look}
            at={layout.beds[i]!}
            k={k}
            z={Math.round(layout.beds[i]!.y)}
            selectable={commanding && !waiting}
            selected={chosen?.kind === 'bed' && chosen.id === p.id}
            onSelect={() => toggle('bed', p.id)}
          />
        ))}
      {layout && waiting && <ZooBed key={waiting.id} look={waiting.look} at={placeIn(0.5, 0.5, layout.bedField)} k={k} z={WAITING_Z} waiting />}
      {layout &&
        animals.map((a, i) => (
          <Wanderer
            key={a.id}
            animal={a}
            hidden={hiddenIds.has(a.id)}
            home={layout.homes[i]!}
            size={layout.size}
            scale={speciesSize(a.species)}
            radius={layout.radius}
            field={layout.fields[i]!}
            spots={spots}
            beds={bedSpots}
            bed={bedOf.get(a.id) ?? null}
            onBedReached={onBedReached}
            onTap={onAnimalTap}
            commanding={commanding}
            selected={chosen?.kind === 'animal' && chosen.id === a.id}
            onSelect={() => toggle('animal', a.id)}
          />
        ))}
    </section>
  );
}

interface WandererProps {
  animal: ZooAnimal;
  hidden: boolean;
  home: Point;
  /** Размер хомяка, px. */
  size: number;
  /** Во сколько раз этот зверёк крупнее хомяка. */
  scale: number;
  radius: number;
  field: Field;
  spots: Map<string, Spot>;
  /** Поставленные лежанки: стоять на них нельзя (кроме своей, bed). */
  beds: readonly Spot[];
  /**
   * Лежанка, куда зверька позвали полежать: точка на подушке, px вольера. Он идёт туда и ложится,
   * не гуляет. Сняли (время вышло, заболел, отвели, лежанку переставили) — встаёт и идёт к дому.
   */
  bed: Point | null;
  /** Лёг в лежанку. */
  onBedReached: (animalId: string) => void;
  onTap?: (animal: ZooAnimal) => void;
  /** Режим прогулки: нажатие выбирает зверька (onSelect), здоровый подпрыгивает, позу не меняет. */
  commanding: boolean;
  selected: boolean;
  onSelect: () => void;
}

/**
 * Один зверёк. Раз в несколько секунд выбирает точку рядом с домом, где нет соседей, и идёт туда
 * (CSS transition по transform), переваливаясь (змея — плавно покачиваясь); иногда просто разворачивается. Свободной точки нет —
 * стоит на месте. Порядок наложения — по глубине: кто ниже, тот впереди.
 */
function Wanderer({
  animal,
  hidden,
  home,
  size,
  scale,
  radius,
  field,
  spots,
  beds,
  bed,
  onBedReached,
  onTap,
  commanding,
  selected,
  onSelect,
}: WandererProps) {
  const { sick } = animal;
  const [pos, setPos] = useState<Point>(home);
  const [duration, setDuration] = useState(0);
  const [walking, setWalking] = useState(false);
  // Зверьки нарисованы мордочкой чуть влево; right — отражён.
  const [right, setRight] = useState(() => Math.random() < 0.5);
  const posRef = useRef(home);
  const walkEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const boxRef = useRef<HTMLDivElement>(null);
  const hopRef = useRef<HTMLDivElement>(null);
  /** Поза после нажатия. Лёжа и клубочком зверёк отдыхает до restUntil, потом встаёт. */
  const [pose, setPose] = useState<Pose>('stand');
  const poseRef = useRef<Pose>('stand');
  const restUntil = useRef(0);
  const haloRef = useRef<HTMLDivElement>(null);
  const wasHidden = useRef(hidden);
  /** Сохранённое место зверька. Поменялось — его отвели на новое место (или зоопарк заменили): идти к дому сразу. */
  const place = `${animal.x},${animal.y}`;
  const placeRef = useRef(place);
  /** Лежит в своей лежанке: между её бортиками, на нажатие — сердечко. */
  const [inBed, setInBed] = useState(false);
  const inBedRef = useRef(false);
  /**
   * Дорога в лежанку: куда (key — конечная точка), к какой лежанке (bed — точка на подушке, z — её глубина)
   * и когда дойдёт, мс. null — не идёт и не лежит.
   */
  const bedTrip = useRef<{ key: string; bed: Point; z: number; at: number } | null>(null);
  /** Следующий отрезок дороги из нескольких (goPath). */
  const pathTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Сколько точек занятой дороги лежит в spots (ключи «id~0», «id~1»…) и когда их убрать. */
  const marked = useRef(0);
  const markEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Освободить занятую дорогу. */
  const unmark = () => {
    clearTimeout(markEnd.current);
    for (let i = 0; i < marked.current; i++) spots.delete(`${animal.id}${WAY_MARK}${i}`);
    marked.current = 0;
  };
  /**
   * Глубина лежанки, между бортиками которой зверёк сейчас: забирается в неё, лежит или вылезает.
   * null — обычная глубина, по точке зверька.
   */
  const [between, setBetweenState] = useState<number | null>(null);
  const betweenRef = useRef<number | null>(null);
  const setBetween = (z: number | null) => {
    betweenRef.current = z;
    setBetweenState(z);
  };
  /** Сердечки, которые сейчас всплывают над жильцом. */
  const [hearts, setHearts] = useState<number[]>([]);
  const heartSeq = useRef(0);
  const addHeart = () => setHearts((h) => [...h, ++heartSeq.current]);
  const side = size * scale;
  const standBottom = ART_POINTS[animal.species].standBottom;
  /**
   * Лежачий опущен на poseDrop: его низ там, где лапы стоящего, на (200 − standBottom) рисунка выше точки pos.
   * Жилец встаёт так, чтобы низ лежачего пришёлся на точку на подушке, как на review.html.
   */
  const bedLift = ((200 - standBottom) * side) / 200;

  useEffect(() => {
    spots.set(animal.id, { ...posRef.current, s: scale });
    return () => {
      clearTimeout(walkEnd.current);
      clearTimeout(pathTimer.current);
      unmark();
      spots.delete(animal.id);
    };
  }, []);

  /** Где зверёк сейчас на самом деле (посреди прогулки — точка, до которой он дошёл). */
  const herePoint = (): Point => {
    const m = new DOMMatrix(getComputedStyle(boxRef.current!).transform);
    return { x: m.m41 + side / 2, y: m.m42 + side };
  };

  // Порядок наложения — по глубине того места, где зверёк сейчас, а не куда идёт: идущий снизу вверх
  // остаётся поверх тех, мимо кого проходит, и поверх лежанки, пока сам ниже её. Пока идёт — пересчёт
  // раз в Z_TICK мс, прямо в стиле, без перерисовки. Между бортиками лежанки — глубина лежанки (between):
  // задний бортик на 1 меньше точки на подушке, передний на 1 больше.
  useLayoutEffect(() => {
    const el = boxRef.current!;
    const apply = (y: number) => {
      el.style.zIndex = String(betweenRef.current ?? Math.round(y));
    };
    if (!walking || between !== null) {
      apply(pos.y);
      return;
    }
    apply(herePoint().y);
    const timer = setInterval(() => apply(herePoint().y), Z_TICK);
    return () => clearInterval(timer);
  }, [walking, pos.x, pos.y, between]);

  // Был скрыт (шла сцена «Новый друг») и появился — вырастает из сияния.
  useEffect(() => {
    if (wasHidden.current && !hidden) {
      haloRef.current?.animate(
        [
          { opacity: 0, transform: 'scale(0.4)' },
          { opacity: 1, transform: 'scale(1.25)', offset: 0.3 },
          { opacity: 0, transform: 'scale(1.6)' },
        ],
        { duration: 1500, easing: 'ease-out' },
      );
      hopRef.current?.animate(
        [
          { opacity: 0, transform: 'scale(0.3)' },
          { opacity: 1, transform: 'scale(1.15)', offset: 0.45 },
          { transform: 'scale(0.95)', offset: 0.75 },
          { transform: 'scale(1)' },
        ],
        { duration: 650, easing: 'ease-out' },
      );
    }
    wasHidden.current = hidden;
  }, [hidden]);

  useEffect(() => {
    const slow = sick ? SICK_SLOW : 1;
    let next: ReturnType<typeof setTimeout>;

    /** Встать: лёжа и клубочком не ходят. */
    const standUp = () => {
      restUntil.current = 0;
      if (poseRef.current === 'stand') return;
      poseRef.current = 'stand';
      setPose('stand');
    };
    // Заболел — встаёт сразу: больного рисуем стоящим.
    if (sick) standUp();

    /** Один отрезок пути: идёт из posRef в target за sec секунд. last — последний: дальше перестаёт переваливаться. */
    const move = (target: Point, sec: number, last: boolean) => {
      standUp();
      const from = posRef.current;
      if (Math.abs(target.x - from.x) > 2) setRight(target.x > from.x);
      posRef.current = target;
      spots.set(animal.id, { ...target, s: scale });
      setDuration(sec);
      setPos(target);
      setWalking(true);
      clearTimeout(walkEnd.current);
      if (last) walkEnd.current = setTimeout(() => setWalking(false), sec * 1000);
    };

    /**
     * Идёт по точкам по очереди; onLeg(i) — перед i-м отрезком. Возвращает, сколько секунд займёт вся дорога.
     * faster — во сколько раз быстрее прогулки. Новая дорога отменяет недоеденную старую.
     * mark — занять дорогу на время пути: соседи не выберут на ней точку прогулки (дорога к лежанке и от неё).
     */
    const goPath = (points: readonly Point[], faster = 1, onLeg?: (i: number) => void, mark = false): number => {
      clearTimeout(pathTimer.current);
      unmark();
      const secs: number[] = [];
      let from = posRef.current;
      for (const p of points) {
        secs.push(Math.max(0.6, Math.hypot(p.x - from.x, p.y - from.y) / (SPEED * faster)) * slow);
        if (mark) {
          const n = Math.floor(Math.hypot(p.x - from.x, p.y - from.y) / (size * WAY_MARK_STEP));
          for (let j = 0; j < n; j++) {
            const t = j / n;
            spots.set(`${animal.id}${WAY_MARK}${marked.current++}`, { x: from.x + (p.x - from.x) * t, y: from.y + (p.y - from.y) * t, s: scale });
          }
        }
        from = p;
      }
      if (mark) markEnd.current = setTimeout(unmark, secs.reduce((a, b) => a + b, 0) * 1000);
      const leg = (i: number) => {
        onLeg?.(i);
        move(points[i]!, secs[i]!, i === points.length - 1);
        if (i + 1 < points.length) pathTimer.current = setTimeout(() => leg(i + 1), secs[i]! * 1000);
      };
      leg(0);
      return secs.reduce((a, b) => a + b, 0);
    };

    /** Идёт в точку; возвращает, сколько секунд займёт дорога. */
    const goTo = (target: Point, faster = 1): number => goPath([target], faster);

    const step = () => {
      const rest = restUntil.current - Date.now();
      if (rest > 0) {
        next = setTimeout(step, rest);
        return;
      }
      if (poseRef.current !== 'stand') {
        // Отдохнул — встаёт, а гулять пойдёт в следующий раз.
        standUp();
        next = setTimeout(step, (1 + Math.random() * 2) * slow * 1000);
        return;
      }
      let busy = 0;
      if (!sick && Math.random() < 0.2) setRight((r) => !r);
      else {
        const r = sick ? radius / 2 : radius;
        const others = othersOf(spots, animal.id, null);
        const target = freeWanderTarget(home, r, field, others, size, WALK_GAP, Math.random, undefined, scale);
        if (target) busy = goTo(target);
      }
      next = setTimeout(step, (busy + (2 + Math.random() * 4) * slow) * 1000);
    };

    const sent = place !== placeRef.current;
    placeRef.current = place;

    if (bed) {
      // Позвали в лежанку: идёт туда (не гуляет) и ложится мордочкой, как нарисовано, — не отражён.
      // Заходит только через задний бортик: идёт в обход соседей и лежанки (bedRoute; дороги вдруг нет — bedWay,
      // просто вокруг лежанки), встаёт за ней и оттуда забирается внутрь — на этом отрезке он уже между
      // бортиками, передний закрывает ему лапы. Дорога занята, пока он по ней идёт.
      // Вольер перестроился и лежанка сдвинулась — встаёт и идёт на новое место.
      const target = { x: bed.x, y: bed.y + bedLift };
      const key = `${target.x},${target.y}`;
      if (bedTrip.current?.key !== key) {
        inBedRef.current = false;
        setInBed(false);
        const z = Math.round(bed.y);
        let way: Point[];
        if (betweenRef.current !== null) way = [target];
        else {
          // Посреди прогулки сначала доходит её до конца (точка прогулки свободна от соседей), дорога — оттуда.
          const from = posRef.current;
          const here = herePoint();
          const lead = Math.hypot(here.x - from.x, here.y - from.y) > 2 ? [from] : [];
          posRef.current = here;
          const route = bedRoute(bed, from, othersOf(spots, animal.id, bed), size, scale, bedLift, field) ?? bedWay(bed, from, size, scale, bedLift, field);
          way = [...lead, ...route, target];
        }
        const last = way.length - 1;
        const sec = goPath(way, 1, (i) => setBetween(i === last ? z : null), true);
        bedTrip.current = { key, bed: { x: bed.x, y: bed.y }, z, at: Date.now() + sec * 1000 };
      }
      if (inBedRef.current) return;
      const lieDown = () => {
        poseRef.current = 'lie';
        setPose('lie');
        setRight(false);
        inBedRef.current = true;
        setInBed(true);
        // Забирается в лежанку: короткий прыжок.
        hopRef.current?.animate(
          [
            { transform: 'translateY(0) scale(1, 1)' },
            { transform: 'translateY(-14%) scale(0.96, 1.05)', offset: 0.4 },
            { transform: 'translateY(0) scale(1.08, 0.9)', offset: 0.75 },
            { transform: 'translateY(0) scale(1, 1)' },
          ],
          { duration: 420, easing: 'ease-out' },
        );
        onBedReached(animal.id);
      };
      next = setTimeout(lieDown, Math.max(0, bedTrip.current!.at - Date.now()));
      return () => clearTimeout(next);
    }

    // Зверька отвели на новое место — идёт туда сразу, даже если это рядом.
    // Вылез из лежанки или шёл в неё, а его отпустили, — к дому.
    // Вольер перестроился (новый зверёк, другой размер экрана) — сначала к новому дому.
    // На это место поставили лежанку — тоже к дому: дом от лежанки уже отодвинут.
    const trip = bedTrip.current;
    bedTrip.current = null;
    if (inBedRef.current) {
      inBedRef.current = false;
      setInBed(false);
    }
    const p = posRef.current;
    const away =
      trip !== null ||
      Math.hypot(p.x - home.x, p.y - home.y) > radius ||
      p.x < field.left ||
      p.x > field.right ||
      p.y < field.top ||
      p.y > field.bottom ||
      !isClear(p, beds, size, WALK_GAP, scale);
    // Был в лежанке, и она на месте, — вылезает назад через задний бортик и идёт к дому в обход соседей
    // и лежанки (дороги нет — вокруг лежанки, как пришёл бы по bedWay). Лежанку переставили — её тут уже нет,
    // идёт к дому напрямик.
    const climbOut = trip !== null && betweenRef.current !== null && beds.some((b) => Math.hypot(b.x - trip.bed.x, b.y - trip.bed.y) < 1);
    let first: number;
    if (climbOut) {
      const entry = bedEntry(trip.bed, size, bedLift);
      const back = wayAround(entry, home, othersOf(spots, animal.id, trip.bed), trip.bed, size, scale, bedLift, field);
      const way = back ? [entry, ...back] : [...bedWay(trip.bed, home, size, scale, bedLift, field).reverse(), home];
      first = goPath(way, sent ? SENT_FASTER : 1, (i) => setBetween(i === 0 ? trip.z : null), true);
    } else {
      setBetween(null);
      first = sent ? goTo(home, SENT_FASTER) : away ? goTo(home) : 0;
    }
    next = setTimeout(step, (first + Math.random() * 4 * slow) * 1000);
    return () => clearTimeout(next);
  }, [home.x, home.y, radius, size, scale, sick, field.left, field.right, field.top, field.bottom, place, beds, bed?.x, bed?.y]);

  // Лежит в лежанке — над головой всплывает сердечко, потом ещё одно время от времени.
  useEffect(() => {
    if (!inBed) return;
    let timer: ReturnType<typeof setTimeout>;
    const again = () => {
      addHeart();
      timer = setTimeout(again, (HEART_MIN + Math.random() * HEART_EXTRA) * 1000);
    };
    again();
    return () => clearTimeout(timer);
  }, [inBed]);

  /** Остановиться там, где зверёк сейчас (посреди прогулки — в точке, до которой он дошёл). */
  const stopHere = () => {
    const here = herePoint();
    clearTimeout(walkEnd.current);
    clearTimeout(pathTimer.current);
    posRef.current = here;
    spots.set(animal.id, { ...here, s: scale });
    setDuration(0);
    setPos(here);
    setWalking(false);
  };

  const tap = () => {
    onTap?.(animal);
    if (commanding) onSelect();
    if (sick) return;
    // Жилец лежанки не встаёт: над ним ещё одно сердечко. Идущий в лежанку только подпрыгивает.
    if (inBedRef.current) {
      addHeart();
      return;
    }
    if (commanding || bed || betweenRef.current !== null || Math.random() < 0.5) {
      hopRef.current?.animate(
        [
          { transform: 'translateY(0) scale(1, 1)' },
          { transform: 'translateY(0) scale(1.08, 0.9)', offset: 0.15 },
          { transform: 'translateY(-24%) scale(0.95, 1.06)', offset: 0.45 },
          { transform: 'translateY(0) scale(1.06, 0.92)', offset: 0.75 },
          { transform: 'translateY(0) scale(1, 1)' },
        ],
        { duration: 520, easing: 'ease-out' },
      );
      return;
    }
    // Сменить позу: любая из двух других. Лёжа и клубочком не ходят — сначала остановиться.
    const others = POSES.filter((p) => p !== poseRef.current);
    const next = others[Math.floor(Math.random() * others.length)]!;
    if (walking) stopHere();
    poseRef.current = next;
    setPose(next);
    restUntil.current = next === 'stand' ? 0 : Date.now() + (REST_MIN + Math.random() * REST_EXTRA) * 1000;
    hopRef.current?.animate(
      [
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.1, 0.88)', offset: 0.35 },
        { transform: 'scale(0.97, 1.04)', offset: 0.7 },
        { transform: 'scale(1, 1)' },
      ],
      { duration: 360, easing: 'ease-out' },
    );
  };

  const gait = walking ? ` zoo-walk${sick ? ' zoo-walk-slow' : ''}${speciesGlides(animal.species) ? ' zoo-glide' : ''}` : '';
  // Больного рисуем стоящим: лежит и клубочком он только здоровый.
  const shown: Pose = sick ? 'stand' : pose;
  const drop = poseDrop(ART_POINTS[animal.species], shown);
  // Сердечко — над головой лежачего (bedHeartSpot от точки на подушке; она на bedLift выше pos).
  const k = size / 200;
  const heartAt = bedHeartSpot(animal.species);
  return (
    <div
      ref={boxRef}
      class={`zoo-animal${sick ? ' zoo-sick' : ''}${hidden ? ' zoo-hidden' : ''}${selected ? ' zoo-selected' : ''}`}
      style={{
        width: `${side}px`,
        height: `${side}px`,
        transform: `translate3d(${pos.x - side / 2}px, ${pos.y - side}px, 0)`,
        transitionDuration: `${duration}s`,
      }}
      onPointerDown={tap}
    >
      <div ref={haloRef} class="zoo-halo" />
      <div ref={hopRef} class="zoo-part">
        <div class={right ? 'zoo-part zoo-face zoo-face-right' : 'zoo-part zoo-face'}>
          <div class={`zoo-part${gait}`}>
            <div class="zoo-part" style={drop ? { transform: `translateY(${drop / 2}%)` } : undefined}>
              <Animal species={animal.species} coloring={animal.coloring} sick={sick} pose={shown} />
            </div>
          </div>
        </div>
      </div>
      {hearts.map((id) => (
        <RisingHeart
          key={id}
          x={side / 2 + heartAt.x * k}
          y={side - bedLift + heartAt.y * k}
          w={HEART_W * k}
          onDone={() => setHearts((h) => h.filter((x) => x !== id))}
        />
      ))}
    </div>
  );
}

/** Сердечко над жильцом лежанки: появляется в точке (x, y) — середина, px — медленно всплывает и тает. */
function RisingHeart({ x, y, w, onDone }: { x: number; y: number; w: number; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const a = ref.current!.animate(
      [
        { opacity: 0, transform: 'translateY(0) scale(0.5)' },
        { opacity: 1, transform: 'translateY(-40%) scale(1)', offset: 0.2 },
        { opacity: 0.9, transform: 'translateY(-110%) scale(1)', offset: 0.6 },
        { opacity: 0, transform: 'translateY(-180%) scale(0.95)' },
      ],
      { duration: HEART_MS, easing: 'ease-out' },
    );
    a.onfinish = onDone;
    return () => a.cancel();
  }, []);
  return (
    <div ref={ref} class="zoo-heart" style={{ left: `${x - w / 2}px`, top: `${y - w / 2}px`, width: `${w}px`, height: `${w}px` }}>
      <svg viewBox="-11 -14 22 22" aria-hidden="true">
        <HeartShape />
      </svg>
    </div>
  );
}

interface ZooBedProps {
  look: BedLook;
  /** Точка на подушке (начало координат BED), px вольера. */
  at: Point;
  /** px на единицу рисунка: размер хомяка / 200. */
  k: number;
  /**
   * Глубина. Задний бортик — на единицу позади зверька, который лежит на подушке (его z-index — y лап),
   * передний — на единицу впереди.
   */
  z: number;
  /** Ждёт, куда её поставят: пульсирует поверх всех, нажатия проходят на траву. */
  waiting?: boolean;
  /** Режим прогулки: нажатие выбирает лежанку (onSelect). */
  selectable?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}

/**
 * Лежанка на траве: два слоя, BedBack и BedFront, с z-index по глубине — жилец лежит между ними.
 * Поставили или переставили — «плюхается» на новое место.
 */
function ZooBed({ look, at, k, z, waiting = false, selectable = false, selected = false, onSelect }: ZooBedProps) {
  const backRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const w = (BED.right - BED.left) * k;
  const h = (BED.bottom - BED.top) * k;
  const where = `${Math.round(at.x)},${Math.round(at.y)}`;
  const shownAt = useRef(where);

  const animate = (frames: Keyframe[], duration: number) => {
    for (const el of [backRef.current, frontRef.current]) el?.animate(frames, { duration, easing: 'ease-out' });
  };

  useEffect(() => {
    if (shownAt.current === where) return;
    shownAt.current = where;
    animate(
      [
        { transform: 'translateY(-12%) scale(0.94, 1.05)', opacity: 0.5 },
        { transform: 'translateY(0) scale(1.08, 0.9)', opacity: 1, offset: 0.45 },
        { transform: 'scale(0.97, 1.03)', offset: 0.75 },
        { transform: 'scale(1, 1)' },
      ],
      480,
    );
  }, [where]);

  const tap = () => {
    if (!selectable) return;
    onSelect?.();
    animate(
      [
        { transform: 'translateY(0) scale(1, 1)' },
        { transform: 'translateY(0) scale(1.06, 0.92)', offset: 0.15 },
        { transform: 'translateY(-12%) scale(0.97, 1.04)', offset: 0.45 },
        { transform: 'translateY(0) scale(1.04, 0.94)', offset: 0.75 },
        { transform: 'translateY(0) scale(1, 1)' },
      ],
      520,
    );
  };

  const cls = `zoo-bed${waiting ? ' zoo-bed-waiting' : ''}${selectable ? ' zoo-bed-selectable' : ''}${selected ? ' zoo-selected' : ''}`;
  const style = (zIndex: number) => ({
    width: `${w}px`,
    height: `${h}px`,
    transform: `translate3d(${at.x + BED.left * k}px, ${at.y + BED.top * k}px, 0)`,
    zIndex,
  });
  const viewBox = `${BED.left} ${BED.top} ${BED.right - BED.left} ${BED.bottom - BED.top}`;
  return (
    <>
      <div class={cls} style={style(z - 1)} onPointerDown={tap}>
        <div class="zoo-halo" />
        <div ref={backRef} class="zoo-part zoo-bed-part">
          <svg viewBox={viewBox} aria-hidden="true">
            <BedBack look={look} />
          </svg>
        </div>
      </div>
      <div class={cls} style={style(z + 1)} onPointerDown={tap}>
        <div ref={frontRef} class="zoo-part zoo-bed-part">
          <svg viewBox={viewBox} aria-hidden="true">
            <BedFront look={look} />
          </svg>
        </div>
      </div>
    </>
  );
}
