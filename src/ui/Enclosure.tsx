// Вольер: лужайка и зверьки, которые неспешно бродят вокруг своего дома.
// Дом — сохранённое место зверька (x, y), раздвинутое так, чтобы соседи не налезали друг на друга (ui/layout.ts).
// Прогулки только на экране: в состояние они не записываются, после перезагрузки зверёк снова у дома.
// В режиме прогулки (SPEC.md, «Режим прогулки») нажатие на зверька выбирает его, нажатие на траву —
// новое место: onMove сохраняет его как x, y зверька, дом переезжает туда, и зверёк идёт к нему.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { POSES, type Pose } from '../art/common';
import { Lawn } from '../art/lawn';
import { ART_POINTS, poseDrop } from '../art/points';
import { speciesGlides, speciesSize } from '../config/species';
import type { Animal as ZooAnimal } from '../model/types';
import { freeWanderTarget, HOME_GAP, layoutAnimals, type Box, type Field, type Gap, type Point, type Spot } from './layout';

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
}

const NONE: ReadonlySet<string> = new Set();

export function Enclosure({ animals, onAnimalTap, healMode = false, hiddenIds = NONE, walkMode = false, onMove }: EnclosureProps) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  /** Где стоит или куда идёт каждый зверёк: по этим точкам соседи выбирают, куда пойти. */
  const spots = useRef(new Map<string, Spot>()).current;
  const commanding = walkMode && !healMode;
  /** Выбранный в режиме прогулки зверёк: следующее нажатие на траву отведёт его туда. */
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!commanding) setSelected(null);
  }, [commanding]);
  const chosen = commanding && selected && animals.some((a) => a.id === selected && !hiddenIds.has(a.id)) ? selected : null;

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
  const layout = useMemo(
    () => (box ? layoutAnimals(animals.map((a) => ({ x: a.x, y: a.y, scale: speciesSize(a.species) })), box) : null),
    [placesKey, box],
  );

  /** Нажатие на траву (не на зверька), когда зверёк выбран: туда встанут его лапы. */
  const onLawnDown = (e: PointerEvent) => {
    if (!chosen || !layout || (e.target as Element | null)?.closest('.zoo-animal')) return;
    const i = animals.findIndex((a) => a.id === chosen);
    const f = layout.fields[i]!;
    const r = ref.current!.getBoundingClientRect();
    const share = (v: number, lo: number, hi: number) => (hi > lo ? (v - lo) / (hi - lo) : 0.5);
    setSelected(null);
    onMove?.(animals[i]!, share(e.clientX - r.left, f.left, f.right), share(e.clientY - r.top, f.top, f.bottom));
  };

  const classes = ['enclosure', healMode && 'heal-mode', commanding && 'walk-mode'].filter(Boolean).join(' ');
  return (
    <section ref={ref} class={classes} aria-label="Вольер" onPointerDown={onLawnDown}>
      <Lawn />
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
            onTap={onAnimalTap}
            commanding={commanding}
            selected={a.id === chosen}
            onSelect={() => setSelected((s) => (s === a.id ? null : a.id))}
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
function Wanderer({ animal, hidden, home, size, scale, radius, field, spots, onTap, commanding, selected, onSelect }: WandererProps) {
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
    const sent = place !== placeRef.current;
    placeRef.current = place;
    const p = posRef.current;
    const away =
      Math.hypot(p.x - home.x, p.y - home.y) > radius || p.x < field.left || p.x > field.right || p.y < field.top || p.y > field.bottom;
    const first = sent ? goTo(home, SENT_FASTER) : away ? goTo(home) : 0;
    next = setTimeout(step, (first + Math.random() * 4 * slow) * 1000);
    return () => clearTimeout(next);
  }, [home.x, home.y, radius, size, scale, sick, field.left, field.right, field.top, field.bottom, place]);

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
