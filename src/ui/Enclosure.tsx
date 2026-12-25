// Вольер: лужайка и зверьки, которые неспешно бродят по всей лужайке.
// Дом — сохранённое место зверька (x, y), раздвинутое так, чтобы соседи не налезали друг на друга (ui/layout.ts).
// Дом — только начало: каждая следующая прогулка — от того места, где зверёк сейчас, в любую свободную сторону.
// Прогулки только на экране: в состояние они не записываются, после перезагрузки зверёк снова начинает от дома.
// В режиме прогулки (SPEC.md, «Режим прогулки») нажатие на зверька выбирает его, нажатие на траву —
// новое место: onMove сохраняет его как x, y зверька, дом переезжает туда, и зверёк идёт к нему.
// Лежанки (SPEC.md, «Лежанка»): поставленные стоят на траве, дома и прогулки зверьков их обходят; первая
// непоставленная пульсирует посреди вольера, нажатие на траву ставит её (onPlacePrize). В режиме прогулки
// поставленную лежанку можно выбрать и переставить, как зверька.
// У каждой поставленной лежанки по очереди бывают жильцы: здоровый зверёк приходит, ложится в неё или садится
// клубочком, над ним всплывают сердечки, через 20–40 секунд он уходит гулять дальше. Как только он вылез и отошёл,
// к лежанке идёт другой зверёк. Кто где лежит — только на экране, в состоянии не хранится.
// Волшебный куб (SPEC.md, «Волшебный куб») стоит на траве, как лежанка. Нажатие включает его (onCube), тогда
// нажатие на зверька — только onAnimalTap: превращает его App. Зверёк превратился (blocky) — «пуф» из квадратиков.
// Поляна — середина вольера, слева и справа колонки домиков (SPEC.md, «Поляна и домики»). Кто на поляне, а кто
// в домике, решает состояние (logic/meadow.ts); здесь — только дорога: зверёк, который стал «на поляне», выходит
// из двери, а который стал «в домике», идёт к двери и исчезает в ней (transit). Идут по очереди, с интервалом.
// Горит фонарик на кусте (lanternLit) — нажатие на зверька только onAnimalTap: домой его отправляет App.
// Зимой (winter; SPEC.md, «Зима») вольер в снегу (art/winter.tsx), снеговика обходят, как куст, а за идущим зверьком
// остаются следы (logic/tracks.ts): через несколько секунд их заметает.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { Bell, BELL_AREA, BellBush, BUSH, Lantern, LANTERN_AREA } from '../art/bell';
import { BedBack, BedFront } from '../art/bed';
import { POSES, type Pose } from '../art/common';
import { Cube, PUFF_COLORS } from '../art/cube';
import { HeartShape } from '../art/heart';
import { House } from '../art/house';
import { Lawn } from '../art/lawn';
import { ART_POINTS, BED, CUBE, bedHeartSpot, poseDrop } from '../art/points';
import { NewYearTree, Sled, Snowfall, Snowman, TRACKS, TrackShapes, type TrackKind } from '../art/winter';
import type { BedLook } from '../config/prizes';
import { findSpecies, speciesGlides, speciesSize, type SpeciesId } from '../config/species';
import { houseSpecies, onMeadow } from '../logic/meadow';
import { leavePrints, type Print, type Trail } from '../logic/tracks';
import type { BedPrize, CubePrize, Prize, Animal as ZooAnimal } from '../model/types';
import {
  BED_SPOT,
  bedEntry,
  bedRoute,
  bedWay,
  bellBush,
  bellWidth,
  columnWidth,
  CUBE_SIZE,
  CUBE_SPOT,
  fieldFor,
  HOME_GAP,
  houseGate,
  houseLayout,
  isClear,
  isWayClear,
  layoutAnimals,
  meadowLoad,
  PASS_GAP,
  placeIn,
  shareIn,
  sledPlace,
  snowmanPlace,
  type Box,
  type Field,
  type Gap,
  type HouseBox,
  type Point,
  type Spot,
  WALK_REACH,
  walkTarget,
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
/**
 * Сколько зверёк стоит между прогулками: STROLL_PAUSE_MIN + до STROLL_PAUSE_EXTRA секунд (больной — в SICK_SLOW раз дольше).
 * С паузой 2–6 секунд ходило слишком много зверьков сразу: около 10 из 26.
 */
const STROLL_PAUSE_MIN = 5;
const STROLL_PAUSE_EXTRA = 5;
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
/**
 * Следующего жильца зовут, как только прежний вылез и отошёл (onBedLeft). Не сообщил за столько секунд
 * (его убрали из зоопарка) — зовут всё равно.
 */
const LEAVE_MAX = 30;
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
/** Как жилец устраивается в лежанке: лежит или сидит клубочком, как на руках у Майи. Каждый раз — случайно. */
const BED_POSES: readonly Pose[] = ['lie', 'held'];
/** Сердечко над жильцом — раз в HEART_MIN + до HEART_EXTRA секунд. */
const HEART_MIN = 6;
const HEART_EXTRA = 4;
/** Ширина сердечка, в единицах рисунка хомяка (само сердечко — 20, на review.html — ×1.4). */
const HEART_W = 20 * 1.6;
/** Сколько сердечко всплывает и тает, мс. */
const HEART_MS = 3200;
/** Превращение: сколько квадратиков разлетается и за сколько мс. */
const PUFF_COUNT = 16;
const PUFF_MS = 700;
/**
 * Через сколько мс после соседа выходит из домика или уходит в него следующий зверёк. Очередь длинная
 * (много раз нажали на колокольчик) — интервал меньше: вся очередь проходит не дольше, чем за TRANSIT_MAX.
 */
const TRANSIT_GAP = 350;
const TRANSIT_MAX = 7000;
/** Сколько зверёк появляется из двери или исчезает в ней, мс. */
const DOOR_MS = 350;
/** За сколько мс до выхода зверька открывается дверь и сколько остаётся открытой после его появления. */
const DOOR_LEAD = 300;
const DOOR_HOLD = 900;
/** За сколько мс до прихода зверька домой открывается дверь. */
const DOOR_APPROACH = 600;
/** Колокольчик и фонарик: над зверьками, но под ждущим призом. */
const BELL_Z = WAITING_Z - 1;
/** Сколько след на снегу виден чётко и за сколько потом его заметает, мс. */
const TRACK_HOLD = 4000;
const TRACK_FADE = 5000;
const SVG_NS = 'http://www.w3.org/2000/svg';

export interface EnclosureProps {
  /** Все зверьки: и на поляне, и в домиках. */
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
  /** Призы. Скрытые (hiddenIds — идёт сцена приза) не рисуются и не ждут. */
  prizes?: readonly Prize[];
  /** Приз ставят или переставляют: доли 0..1 его поля (layout.bedField, cubeField; могут выйти за 0..1 — прижать к краю). */
  onPlacePrize?: (prize: Prize, x: number, y: number) => void;
  /** Включённый волшебный куб (id приза) или null. */
  cubeId?: string | null;
  /** Куб включили (id) или выключили (null) нажатием на него. */
  onCube?: (id: string | null) => void;
  /** Нажали на домик. */
  onHouse?: (species: SpeciesId) => void;
  /** Нажали на колокольчик. Нет — колокольчика нет. */
  onBell?: () => void;
  /** Фонарик горит: нажатие на здорового отправляет его домой (onAnimalTap), больной качает головой. */
  lanternLit?: boolean;
  /** Фонарик зажгли или погасили: нажатием на него или на траву. Нет — фонарика нет. */
  onLantern?: (lit: boolean) => void;
  /** Поверх вольера что-то открыто (сцена, таймер, настройки): в домики и из них пойдут, когда закроется. */
  covered?: boolean;
  /** Зима: снег, украшения и следы за зверьками. */
  winter?: boolean;
  /** Новый год (вместе с winter): вечер, вместо куста — ёлка с подарками, рядом санки, на домиках гирлянды. */
  newYear?: boolean;
}

/** Зверёк идёт из домика на поляну (out) или с поляны в домик (in). start — когда ему идти, мс; null — ещё ждёт очереди. */
interface Transit {
  dir: 'out' | 'in';
  start: number | null;
}

/** Что зверьку делать с дверью домика: ждать внутри, выходить, уходить домой; null — гуляет. */
type Phase = 'wait' | 'enter' | 'leave' | null;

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

/** Попало ли нажатие в квадрат какого-нибудь зверька: промах по зверьку на ходу не выключает куб и фонарик. */
function nearAnimal(enclosure: HTMLElement, e: PointerEvent): boolean {
  return [...enclosure.querySelectorAll('.zoo-animal')].some((el) => {
    const r = el.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });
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
  animals: all,
  onAnimalTap,
  healMode = false,
  hiddenIds = NONE,
  walkMode = false,
  onMove,
  prizes = NO_PRIZES,
  onPlacePrize,
  cubeId = null,
  onCube,
  onHouse,
  onBell,
  lanternLit = false,
  onLantern,
  covered = false,
  winter = false,
  newYear = false,
}: EnclosureProps) {
  /** Кто сейчас гуляет: раскладка, лежанки и режим прогулки — только про них. */
  const animals = useMemo(() => all.filter(onMeadow), [all]);
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  /** Где стоит или куда идёт каждый зверёк и где стоят лежанки: по этим точкам соседи выбирают, куда пойти. */
  const spots = useRef(new Map<string, Spot>()).current;
  const standing = prizes.filter((p) => p.x !== null && p.y !== null && !hiddenIds.has(p.id));
  const placed = standing.filter((p): p is BedPrize => p.kind === 'bed');
  const cubes = standing.filter((p): p is CubePrize => p.kind === 'cube');
  /** Приз, который ждёт, куда его поставят: нажатие на траву ставит его (не в режиме лечения). */
  const waiting = prizes.find((p) => p.x === null && !hiddenIds.has(p.id)) ?? null;
  /** Включённый куб: нажатие на зверька превращает его. В режиме лечения не действует и не светится. */
  const litCube = healMode ? null : (cubes.find((p) => p.id === cubeId) ?? null);
  const commanding = walkMode && !healMode && !litCube && !lanternLit;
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
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = el;
      setBox((old) => (old && old.w === w && old.h === h ? old : { w, h, side: columnWidth(w), bell: onBell ? bellWidth(w, h) : 0 }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Раскладка меняется, только когда меняются места, виды или размер вольера (а не, например, болезнь).
  const placesKey = animals.map((a) => `${a.species},${a.x},${a.y}`).join(';');
  const bedsKey = placed.map((p) => `${p.x},${p.y}`).join(';');
  const cubesKey = cubes.map((p) => `${p.x},${p.y}`).join(';');
  /** Размер зверьков — по всему зоопарку: кто-то ушёл домой или вышел — остальные, лежанки и куб не меняются. */
  const load = meadowLoad(all.map((a) => ({ scale: speciesSize(a.species), sick: a.sick })));
  const layout = useMemo(
    () =>
      box
        ? layoutAnimals(
            animals.map((a) => ({ x: a.x, y: a.y, scale: speciesSize(a.species) })),
            { ...box, snowman: winter, newYear },
            placed.map((p) => ({ x: p.x!, y: p.y! })),
            cubes.map((p) => ({ x: p.x!, y: p.y! })),
            load,
          )
        : null,
    [placesKey, bedsKey, cubesKey, box, load, winter, newYear],
  );
  /** Куст с колокольчиком, снеговик и санки — с ключами для spots. */
  const decor = [['bell', layout?.bell] as const, ['snowman', layout?.snowman] as const, ['sled', layout?.sled] as const].flatMap(([key, spot]) => (spot ? [{ key, spot }] : []));
  /** Лежанки, кубы, колокольчик и снеговик как неподвижные соседи: в spots (прогулки их обходят) и у каждого зверька (стоять на них нельзя). */
  // Новый массив — только когда они сдвинулись: иначе каждый зверёк заново заводил бы свою прогулку.
  const prizeSpots = useMemo<Spot[]>(
    () => (layout ? [...layout.beds.map((b) => ({ ...b, s: BED_SPOT })), ...layout.cubes.map((c) => ({ ...c, s: CUBE_SPOT })), ...decor.map((d) => d.spot)] : []),
    [layout ? [...layout.beds, ...layout.cubes].map((p) => `${p.x},${p.y}`).join(';') : '', placed.length, decor.map(({ key, spot }) => `${key}:${spot.x},${spot.y},${spot.s}`).join(';')],
  );
  /** Ключи в spots — в том же порядке, что prizeSpots. У куба свой: othersOf не принимает его за свою лежанку. */
  const prizeKeys = [...placed.map((p) => `bed:${p.id}`), ...cubes.map((p) => `cube:${p.id}`), ...decor.map((d) => d.key)];
  useLayoutEffect(() => {
    for (const id of [...spots.keys()]) if (id.startsWith('bed:') || id.startsWith('cube:') || ['bell', 'snowman', 'sled'].includes(id)) spots.delete(id);
    if (prizeSpots.length) prizeKeys.forEach((key, i) => spots.set(key, prizeSpots[i]!));
  }, [prizeSpots, prizeKeys.join(';')]);

  /** Снег под зверьками, на котором остаются следы. Отпечатки — прямо в DOM, без перерисовки вольера. */
  const tracksRef = useRef<HTMLDivElement>(null);
  /** Отпечаток на снегу: сначала чёткий, потом мельчает и бледнеет — его заметает. side — сторона рисунка зверька, px. */
  const leaveTrack = useRef((kind: TrackKind, side: number, print: Print) => {
    const w = TRACKS[kind].box * side;
    const el = document.createElementNS(SVG_NS, 'svg');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#track-${kind}`);
    el.append(use);
    // Лапка нарисована пальцами вверх, а дуги змеи выгнуты то в одну сторону дороги, то в другую.
    const deg = kind === 'paw' ? print.deg + 90 : print.deg + (print.side === 1 ? 180 : 0);
    const place = `translate(${print.x - w / 2}px, ${print.y - w / 2}px) rotate(${deg}deg)`;
    el.style.cssText = `width: ${w}px; height: ${w}px; transform: ${place}`;
    tracksRef.current?.append(el);
    el.animate(
      [
        { opacity: 1, transform: place },
        { opacity: 0, transform: `${place} scale(0.55)` },
      ],
      { delay: TRACK_HOLD, duration: TRACK_FADE },
    ).onfinish = () => el.remove();
  }).current;

  // Домики. Переходы сверяются с состоянием прямо при отрисовке: иначе вышедший мелькнул бы посреди поляны.
  /** Кто сейчас в пути между домиком и поляной (или ждёт очереди). */
  const transit = useRef(new Map<string, Transit>()).current;
  /** Зверьки прошлой отрисовки: по ним видно, кто вышел, а кто ушёл. null — вольер только что открыли, все уже на местах. */
  const before = useRef<ReadonlyMap<string, ZooAnimal> | null>(null);
  const seen = useRef<readonly ZooAnimal[] | null>(null);
  /** Когда начал идти последний в очереди, мс. */
  const lastStart = useRef(0);
  const [, setTransitShown] = useState(0);
  /** Время этой отрисовки: по нему решается, чья очередь пришла. */
  const drawnAt = Date.now();
  if (seen.current !== all) {
    const now = drawnAt;
    const old = before.current;
    const fresh: { a: ZooAnimal; was: ZooAnimal; t: Transit }[] = [];
    if (old) {
      for (const a of all) {
        const was = old.get(a.id);
        if (!was || onMeadow(was) === onMeadow(a)) continue;
        const going = transit.get(a.id);
        // Передумали: ещё не вышедший остаётся в домике, идущий домой остаётся на поляне.
        if (going && going.dir === 'out' && (going.start === null || going.start > now)) transit.delete(a.id);
        else if (going && going.dir === 'in') transit.delete(a.id);
        else fresh.push({ a, was, t: { dir: onMeadow(a) ? 'out' : 'in', start: null } });
      }
    }
    // Уходят в том порядке, в каком вышли на поляну, вперемежку с выходящими.
    const leaving = fresh.filter((f) => f.t.dir === 'in').sort((x, y) => x.was.releasedAt! - y.was.releasedAt!);
    const coming = fresh.filter((f) => f.t.dir === 'out');
    for (let i = 0; i < Math.max(leaving.length, coming.length); i++) {
      for (const f of [coming[i], leaving[i]]) if (f) transit.set(f.a.id, f.t);
    }
    before.current = new Map(all.map((a) => [a.id, a]));
    seen.current = all;
    for (const id of [...transit.keys()]) if (!before.current.has(id)) transit.delete(id);
  }
  // Очередь: каждому — своё время. Пока вольер закрыт сценой, никто не начинает.
  if (!covered && box) {
    const waiting = [...transit.values()].filter((t) => t.start === null);
    const queued = [...transit.values()].filter((t) => t.start !== null && t.start > drawnAt).sort((a, b) => a.start! - b.start!);
    const line = [...queued, ...waiting];
    if (waiting.length) {
      const gap = Math.min(TRANSIT_GAP, TRANSIT_MAX / line.length);
      let at = queued[0]?.start ?? Math.max(drawnAt + DOOR_LEAD, lastStart.current + gap);
      for (const t of line) {
        t.start = at;
        lastStart.current = at;
        at += gap;
      }
    }
  }
  /** Следующему в очереди пора — перерисовать. */
  useEffect(() => {
    const starts = [...transit.values()].flatMap((t) => (t.start !== null && t.start > drawnAt ? [t.start] : []));
    if (!starts.length) return;
    const timer = setTimeout(() => setTransitShown((n) => n + 1), Math.max(0, Math.min(...starts) - Date.now()) + 1);
    return () => clearTimeout(timer);
  });
  // Двери домиков. Открытая дверь — только на экране: атрибут data-open у кнопки домика.
  const doors = useRef(new Map<string, { until: number; timer: ReturnType<typeof setTimeout> }>()).current;
  /** Открыть дверь домика на ms. Уже открыта — закроется, когда пройдёт последний. */
  const openDoor = useRef((species: string, ms: number) => {
    const el = ref.current?.querySelector(`.zoo-house[data-species="${species}"]`);
    if (!el) return;
    const until = Math.max(doors.get(species)?.until ?? 0, Date.now() + ms);
    clearTimeout(doors.get(species)?.timer);
    el.setAttribute('data-open', '');
    const timer = setTimeout(() => {
      el.removeAttribute('data-open');
      doors.delete(species);
    }, until - Date.now());
    doors.set(species, { until, timer });
  }).current;
  useEffect(() => () => doors.forEach((d) => clearTimeout(d.timer)), []);
  /** Перед каждым, кто выходит, дверь открывается заранее. */
  useEffect(() => {
    const timers = all.flatMap((a) => {
      const t = transit.get(a.id);
      if (t?.dir !== 'out' || t.start === null || t.start <= drawnAt) return [];
      const start = t.start;
      return [setTimeout(() => openDoor(a.species, start - Date.now() + DOOR_HOLD), Math.max(0, start - DOOR_LEAD - Date.now()))];
    });
    return () => timers.forEach(clearTimeout);
  });
  const phaseOf = (id: string): Phase => {
    const t = transit.get(id);
    if (!t) return null;
    const started = t.start !== null && t.start <= drawnAt;
    if (t.dir === 'out') return started ? 'enter' : 'wait';
    return started ? 'leave' : null;
  };
  /** Зверёк дошёл: вышедший — до своего места, ушедший — исчез в двери. */
  const onTransitDone = useRef((id: string, dir: Transit['dir']) => {
    if (transit.get(id)?.dir !== dir) return;
    transit.delete(id);
    setTransitShown((n) => n + 1);
  }).current;
  const houseList = useMemo(() => houseSpecies(all), [all]);
  const houses = useMemo(() => (box ? houseLayout(houseList.length, box) : []), [houseList.length, box]);
  /** Место каждого на поляне в раскладке: у уходящих домой его уже нет. */
  const indexOf = new Map(animals.map((a, i) => [a.id, i]));

  // Жильцы лежанок. Одна таблица на все лежанки, чтобы один зверёк не шёл в две сразу.
  /** Лежанка → её жилец (лежит или идёт к ней). */
  const stays = useRef(new Map<string, Stay>()).current;
  /** Лежанка → кто лежал в ней последним: следующим будет только другой. */
  const lastIn = useRef(new Map<string, string>()).current;
  /** Лежанка → когда звать следующего жильца, мс. */
  const callAt = useRef(new Map<string, number>()).current;
  /** Прежний жилец, который ещё уходит, → его лежанка: отошёл (onBedLeft) — к ней сразу зовут следующего. */
  const leaving = useRef(new Map<string, string>()).current;
  const [, setStaysShown] = useState(0);
  /** Текущее для проверки по таймеру: она идёт и между перерисовками. */
  const live = useRef({ animals, placed, hiddenIds, chosen, layout });
  live.current = { animals, placed, hiddenIds, chosen, layout };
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
        leaving.set(stay.animalId, bed.id);
        callAt.set(bed.id, now + LEAVE_MAX * 1000);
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
        (a) => !a.sick && !hiddenIds.has(a.id) && !busy.has(a.id) && !transit.has(a.id) && !(chosen?.kind === 'animal' && chosen.id === a.id),
      );
      // Зовём только того, у кого есть дорога к лежанке в обход соседей: иначе он шёл бы прямо по ним.
      // Не того, кто лежал здесь последним; остальных — в случайном порядке, не больше ROUTE_TRIES проверок дороги.
      const order = free.filter((a) => a.id !== lastIn.get(bed.id)).sort(() => Math.random() - 0.5);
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
  const tickRef = useRef(tickBeds);
  tickRef.current = tickBeds;
  /** Прежний жилец вылез и отошёл: его лежанка зовёт следующего сразу. */
  const onBedLeft = useRef((animalId: string) => {
    const bedId = leaving.get(animalId);
    if (bedId === undefined) return;
    leaving.delete(animalId);
    if (stays.has(bedId)) return;
    callAt.set(bedId, Date.now());
    tickRef.current();
  }).current;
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
   * Нажатие на траву (не на зверька и не на приз). Горит фонарик — он гаснет, и больше ничего. Ждёт приз — он встаёт сюда (лежанка — точкой на подушке).
   * Включён куб — он остаётся включённым, а в режиме прогулки переезжает сюда. Иначе выбран зверёк — туда встанут его лапы; выбрана лежанка — она переезжает сюда.
   */
  const onLawnDown = (e: PointerEvent) => {
    if (!layout || healMode || (e.target as Element | null)?.closest('.zoo-animal, .zoo-bed, .zoo-cube, .zoo-house, .zoo-bell')) return;
    if (lanternLit) {
      if (!nearAnimal(ref.current!, e)) onLantern?.(false);
      return;
    }
    const r = ref.current!.getBoundingClientRect();
    const at = { x: e.clientX - r.left, y: e.clientY - r.top };
    const placeHere = (prize: Prize) => {
      const s = shareIn(at, prize.kind === 'cube' ? layout.cubeField : layout.bedField);
      onPlacePrize?.(prize, s.x, s.y);
    };
    if (waiting) {
      setSelected(null);
      placeHere(waiting);
      return;
    }
    if (litCube) {
      if (walkMode && !nearAnimal(ref.current!, e)) placeHere(litCube);
      return;
    }
    if (!chosen) return;
    setSelected(null);
    if (chosen.kind === 'bed') {
      placeHere(placed.find((p) => p.id === chosen.id)!);
      return;
    }
    const i = animals.findIndex((a) => a.id === chosen.id);
    const s = shareIn(at, layout.fields[i]!);
    onMove?.(animals[i]!, s.x, s.y);
  };

  const classes = ['enclosure', healMode && 'heal-mode', commanding && 'walk-mode', winter && 'winter', newYear && 'new-year'].filter(Boolean).join(' ');
  const k = layout ? layout.size / 200 : 0;
  return (
    <section ref={ref} class={classes} aria-label="Вольер" onPointerDown={onLawnDown}>
      {winter && (
        <div ref={tracksRef} class="tracks" aria-hidden="true">
          <TrackShapes />
        </div>
      )}
      <Lawn winter={winter} newYear={newYear} />
      {winter && box && (
        <Decor place={snowmanPlace(box)}>
          <Snowman />
        </Decor>
      )}
      {newYear && box && (
        <Decor place={sledPlace(box)}>
          <Sled />
        </Decor>
      )}
      {houses.map((house, i) => {
        const species = houseList[i]!;
        return (
          <button
            key={species}
            class="zoo-house"
            data-species={species}
            type="button"
            aria-label={`Домик: ${findSpecies(species)?.title}`}
            style={{ left: `${house.x}px`, top: `${house.y}px`, width: `${house.w}px`, height: `${house.w}px`, zIndex: Math.round(house.door.y) - 1 }}
            onClick={() => onHouse?.(species)}
          >
            <House species={species} side={house.side} winter={winter} newYear={newYear} />
          </button>
        );
      })}
      {box && onBell && (
        <>
          <ZooBush box={box} winter={winter} newYear={newYear} />
          <Hanging
            box={box}
            area={BELL_AREA}
            label="Колокольчик"
            frames={BELL_SWING}
            duration={1100}
            onPress={onBell}
          >
            <Bell bow={newYear} />
          </Hanging>
          {onLantern && (
            <Hanging box={box} area={LANTERN_AREA} label="Фонарик: позвать домой" pressed={lanternLit} frames={LANTERN_TUG} duration={600} onPress={() => onLantern(!lanternLit)}>
              <Lantern lit={lanternLit} bow={newYear} />
            </Hanging>
          )}
        </>
      )}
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
      {layout &&
        cubes.map((p, i) => (
          <ZooCube
            key={p.id}
            at={layout.cubes[i]!}
            k={k * CUBE_SIZE}
            // Точка зверька — на 11 единиц ниже лап (liftOf), у куба — на траве: сравниваем на одной высоте.
            z={Math.round(layout.cubes[i]!.y + liftOf('hamster', layout.size))}
            // Пока приз ждёт места, включить куб нельзя, а погасить горящий можно.
            selectable={!healMode && (!waiting || litCube?.id === p.id)}
            lit={litCube?.id === p.id}
            onPress={() => onCube?.(litCube?.id === p.id ? null : p.id)}
          />
        ))}
      {layout && waiting?.kind === 'bed' && (
        <ZooBed key={waiting.id} look={waiting.look} at={placeIn(0.5, 0.5, layout.bedField)} k={k} z={WAITING_Z} waiting />
      )}
      {layout && waiting?.kind === 'cube' && <ZooCube key={waiting.id} at={placeIn(0.5, 0.5, layout.cubeField)} k={k * CUBE_SIZE} z={WAITING_Z} waiting />}
      {layout &&
        // Место в списке есть у каждого, и у сидящих в домиках: иначе Preact переставлял бы соседей в DOM,
        // когда кто-то приходит или уходит, и их прогулки обрывались бы.
        all.map((a) => {
          const i = indexOf.get(a.id);
          const field = i === undefined ? fieldFor(box!, layout.size * speciesSize(a.species)) : layout.fields[i]!;
          return (
            <MaybeWanderer
              key={a.id}
              shown={i !== undefined || transit.has(a.id)}
              phase={phaseOf(a.id)}
              house={houses[houseList.indexOf(a.species)]!}
              onTransitDone={onTransitDone}
              openDoor={openDoor}
              animal={a}
              hidden={hiddenIds.has(a.id)}
              home={i === undefined ? placeIn(a.x, a.y, field) : layout.homes[i]!}
              size={layout.size}
              scale={speciesSize(a.species)}
              field={field}
              spots={spots}
              beds={prizeSpots}
              bed={bedOf.get(a.id) ?? null}
              onBedReached={onBedReached}
              onBedLeft={onBedLeft}
              onTap={onAnimalTap}
              commanding={commanding}
              transforming={litCube !== null}
              calling={lanternLit}
              selected={chosen?.kind === 'animal' && chosen.id === a.id}
              onSelect={() => toggle('animal', a.id)}
              leaveTrack={winter ? leaveTrack : null}
            />
          );
        })}
      {winter && <Snowfall still={covered} />}
    </section>
  );
}

/** Зверёк, а если он сидит в домике — пустое место в списке. */
function MaybeWanderer({ shown, ...props }: WandererProps & { shown: boolean }) {
  return shown ? <Wanderer {...props} /> : null;
}

/** Украшение на поляне (снеговик, санки): стоит на снегу в base, нажатия не ловит. */
function Decor({ place, children }: { place: ReturnType<typeof snowmanPlace>; children: ComponentChildren }) {
  const { x, y, w, h, base } = place;
  return (
    <div class="zoo-bush" style={{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, zIndex: Math.round(base) }}>
      {children}
    </div>
  );
}

function ZooBush({ box, winter, newYear }: { box: Box; winter: boolean; newYear: boolean }) {
  const bush = bellBush(box);
  return (
    <div class="zoo-bush" style={{ left: `${bush.x}px`, top: `${bush.y}px`, width: `${bush.w}px`, height: `${bush.h}px`, zIndex: Math.round(bush.base) }}>
      {newYear ? <NewYearTree /> : <BellBush winter={winter} />}
    </div>
  );
}

/** Колокольчик звенит: раскачивается из стороны в сторону. */
const BELL_SWING: Keyframe[] = [0, 24, -20, 15, -10, 5, 0].map((deg) => ({ transform: `rotate(${deg}deg)` }));
/** Фонарик будто потянули за цепочку: чуть опускается и возвращается. Верх цепочки остаётся на ветке. */
const LANTERN_TUG: Keyframe[] = [1, 1.04, 0.99, 1].map((s) => ({ transform: `scaleY(${s})` }));

interface HangingProps {
  box: Box;
  /** Место кнопки в рисунке куста. */
  area: typeof BELL_AREA;
  label: string;
  /** Включено ли (фонарик); у колокольчика нет. */
  pressed?: boolean;
  /** Движение от нажатия и сколько оно длится, мс. */
  frames: Keyframe[];
  duration: number;
  onPress: () => void;
  children: ComponentChildren;
}

/** Колокольчик или фонарик на ветке куста: двигается от каждого нажатия (frames). */
function Hanging({ box, area, label, pressed, frames, duration, onPress, children }: HangingProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const bush = bellBush(box);
  const u = bush.w / BUSH.w;
  const press = () => {
    ref.current?.querySelector('.zoo-bell-swing')?.animate(frames, { duration, easing: 'ease-in-out' });
    onPress();
  };
  return (
    <button
      ref={ref}
      class="zoo-bell"
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      style={{
        left: `${bush.x + area.x * u}px`,
        top: `${bush.y + area.y * u}px`,
        width: `${area.w * u}px`,
        height: `${area.h * u}px`,
        zIndex: BELL_Z,
      }}
      onClick={press}
    >
      {children}
    </button>
  );
}

interface WandererProps {
  animal: ZooAnimal;
  /** Дорога из домика или в домик. */
  phase: Phase;
  /** Домик его вида. */
  house: HouseBox;
  /** Вышел из домика и дошёл до своего места (out) или зашёл в домик (in). */
  onTransitDone: (animalId: string, dir: 'out' | 'in') => void;
  /** Открыть дверь домика этого вида на столько мс. */
  openDoor: (species: string, ms: number) => void;
  hidden: boolean;
  /** Откуда зверёк начинает гулять. Дальше он ходит где угодно; сюда — если рядом нет свободного места. */
  home: Point;
  /** Размер хомяка, px. */
  size: number;
  /** Во сколько раз этот зверёк крупнее хомяка. */
  scale: number;
  field: Field;
  spots: Map<string, Spot>;
  /** Поставленные лежанки и кубы: стоять на них нельзя (кроме своей лежанки, bed). */
  beds: readonly Spot[];
  /**
   * Лежанка, куда зверька позвали полежать: точка на подушке, px вольера. Он идёт туда и ложится,
   * не гуляет. Сняли (время вышло, заболел, отвели, лежанку переставили) — встаёт и идёт гулять.
   */
  bed: Point | null;
  /** Лёг в лежанку. */
  onBedReached: (animalId: string) => void;
  /** Отпустили из лежанки (или с дороги к ней), и он вылез и дошёл, куда пошёл: путь к лежанке свободен. */
  onBedLeft: (animalId: string) => void;
  onTap?: (animal: ZooAnimal) => void;
  /** Режим прогулки: нажатие выбирает зверька (onSelect), здоровый подпрыгивает, позу не меняет. */
  commanding: boolean;
  /** Включён волшебный куб: нажатие — только onTap, само оно ни позу, ни сердечко не меняет. */
  transforming: boolean;
  /** Горит фонарик: здоровый подпрыгивает и уходит домой (onTap), больной качает головой. */
  calling: boolean;
  selected: boolean;
  onSelect: () => void;
  /** Оставить отпечаток на снегу; null — не зима. */
  leaveTrack: ((kind: TrackKind, side: number, print: Print) => void) | null;
}

/**
 * Один зверёк. Раз в несколько секунд выбирает свободную точку в любой стороне от себя, дорога к которой тоже свободна, и идёт туда
 * (CSS transition по transform), переваливаясь (змея — плавно покачиваясь); иногда просто разворачивается. Свободной точки нет —
 * стоит на месте. Порядок наложения — по глубине: кто ниже, тот впереди.
 */
function Wanderer({
  animal,
  phase,
  house,
  onTransitDone,
  openDoor,
  hidden,
  home,
  size,
  scale,
  field,
  spots,
  beds,
  bed,
  onBedReached,
  onBedLeft,
  onTap,
  commanding,
  transforming,
  calling,
  selected,
  onSelect,
  leaveTrack,
}: WandererProps) {
  const { sick } = animal;
  /** Открыли приложение — стоит дома (home); выходит из домика — в двери. */
  const [pos, setPos] = useState<Point>(phase ? house.door : home);
  const [duration, setDuration] = useState(0);
  const [walking, setWalking] = useState(false);
  // Зверьки нарисованы мордочкой чуть влево; right — отражён.
  const [right, setRight] = useState(() => Math.random() < 0.5);
  const posRef = useRef(pos);
  const walkEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const boxRef = useRef<HTMLDivElement>(null);
  const hopRef = useRef<HTMLDivElement>(null);
  /** Поза после нажатия. Лёжа и клубочком зверёк отдыхает до restUntil, потом встаёт. */
  const [pose, setPose] = useState<Pose>('stand');
  const poseRef = useRef<Pose>('stand');
  const restUntil = useRef(0);
  const haloRef = useRef<HTMLDivElement>(null);
  const wasHidden = useRef(hidden);
  /** Сохранённое место зверька. Поменялось — его отвели на новое место (или зоопарк заменили): идти туда сразу. */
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
  /** Последняя лежанка, к которой он шёл: точка на подушке. Нужна тому, кто вылезает из неё и сразу уходит домой. */
  const lastBed = useRef<Point | null>(null);
  /** Когда вышедший из домика дойдёт до своего места, мс; null — ещё не вышел. */
  const enterUntil = useRef<number | null>(null);
  /** Дорога домой: к какой двери и когда дойдёт, мс; null — не идёт домой. */
  const homeTrip = useRef<{ key: string; at: number } | null>(null);
  const vanish = useRef<Animation | undefined>(undefined);
  /** Следующий отрезок дороги из нескольких (goPath). */
  const pathTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Сколько точек занятой дороги лежит в spots (ключи «id~0», «id~1»…) и когда их убрать. */
  const marked = useRef(0);
  const markEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Когда сообщить onBedLeft: отпустили из лежанки, а он ещё не отошёл. */
  const leftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Когда зверёк дойдёт, куда идёт, мс: до этого новую прогулку не начинать. */
  const arriveAt = useRef(0);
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
  /** Превращения, от которых ещё разлетаются квадратики. */
  const [puffs, setPuffs] = useState<number[]>([]);
  const wasBlocky = useRef(animal.blocky);
  const side = size * scale;
  const standBottom = ART_POINTS[animal.species].standBottom;
  /**
   * Лежачий и клубочек опущены на poseDrop: их низ там, где лапы стоящего, на (200 − standBottom) рисунка выше точки pos.
   * Жилец встаёт так, чтобы этот низ пришёлся на точку на подушке, как на review.html.
   */
  const bedLift = ((200 - standBottom) * side) / 200;

  useEffect(() => {
    spots.set(animal.id, { ...posRef.current, s: scale });
    return () => {
      clearTimeout(walkEnd.current);
      clearTimeout(pathTimer.current);
      clearTimeout(leftTimer.current);
      unmark();
      spots.delete(animal.id);
    };
  }, []);

  /** Где зверёк сейчас на самом деле (посреди прогулки — точка, до которой он дошёл). */
  const herePoint = (): Point => {
    const m = new DOMMatrix(getComputedStyle(boxRef.current!).transform);
    return { x: m.m41 + side / 2, y: m.m42 + side };
  };

  /** Дорога до последнего отпечатка на снегу; null — стоит или забирается в лежанку. */
  const trail = useRef<Trail | null>(null);
  /** Дошёл до here (точка зверька): оставить за собой следы. */
  const track = (here: Point) => {
    if (!leaveTrack || hidden) return;
    const kind: TrackKind = speciesGlides(animal.species) ? 'snake' : 'paw';
    const { step, gap, lift } = TRACKS[kind];
    const feet = { x: here.x, y: here.y - bedLift - lift * side };
    const next = leavePrints(trail.current ?? { at: feet, count: 0 }, feet, step * side, gap * side);
    trail.current = next.trail;
    for (const print of next.prints) leaveTrack(kind, side, print);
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
      trail.current = null;
      apply(pos.y);
      return;
    }
    const tick = () => {
      const here = herePoint();
      apply(here.y);
      track(here);
    };
    tick();
    const timer = setInterval(tick, Z_TICK);
    return () => clearInterval(timer);
  }, [walking, pos.x, pos.y, between, leaveTrack, hidden, side]);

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

  // Куб превратил зверька: рисунок сменился сразу, а «пуф» прячет смену.
  useLayoutEffect(() => {
    if (wasBlocky.current === animal.blocky) return;
    wasBlocky.current = animal.blocky;
    setPuffs((p) => [...p, (p.at(-1) ?? 0) + 1]);
    hopRef.current?.animate(
      [
        { transform: 'scale(0.55)' },
        { transform: 'scale(1.16)', offset: 0.5 },
        { transform: 'scale(0.95)', offset: 0.78 },
        { transform: 'scale(1)' },
      ],
      { duration: 480, easing: 'ease-out' },
    );
  }, [animal.blocky]);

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
     * mark — занять дорогу на время пути: соседи не пойдут через неё и не встанут на ней.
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
      const total = secs.reduce((a, b) => a + b, 0);
      arriveAt.current = Date.now() + total * 1000;
      if (mark) markEnd.current = setTimeout(unmark, total * 1000);
      const leg = (i: number) => {
        onLeg?.(i);
        move(points[i]!, secs[i]!, i === points.length - 1);
        if (i + 1 < points.length) pathTimer.current = setTimeout(() => leg(i + 1), secs[i]! * 1000);
      };
      leg(0);
      return total;
    };

    /** Идёт в точку; возвращает, сколько секунд займёт дорога. */
    const goTo = (target: Point, faster = 1): number => goPath([target], faster);

    const reach = size * WALK_REACH * (sick ? 0.5 : 1);
    /**
     * Прогулка от места, где зверёк сейчас, в любую сторону: туда, где свободно и место, и вся дорога. Мимо зверьков
     * проходит вплотную (PASS_GAP), лежанки и кубы обходит дальше. Возвращает, сколько секунд займёт; идти некуда — 0.
     */
    const stroll = (): number => {
      const from = posRef.current;
      const others = othersOf(spots, animal.id, null);
      const target = walkTarget(
        from,
        reach,
        field,
        Math.random,
        (to) =>
          isClear(to, others, size, WALK_GAP, scale) &&
          isWayClear(from, to, others, size, PASS_GAP, scale) &&
          isWayClear(from, to, beds, size, WALK_GAP, scale),
      );
      return target ? goPath([target], 1, undefined, true) : 0;
    };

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
      // Кто-то стоит вплотную (новый зверёк, или Майя отвела сюда другого) — отойти, а не разворачиваться.
      const tight = !isClear(posRef.current, othersOf(spots, animal.id, null), size, PASS_GAP, scale);
      let busy = 0;
      if (!sick && !tight && Math.random() < 0.2) setRight((r) => !r);
      else busy = stroll();
      next = setTimeout(step, (busy + (tight && !busy ? 1 : STROLL_PAUSE_MIN + Math.random() * STROLL_PAUSE_EXTRA) * slow) * 1000);
    };

    /** Соседи, которые стоят или куда-то идут, без занятых ими дорог: в двери идут по очереди, чужая дорога не мешает. */
    const neighbours = (ownBed: Point | null) => othersOf(new Map([...spots].filter(([id]) => !id.includes(WAY_MARK))), animal.id, ownBed);
    const gate = houseGate(house, field);

    if (phase === 'wait') {
      // Ждёт очереди внутри домика.
      posRef.current = house.door;
      setDuration(0);
      setPos(house.door);
      return;
    }

    if (phase === 'enter') {
      // Выходит из двери на край поляны, оттуда — на своё место в обход соседей (занято — рядом с ним).
      if (enterUntil.current === null) {
        hopRef.current?.animate(
          [
            { opacity: 0, transform: 'scale(0.4)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: DOOR_MS, easing: 'ease-out' },
        );
        const others = neighbours(null);
        const free = (p: Point) => isClear(p, others, size, WALK_GAP, scale);
        const target = free(home) ? home : (walkTarget(home, reach, field, Math.random, free) ?? home);
        const way = wayAround(gate, target, others, null, size, scale, bedLift, field) ?? [target];
        enterUntil.current = Date.now() + goPath([gate, ...way], SENT_FASTER, undefined, true) * 1000;
      }
      next = setTimeout(() => onTransitDone(animal.id, 'out'), Math.max(0, enterUntil.current - Date.now()));
      return () => clearTimeout(next);
    }

    if (phase === 'leave') {
      // Уходит домой: в обход соседей к краю поляны напротив двери, потом в дверь. Лежал в лежанке — сначала вылезает
      // через задний бортик.
      const key = `${house.door.x},${house.door.y},${size}`;
      if (homeTrip.current?.key !== key) {
        const ownBed = betweenRef.current !== null ? lastBed.current : null;
        const z = betweenRef.current;
        const released = bedTrip.current !== null;
        bedTrip.current = null;
        inBedRef.current = false;
        setInBed(false);
        const climb = ownBed ? [bedEntry(ownBed, size, bedLift)] : [];
        stopHere();
        const from = climb[0] ?? posRef.current;
        const way = wayAround(from, gate, neighbours(ownBed), ownBed, size, scale, bedLift, field) ?? [gate];
        const sec = goPath([...climb, ...way, house.door], SENT_FASTER, (i) => setBetween(ownBed && i === 0 ? z : null), true);
        homeTrip.current = { key, at: Date.now() + sec * 1000 };
        if (released) onBedLeft(animal.id);
      }
      const left = homeTrip.current!.at - Date.now();
      const door = setTimeout(() => openDoor(animal.species, DOOR_APPROACH + DOOR_MS), Math.max(0, left - DOOR_APPROACH));
      next = setTimeout(() => {
        vanish.current = hopRef.current?.animate(
          [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.4)' },
          ],
          { duration: DOOR_MS, easing: 'ease-in', fill: 'forwards' },
        );
        next = setTimeout(() => onTransitDone(animal.id, 'in'), DOOR_MS);
      }, Math.max(0, left));
      return () => {
        clearTimeout(door);
        clearTimeout(next);
      };
    }

    // Шёл домой, но его снова выпустили: останавливается и гуляет дальше.
    const turnedBack = homeTrip.current !== null;
    homeTrip.current = null;
    if (turnedBack) vanish.current?.cancel();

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
        lastBed.current = { x: bed.x, y: bed.y };
        bedTrip.current = { key, bed: { x: bed.x, y: bed.y }, z, at: Date.now() + sec * 1000 };
      }
      if (inBedRef.current) return;
      const lieDown = () => {
        const cosy = BED_POSES[Math.floor(Math.random() * BED_POSES.length)]!;
        poseRef.current = cosy;
        setPose(cosy);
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
    // Вылез из лежанки или шёл в неё, а его отпустили, — гуляет дальше оттуда, где он сейчас.
    // На это место поставили лежанку или куб, или вольер стал меньше, и он за краем, — отходит.
    // В остальном перестройка вольера (новый зверёк) его не трогает: что начал, то и доходит.
    const trip = bedTrip.current;
    bedTrip.current = null;
    if (inBedRef.current) {
      inBedRef.current = false;
      setInBed(false);
    }
    const p = posRef.current;
    const lost =
      turnedBack ||
      p.x < field.left || p.x > field.right || p.y < field.top || p.y > field.bottom || !isClear(p, beds, size, WALK_GAP, scale);
    // Отвели — ровно туда, куда нажала Майя; дом — место, отодвинутое от лежанок, кубов и чужих домов.
    const wanted = placeIn(animal.x, animal.y, field);
    const sentTo = isClear(wanted, beds, size, WALK_GAP, scale) ? wanted : home;
    // Был в лежанке, и она на месте, — вылезает назад через задний бортик и оттуда идёт в обход соседей и лежанки
    // (отвели, а дороги нет — вокруг лежанки, как пришёл бы по bedWay; гулять некуда — постоит за лежанкой).
    // Лежанку переставили — её тут уже нет, идёт напрямик.
    const climbOut = trip !== null && betweenRef.current !== null && beds.some((b) => Math.hypot(b.x - trip.bed.x, b.y - trip.bed.y) < 1);
    let first = 0;
    if (climbOut) {
      const entry = bedEntry(trip.bed, size, bedLift);
      const others = othersOf(spots, animal.id, trip.bed);
      const around = (to: Point) => wayAround(entry, to, others, trip.bed, size, scale, bedLift, field);
      let way: Point[];
      if (sent) {
        const back = around(sentTo);
        way = back ? [entry, ...back] : [...bedWay(trip.bed, sentTo, size, scale, bedLift, field).reverse(), sentTo];
      } else {
        let back: Point[] | null = null;
        walkTarget(entry, reach, field, Math.random, (to) => {
          if (!isClear(to, others, size, WALK_GAP, scale) || !isClear(to, beds, size, WALK_GAP, scale)) return false;
          back = around(to);
          return back !== null;
        });
        way = [entry, ...(back ?? [])];
      }
      first = goPath(way, sent ? SENT_FASTER : 1, (i) => setBetween(i === 0 ? trip.z : null), true);
    } else {
      setBetween(null);
      if (trip || sent || lost) {
        // Мог быть посреди дороги: новая начинается там, где он сейчас.
        stopHere();
        first = sent ? goTo(sentTo, SENT_FASTER) : stroll() || (lost ? goTo(home) : 0);
      }
    }
    first = Math.max(first, (arriveAt.current - Date.now()) / 1000);
    // Отпустили из лежанки или с дороги к ней — дошёл, куда пошёл, и путь к лежанке свободен для следующего.
    if (trip) {
      clearTimeout(leftTimer.current);
      leftTimer.current = setTimeout(() => onBedLeft(animal.id), first * 1000);
    }
    // Разброс — на всю паузу: иначе, когда открыли приложение или пришёл новый зверёк, все пошли бы разом.
    next = setTimeout(step, (first + Math.random() * (STROLL_PAUSE_MIN + STROLL_PAUSE_EXTRA) * slow) * 1000);
    return () => clearTimeout(next);
  }, [home.x, home.y, size, scale, sick, field.left, field.right, field.top, field.bottom, place, beds, bed?.x, bed?.y, phase, house.door.x, house.door.y]);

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
    unmark();
    arriveAt.current = 0;
    posRef.current = here;
    spots.set(animal.id, { ...here, s: scale });
    setDuration(0);
    setPos(here);
    setWalking(false);
  };

  const tap = () => {
    onTap?.(animal);
    if (transforming) return;
    if (commanding) onSelect();
    if (calling && sick) {
      hopRef.current?.animate(
        [0, -7, 7, -6, 5, 0].map((x) => ({ transform: `translateX(${x}%)` })),
        { duration: 650, easing: 'ease-in-out' },
      );
    }
    if (sick) return;
    // Жилец лежанки не встаёт: над ним ещё одно сердечко. Идущий в лежанку только подпрыгивает.
    if (inBedRef.current && !calling) {
      addHeart();
      return;
    }
    if (commanding || calling || bed || phase || betweenRef.current !== null || Math.random() < 0.5) {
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
  // Сердечко — над головой жильца (bedHeartSpot от точки на подушке; она на bedLift выше pos).
  const k = size / 200;
  const heartAt = bedHeartSpot(animal.species, shown);
  return (
    <div
      ref={boxRef}
      class={`zoo-animal${sick ? ' zoo-sick' : ''}${hidden ? ' zoo-hidden' : ''}${selected ? ' zoo-selected' : ''}${phase === 'wait' ? ' zoo-hidden' : ''}`}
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
              <Animal species={animal.species} coloring={animal.coloring} sick={sick} pose={shown} blocky={animal.blocky} />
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
      {puffs.map((id) => (
        <Puff key={id} side={side} onDone={() => setPuffs((p) => p.filter((x) => x !== id))} />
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

/** «Пуф» превращения: квадратики разлетаются от середины зверька и тают. side — сторона его квадрата, px. */
function Puff({ side, onDone }: { side: number; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const flights = [...ref.current!.children].map((el, i) => {
      const angle = ((i + Math.random() * 0.6) / PUFF_COUNT) * 2 * Math.PI;
      const far = side * (0.38 + Math.random() * 0.22);
      const to = `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far * 0.85}px)`;
      return el.animate(
        [
          { transform: 'translate(0, 0) scale(1.5)', opacity: 1 },
          { transform: `${to} scale(1)`, opacity: 1, offset: 0.6 },
          { transform: `${to} translateY(${side * 0.06}px) scale(0.4)`, opacity: 0 },
        ],
        { duration: PUFF_MS, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)', fill: 'forwards' },
      );
    });
    flights[0]!.onfinish = onDone;
    return () => flights.forEach((a) => a.cancel());
  }, []);
  return (
    <div ref={ref} class="zoo-puff" aria-hidden="true">
      {Array.from({ length: PUFF_COUNT }, (_, i) => (
        <span key={i} style={{ width: `${side * 0.09}px`, height: `${side * 0.09}px`, background: PUFF_COLORS[i % PUFF_COLORS.length] }} />
      ))}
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

/** Приз подпрыгивает: на него нажали. */
const PRIZE_HOP: Keyframe[] = [
  { transform: 'translateY(0) scale(1, 1)' },
  { transform: 'translateY(0) scale(1.06, 0.92)', offset: 0.15 },
  { transform: 'translateY(-12%) scale(0.97, 1.04)', offset: 0.45 },
  { transform: 'translateY(0) scale(1.04, 0.94)', offset: 0.75 },
  { transform: 'translateY(0) scale(1, 1)' },
];

/** Приз поставили или переставили — «плюхается» на новое место. */
function usePlop(at: Point, animate: (frames: Keyframe[], duration: number) => void): void {
  const where = `${Math.round(at.x)},${Math.round(at.y)}`;
  const shownAt = useRef(where);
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
  const animate = (frames: Keyframe[], duration: number) => {
    for (const el of [backRef.current, frontRef.current]) el?.animate(frames, { duration, easing: 'ease-out' });
  };
  usePlop(at, animate);

  const tap = () => {
    if (!selectable) return;
    onSelect?.();
    animate(PRIZE_HOP, 520);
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

interface ZooCubeProps {
  /** Середина нижнего края куба (начало координат CUBE), px вольера. */
  at: Point;
  /** px на единицу рисунка: размер хомяка / 200, крупнее в CUBE_SIZE раз. */
  k: number;
  z: number;
  /** Ждёт, куда его поставят: пульсирует поверх всех, нажатия проходят на траву. */
  waiting?: boolean;
  /** Можно включить и выключить нажатием (onPress). */
  selectable?: boolean;
  lit?: boolean;
  onPress?: () => void;
}

/** Волшебный куб на траве. Включён — светится и пульсирует, пока Майя превращает зверьков. */
function ZooCube({ at, k, z, waiting = false, selectable = false, lit = false, onPress }: ZooCubeProps) {
  const partRef = useRef<HTMLDivElement>(null);
  const animate = (frames: Keyframe[], duration: number) => {
    partRef.current?.animate(frames, { duration, easing: 'ease-out' });
  };
  usePlop(at, animate);
  const tap = () => {
    if (!selectable) return;
    onPress?.();
    animate(PRIZE_HOP, 520);
  };
  return (
    <div
      class={`zoo-cube${waiting ? ' zoo-cube-waiting' : ''}${selectable ? ' zoo-cube-selectable' : ''}${lit ? ' zoo-cube-lit' : ''}`}
      style={{
        width: `${(CUBE.right - CUBE.left) * k}px`,
        height: `${(CUBE.bottom - CUBE.top) * k}px`,
        transform: `translate3d(${at.x + CUBE.left * k}px, ${at.y + CUBE.top * k}px, 0)`,
        zIndex: z,
      }}
      onPointerDown={tap}
    >
      <div class="zoo-halo" />
      <div ref={partRef} class="zoo-part zoo-cube-part">
        <svg viewBox={`${CUBE.left} ${CUBE.top} ${CUBE.right - CUBE.left} ${CUBE.bottom - CUBE.top}`} aria-hidden="true">
          <Cube lit={lit} />
        </svg>
      </div>
    </div>
  );
}
