// Лужайка вольера: деревянный забор сверху, кусты, камушки, пучки травы, цветочки. Только украшения:
// лежат под зверьками и не ловят нажатия. Трава — фон .enclosure в styles.css.
// Зимой (SPEC.md, «Зима») травы и цветов нет, на заборе, кустах и камнях снег и украшения (winter.tsx).
// Места заданы в долях вольера: left/top — точка, где предмет стоит (середина нижнего края), width — доля ширины.

import type { ComponentChildren } from 'preact';
import { BushWinter, RockSnow, Sparkles, WinterFence } from './winter';

const WOOD = '#e2ad6f';
const WOOD_DARK = '#a8703e';
const LEAF = '#5fae4e';
const LEAF_LIGHT = '#7fc568';
const LEAF_DARK = '#3f7f35';
const BLADE = '#5aa548';

interface Place {
  left: number;
  top: number;
  width: number;
}

const BUSHES: (Place & { berries: boolean })[] = [
  { left: 6, top: 15, width: 17, berries: true },
  { left: 95, top: 14, width: 14, berries: true },
];

const ROCKS: Place[] = [
  { left: 27, top: 96, width: 8 },
  { left: 75, top: 58, width: 5 },
];

const TUFTS: Place[] = [
  { left: 22, top: 30, width: 4 },
  { left: 44, top: 22, width: 3.5 },
  { left: 75, top: 26, width: 4 },
  { left: 35, top: 52, width: 4.5 },
  { left: 62, top: 45, width: 3.5 },
  { left: 12, top: 62, width: 4 },
  { left: 90, top: 80, width: 4.5 },
  { left: 50, top: 74, width: 4 },
  { left: 28, top: 88, width: 3.5 },
  { left: 70, top: 93, width: 4 },
];

const FLOWERS: (Place & { petals: string })[] = [
  { left: 17, top: 41, width: 2.4, petals: '#ffffff' },
  { left: 53, top: 35, width: 2, petals: '#ffd1e3' },
  { left: 86, top: 38, width: 2.4, petals: '#ffffff' },
  { left: 40, top: 66, width: 2.2, petals: '#fff1a8' },
  { left: 66, top: 82, width: 2.4, petals: '#ffd1e3' },
  { left: 20, top: 76, width: 2, petals: '#ffffff' },
];

/** newYear — на снегу искорки. */
export function Lawn({ winter = false, newYear = false }: { winter?: boolean; newYear?: boolean }) {
  return (
    <div class="lawn" aria-hidden="true">
      <Fence />
      {winter && <WinterFence />}
      {newYear && <Sparkles />}
      {!winter &&
        TUFTS.map((p, i) => (
          <Item key={`t${i}`} place={p} viewBox="0 0 40 30">
            <Tuft />
          </Item>
        ))}
      {!winter &&
        FLOWERS.map((p, i) => (
          <Item key={`f${i}`} place={p} viewBox="0 0 30 30">
            <Flower petals={p.petals} />
          </Item>
        ))}
      {ROCKS.map((p, i) => (
        <Item key={`r${i}`} place={p} viewBox="0 0 120 80">
          <Rock />
          {winter && <RockSnow />}
        </Item>
      ))}
      {BUSHES.map((p, i) => (
        <Item key={`b${i}`} place={p} viewBox="0 0 200 130">
          <Bush berries={p.berries && !winter} />
          {winter && <BushWinter />}
        </Item>
      ))}
    </div>
  );
}

/** Предмет на лужайке: стоит серединой нижнего края в точке (left%, top%). */
function Item({ place, viewBox, children }: { place: Place; viewBox: string; children: ComponentChildren }) {
  return (
    <svg class="lawn-item" viewBox={viewBox} style={{ left: `${place.left}%`, top: `${place.top}%`, width: `${place.width}%` }}>
      {children}
    </svg>
  );
}

/** Забор по верхнему краю: две перекладины и столбики с острым верхом. Растягивается на всю ширину. */
function Fence() {
  const posts = Array.from({ length: 15 }, (_, i) => 20 + i * 68.5);
  return (
    <svg class="lawn-fence" viewBox="0 0 1000 100" preserveAspectRatio="none">
      <g fill={WOOD} stroke={WOOD_DARK} stroke-width={3} vector-effect="non-scaling-stroke" stroke-linejoin="round">
        <rect x={-10} y={34} width={1020} height={13} vector-effect="non-scaling-stroke" />
        <rect x={-10} y={64} width={1020} height={13} vector-effect="non-scaling-stroke" />
        {posts.map((x) => (
          <path key={x} d={`M${x - 11} 96 L${x - 11} 16 L${x} 4 L${x + 11} 16 L${x + 11} 96 Z`} vector-effect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

/** Куст из нескольких шаров с общей обводкой, светлые блики, иногда ягодки. */
function Bush({ berries }: { berries: boolean }) {
  const balls = () => (
    <>
      <circle cx={52} cy={80} r={42} />
      <circle cx={100} cy={58} r={50} />
      <circle cx={150} cy={80} r={42} />
      <ellipse cx={100} cy={100} rx={86} ry={28} />
    </>
  );
  return (
    <g>
      <ellipse cx={100} cy={124} rx={88} ry={6} fill="#000000" opacity={0.1} />
      <g fill={LEAF} stroke={LEAF_DARK} stroke-width={6} stroke-linejoin="round">
        {balls()}
      </g>
      <g fill={LEAF}>{balls()}</g>
      <g fill={LEAF_LIGHT}>
        <ellipse cx={88} cy={36} rx={20} ry={11} transform="rotate(-20 88 36)" />
        <ellipse cx={40} cy={66} rx={13} ry={8} transform="rotate(-30 40 66)" />
        <ellipse cx={146} cy={62} rx={13} ry={8} transform="rotate(-20 146 62)" />
      </g>
      {berries && (
        <g fill="#ff7da3" stroke="#c94f74" stroke-width={2}>
          <circle cx={70} cy={70} r={6} />
          <circle cx={118} cy={46} r={6} />
          <circle cx={136} cy={92} r={6} />
          <circle cx={92} cy={96} r={5} />
        </g>
      )}
    </g>
  );
}

function Rock() {
  return (
    <g>
      <ellipse cx={60} cy={74} rx={54} ry={6} fill="#000000" opacity={0.12} />
      <path d="M8 72 C4 50 22 26 48 20 C74 14 104 28 112 52 C116 64 112 72 104 74 L16 74 C12 74 9 73 8 72 Z" fill="#cdc6ba" stroke="#8f877b" stroke-width={4} stroke-linejoin="round" />
      <path d="M30 40 C40 30 56 27 68 30" fill="none" stroke="#ece7de" stroke-width={6} stroke-linecap="round" />
      <path d="M78 58 C86 56 94 58 98 62" fill="none" stroke="#a89f92" stroke-width={3} stroke-linecap="round" />
    </g>
  );
}

/** Пучок травы, viewBox 0 0 40 30. Нужен и иконке приложения (src/dev/icon.tsx). */
export function Tuft() {
  return (
    <path
      d="M6 30 Q8 16 2 6 Q12 14 14 30 M14 30 Q16 10 20 0 Q22 12 22 30 M22 30 Q26 14 36 8 Q30 18 30 30"
      fill="none"
      stroke={BLADE}
      stroke-width={3}
      stroke-linecap="round"
    />
  );
}

/** Цветок, viewBox 0 0 30 30. */
export function Flower({ petals }: { petals: string }) {
  return (
    <g>
      <path d="M15 30 Q14 24 15 18" fill="none" stroke={BLADE} stroke-width={2} stroke-linecap="round" />
      <g fill={petals} stroke="#d9c8b4" stroke-width={1}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx={15} cy={7.5} rx={4} ry={5.5} transform={`rotate(${a} 15 13)`} />
        ))}
      </g>
      <circle cx={15} cy={13} r={3.6} fill="#ffc83d" stroke="#e0a21c" stroke-width={1} />
    </g>
  );
}
