// Вольер: лужайка и зверьки, которые неспешно бродят вокруг своего дома.
// Дом — сохранённое место зверька (x, y), раздвинутое так, чтобы соседи не налезали друг на друга (ui/layout.ts).
// Прогулки только на экране: в состояние они не записываются, после перезагрузки зверёк снова у дома.
// В режиме прогулки (SPEC.md, «Режим прогулки») нажатие на зверька выбирает его, нажатие на траву —
// новое место: onMove сохраняет его как x, y зверька, дом переезжает туда, и зверёк идёт к нему.
// Лежанки (SPEC.md, «Лежанка»): поставленные стоят на траве, дома и прогулки зверьков их обходят; первая
// непоставленная пульсирует посреди вольера, нажатие на траву ставит её (onPlacePrize). В режиме прогулки
// поставленную лежанку можно выбрать и переставить, как зверька.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { BedBack, BedFront } from '../art/bed';
import { POSES, type Pose } from '../art/common';
import { Lawn } from '../art/lawn';
import { ART_POINTS, BED, poseDrop } from '../art/points';
import { speciesGlides, speciesSize } from '../config/species';
import type { Prize, Animal as ZooAnimal } from '../model/types';
import {
  BED_SPOT,
  freeWanderTarget,
  HOME_GAP,
  isClear,
  layoutAnimals,
  placeIn,
  shareIn,
  type Box,
  type Field,
  type Gap,
  type Point,
  type Spot,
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
/** Слой непоставленной лежанки: над всеми зверьками (их z-index — глубина, меньше высоты вольера), под значками. */
const WAITING_Z = 3000;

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
            at={layout.beds[i]!}
            k={k}
            z={Math.round(layout.beds[i]!.y)}
            selectable={commanding && !waiting}
            selected={chosen?.kind === 'bed' && chosen.id === p.id}
            onSelect={() => toggle('bed', p.id)}
          />
        ))}
      {layout && waiting && <ZooBed key={waiting.id} at={placeIn(0.5, 0.5, layout.bedField)} k={k} z={WAITING_Z} waiting />}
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
  /** Поставленные лежанки: стоять на них нельзя. */
  beds: readonly Spot[];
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
function Wanderer({ animal, hidden, home, size, scale, radius, field, spots, beds, onTap, commanding, selected, onSelect }: WandererProps) {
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

  useEffect(() => {
    spots.set(animal.id, { ...posRef.current, s: scale });
    return () => {
      clearTimeout(walkEnd.current);
      spots.delete(animal.id);
    };
  }, []);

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

    /** Идёт в точку; возвращает, сколько секунд займёт дорога. faster — во сколько раз быстрее прогулки. */
    const goTo = (target: Point, faster = 1): number => {
      standUp();
      const from = posRef.current;
      const sec = Math.max(0.6, Math.hypot(target.x - from.x, target.y - from.y) / (SPEED * faster)) * slow;
      if (Math.abs(target.x - from.x) > 2) setRight(target.x > from.x);
      posRef.current = target;
      spots.set(animal.id, { ...target, s: scale });
      setDuration(sec);
      setPos(target);
      setWalking(true);
      clearTimeout(walkEnd.current);
      walkEnd.current = setTimeout(() => setWalking(false), sec * 1000);
      return sec;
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
      let busy = 0;
      if (!sick && Math.random() < 0.2) setRight((r) => !r);
      else {
        const r = sick ? radius / 2 : radius;
        const others = [...spots].flatMap(([id, p]) => (id === animal.id ? [] : [p]));
        const target = freeWanderTarget(home, r, field, others, size, WALK_GAP, Math.random, undefined, scale);
        if (target) busy = goTo(target);
      }
      next = setTimeout(step, (busy + (2 + Math.random() * 4) * slow) * 1000);
    };

    // Зверька отвели на новое место — идёт туда сразу, даже если это рядом.
    // Вольер перестроился (новый зверёк, другой размер экрана) — сначала к новому дому.
    // На это место поставили лежанку — тоже к дому: дом от лежанки уже отодвинут.
    const sent = place !== placeRef.current;
    placeRef.current = place;
    const p = posRef.current;
    const away =
      Math.hypot(p.x - home.x, p.y - home.y) > radius ||
      p.x < field.left ||
      p.x > field.right ||
      p.y < field.top ||
      p.y > field.bottom ||
      !isClear(p, beds, size, WALK_GAP, scale);
    const first = sent ? goTo(home, SENT_FASTER) : away ? goTo(home) : 0;
    next = setTimeout(step, (first + Math.random() * 4 * slow) * 1000);
    return () => clearTimeout(next);
  }, [home.x, home.y, radius, size, scale, sick, field.left, field.right, field.top, field.bottom, place, beds]);

  const side = size * scale;

  /** Остановиться там, где зверёк сейчас (посреди прогулки — в точке, до которой он дошёл). */
  const stopHere = () => {
    const m = new DOMMatrix(getComputedStyle(boxRef.current!).transform);
    const here = { x: m.m41 + side / 2, y: m.m42 + side };
    clearTimeout(walkEnd.current);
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
    if (commanding || Math.random() < 0.5) {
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
  return (
    <div
      ref={boxRef}
      class={`zoo-animal${sick ? ' zoo-sick' : ''}${hidden ? ' zoo-hidden' : ''}${selected ? ' zoo-selected' : ''}`}
      style={{
        width: `${side}px`,
        height: `${side}px`,
        transform: `translate3d(${pos.x - side / 2}px, ${pos.y - side}px, 0)`,
        transitionDuration: `${duration}s`,
        zIndex: Math.round(pos.y),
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
    </div>
  );
}

interface ZooBedProps {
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
 * Лежанка на траве: два слоя, BedBack и BedFront, с z-index по глубине — в шаге 14 зверёк ляжет между ними.
 * Поставили или переставили — «плюхается» на новое место.
 */
function ZooBed({ at, k, z, waiting = false, selectable = false, selected = false, onSelect }: ZooBedProps) {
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
            <BedBack />
          </svg>
        </div>
      </div>
      <div class={cls} style={style(z + 1)} onPointerDown={tap}>
        <div ref={frontRef} class="zoo-part zoo-bed-part">
          <svg viewBox={viewBox} aria-hidden="true">
            <BedFront />
          </svg>
        </div>
      </div>
    </>
  );
}
