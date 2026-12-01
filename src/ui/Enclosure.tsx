// Вольер: лужайка и зверьки, которые неспешно бродят вокруг своего дома.
// Дом — сохранённое место зверька (x, y), раздвинутое так, чтобы соседи не налезали друг на друга (ui/layout.ts).
// Прогулки только на экране: в состояние они не записываются, после перезагрузки зверёк снова у дома.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Animal } from '../art/Animal';
import { Lawn } from '../art/lawn';
import type { Animal as ZooAnimal } from '../model/types';
import { freeWanderTarget, HOME_GAP, layoutAnimals, type Box, type Field, type Gap, type Point } from './layout';

/** Скорость прогулки здорового зверька, px/с. */
const SPEED = 36;
/** Больной всё делает в 4 раза реже и медленнее. */
const SICK_SLOW = 4;
/**
 * Сколько места зверёк оставляет до соседей, выбирая, куда пойти: столько же, сколько между домами.
 * Без этого 20 зверьков налезали друг на друга в среднем 2.4 пары, с этим — 0 (сравнивали на review.html).
 */
const WALK_GAP: Gap = HOME_GAP;

export interface EnclosureProps {
  animals: readonly ZooAnimal[];
  /** Нажатие на зверька. Здоровый ещё и подпрыгивает сам. */
  onAnimalTap?: (animal: ZooAnimal) => void;
}

export function Enclosure({ animals, onAnimalTap }: EnclosureProps) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  /** Где стоит или куда идёт каждый зверёк: по этим точкам соседи выбирают, куда пойти. */
  const spots = useRef(new Map<string, Point>()).current;

  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setBox((old) => (old && old.w === el.clientWidth && old.h === el.clientHeight ? old : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Раскладка меняется, только когда меняются места или размер вольера (а не, например, болезнь).
  const placesKey = animals.map((a) => `${a.x},${a.y}`).join(';');
  const layout = useMemo(() => (box ? layoutAnimals(animals, box) : null), [placesKey, box]);

  return (
    <section ref={ref} class="enclosure" aria-label="Вольер">
      <Lawn />
      {layout &&
        animals.map((a, i) => (
          <Wanderer
            key={a.id}
            animal={a}
            home={layout.homes[i]!}
            size={layout.size}
            radius={layout.radius}
            field={layout.field}
            spots={spots}
            onTap={onAnimalTap}
          />
        ))}
    </section>
  );
}

interface WandererProps {
  animal: ZooAnimal;
  home: Point;
  size: number;
  radius: number;
  field: Field;
  spots: Map<string, Point>;
  onTap?: (animal: ZooAnimal) => void;
}

/**
 * Один зверёк. Раз в несколько секунд выбирает точку рядом с домом, где нет соседей, и идёт туда
 * (CSS transition по transform), переваливаясь; иногда просто разворачивается. Свободной точки нет —
 * стоит на месте. Порядок наложения — по глубине: кто ниже, тот впереди.
 */
function Wanderer({ animal, home, size, radius, field, spots, onTap }: WandererProps) {
  const { sick } = animal;
  const [pos, setPos] = useState<Point>(home);
  const [duration, setDuration] = useState(0);
  const [walking, setWalking] = useState(false);
  // Хомяк нарисован мордочкой чуть влево; right — отражён.
  const [right, setRight] = useState(() => Math.random() < 0.5);
  const posRef = useRef(home);
  const walkEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    spots.set(animal.id, posRef.current);
    return () => {
      clearTimeout(walkEnd.current);
      spots.delete(animal.id);
    };
  }, []);

  useEffect(() => {
    const slow = sick ? SICK_SLOW : 1;
    let next: ReturnType<typeof setTimeout>;

    /** Идёт в точку; возвращает, сколько секунд займёт дорога. */
    const goTo = (target: Point): number => {
      const from = posRef.current;
      const sec = Math.max(0.6, Math.hypot(target.x - from.x, target.y - from.y) / SPEED) * slow;
      if (Math.abs(target.x - from.x) > 2) setRight(target.x > from.x);
      posRef.current = target;
      spots.set(animal.id, target);
      setDuration(sec);
      setPos(target);
      setWalking(true);
      clearTimeout(walkEnd.current);
      walkEnd.current = setTimeout(() => setWalking(false), sec * 1000);
      return sec;
    };

    const step = () => {
      let busy = 0;
      if (!sick && Math.random() < 0.2) setRight((r) => !r);
      else {
        const r = sick ? radius / 2 : radius;
        const others = [...spots].flatMap(([id, p]) => (id === animal.id ? [] : [p]));
        const target = freeWanderTarget(home, r, field, others, size, WALK_GAP, Math.random);
        if (target) busy = goTo(target);
      }
      next = setTimeout(step, (busy + (2 + Math.random() * 4) * slow) * 1000);
    };

    // Вольер перестроился (новый зверёк, другой размер экрана) — сначала к новому дому.
    const p = posRef.current;
    const away =
      Math.hypot(p.x - home.x, p.y - home.y) > radius || p.x < field.left || p.x > field.right || p.y < field.top || p.y > field.bottom;
    const first = away ? goTo(home) : 0;
    next = setTimeout(step, (first + Math.random() * 4 * slow) * 1000);
    return () => clearTimeout(next);
  }, [home.x, home.y, radius, size, sick, field.left, field.right, field.top, field.bottom]);

  const tap = () => {
    onTap?.(animal);
    if (sick) return;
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
  };

  return (
    <div
      class="zoo-animal"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        transform: `translate3d(${pos.x - size / 2}px, ${pos.y - size}px, 0)`,
        transitionDuration: `${duration}s`,
        zIndex: Math.round(pos.y),
      }}
      onPointerDown={tap}
    >
      <div ref={hopRef} class="zoo-part">
        <div class={right ? 'zoo-part zoo-face zoo-face-right' : 'zoo-part zoo-face'}>
          <div class={`zoo-part${walking ? (sick ? ' zoo-walk zoo-walk-slow' : ' zoo-walk') : ''}`}>
            <Animal species={animal.species} coloring={animal.coloring} sick={sick} pose="stand" />
          </div>
        </div>
      </div>
    </div>
  );
}
