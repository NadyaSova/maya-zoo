// Кубические зверьки: все виды из квадратиков. В них превращает волшебный куб (SPEC.md, «Волшебный куб»).
// Рисунок — сетка символов, каждый символ — цвет из палитры вида (те же палитры, что у обычных рисунков),
// поэтому все раскраски и бледность больного получаются сами.
// Координаты — как у обычных рисунков: 200×200, нижний край позы там же, где у обычного (src/art/points.ts).

import type { ColoringId, SpeciesId } from '../config/species';
import { CAT_COLORINGS } from './cat';
import { mix, paler, type ArtProps, type Pose } from './common';
import { HAMSTER_COLORINGS } from './hamster';
import { CELL, Pixels, type PixelColors } from './pixels';
import { SNAKE_COLORINGS } from './snake';
import { TIGER_COLORINGS } from './tiger';
import { WEASEL_COLORINGS } from './weasel';
import { WOMBAT_COLORINGS } from './wombat';

/**
 * Символы сетки:
 *   .  пусто
 *   B  шерсть            D  шерсть в тени (низ)    b  светлое: живот, мордочка, манишка
 *   u  мордочка кошки (у сиамской — тёмная маска)  J  передние лапы кошки (у сиамской — тёмные)
 *   E  ухо               I  ухо внутри             N  нос          L  рот, ноздри        P  лапки
 *   K  глаз всегда       k  глаз, только у здорового   W  блик в глазу, только у здорового
 *   R  радужка всегда    r  радужка, только у здоровой
 *   h  глаз-дуга, только у здорового              q  глаз, только у больного
 *   C  румянец, только у здорового                G  язычок, только у здоровой змеи
 *   M  серый треугольник хомяка    S  полоски, пятна змеи     Y  кайма полос змеи
 *   A, Z  пятна трёхцветной кошки   V  полоски на хвосте       T  хвост     X  кончик хвоста
 * Символ, которого у раскраски нет (полоски у чёрной кошки), — цвет шерсти.
 */
interface Figure {
  rows: readonly string[];
  /** Где левый верхний угол сетки, в единицах рисунка. */
  x: number;
  y: number;
  /** Капля пота у больного: левый верхний квадратик, в квадратиках сетки. */
  drop: readonly [number, number];
  /** Тень на траве: от какого до какого столбца сетки. Без тени — на руках. */
  shadow?: readonly [number, number];
}

/** Сетка с проверкой: все строки одной длины, иначе рисунок поедет. */
function figure(f: Figure): Figure {
  const width = f.rows[0]!.length;
  const bad = f.rows.findIndex((r) => r.length !== width);
  if (bad >= 0) throw new Error(`blocky: строка ${bad} длиной ${f.rows[bad]!.length}, а не ${width}`);
  return f;
}

/** Верх сетки, чтобы её нижний край пришёлся на y = at. */
const bottom = (rows: readonly string[], at: number) => at - rows.length * CELL;

// --- Хомяк ---

const HAMSTER_STAND = [
  '..EEE........EEE..',
  '..EIE........EIE..',
  '..BMMMMMMMMMMMMB..',
  '..BBMMMMMMMMMMBB..',
  '..BBWkMMMMMMWkBB..',
  '..BBKKBBMMBBKKBB..',
  '..CCBBbbNNbbBBCC..',
  '..BBBbbbLLbbbBBB..',
  '..BBBBbbbbbbBBBB..',
  '..DDDDDDDDDDDDDD..',
  '.BBBBBbbbbbbBBBBB.',
  '.BBBBbPPbbPPbBBBB.',
  '.BBBBbPPbbPPbBBBB.',
  '.BBBBbbbbbbbbBBBB.',
  '.BBBbbbbbbbbbbBBB.',
  '.BBBbbbbbbbbbbBBB.',
  '.DBBbbbbbbbbbbBBD.',
  '.DDDDDDDDDDDDDDDD.',
  '..PPPP......PPPP..',
];

const HAMSTER_LIE = [
  '.............EEE..EEE.',
  '............BEIEMMEIEB',
  '.....BBBBBBBBBMMMMMMBB',
  '...BBBBBBBBBBBWkMMWkBB',
  '..BBBBBBBBBBBBKKMMKKBB',
  '.BBBBBBBBBBBBCbbNNbbCB',
  '.BBBBBBBBBBBBBbbLLbbBB',
  '.BBBBBBBBBBBBBbbbbbbBB',
  '.bbbbbbbbbbbbbbbbbbbbB',
  '.bbbbbbbbbbbbbbbbbbbb.',
  '.DDDDDDDDDDDDDDDDDDDD.',
  'PP...........PPP.PPP..',
];

const HAMSTER_HELD = [
  '.EEE........EEE.',
  '.EIEBBBBBBBBEIE.',
  'BBBMMMMMMMMMMBBB',
  'BBBBMMMMMMMMBBBB',
  'BBBhBMMMMMMBhBBB',
  'BBhqhBMMMMBhqhBB',
  'BCCBBBbNNbBBBCCB',
  'BBBBBbbLLbbBBBBB',
  'BBBBPPbbbbPPBBBB',
  'BBBBPPbbbbPPBBBB',
  'BBBbbbbbbbbbbBBB',
  'DBbbbbbbbbbbbbBD',
  '.DDDDDDDDDDDDDD.',
  '..PPP......PPP..',
];

// --- Ласка ---

const WEASEL_STAND = [
  '.EE......EE.......',
  '.IEBBBBBBEI.......',
  'BBBBBBBBBBBB......',
  'BBWkBBBBWkBB......',
  'BBKKBBBBKKBB......',
  'CbbbbNNbbbbC......',
  'BbbbbLLbbbbB......',
  'BBbbbbbbbbBB......',
  '..BBbbbbBB........',
  '..BBbbbbBB........',
  '..BPPbbPPB........',
  '..BBbbbbBB....XX..',
  '..BBbbbbBB....XX..',
  '..BBbbbbBB....TT..',
  '..BBbbbbBB....TT..',
  '..BBbbbbBB....TT..',
  '..BBbbbbBB....TT..',
  '..BBbbbbBB..TTTT..',
  '..DDDDDDDDTTTT....',
  '.PPP....PPP.......',
];

const WEASEL_LIE = [
  '...............EE....EE.',
  '..............BIEBBBBEIB',
  '..............BBBBBBBBBB',
  '..............BBWkBBWkBB',
  'XX............BBKKBBKKBB',
  'XX.BBBBBBBBBBBCbbbNNbbbC',
  'TT.BBBBBBBBBBBBbbbLLbbbB',
  'TT.BBBBBBBBBBBbbbbbbbbB.',
  'TTTbbbbbbbbbbbbbbbbbbbb.',
  '.TTDDDDDDDDDDDDDDDDDDDD.',
  '....PP.........PP..PP...',
];

const WEASEL_HELD = [
  '.EE....EE...........',
  'BIEBBBBEIB..........',
  'BBBBBBBBBB..........',
  'BBhBBBBhBB..........',
  'BhqhBBhqhBBBBBBBBBB.',
  'CbbbNNbbbCBBBBBBBBB.',
  'BbbbLLbbbBBBBBBBBBB.',
  '.BbbbbbbBBBBBBBBBBBT',
  '..bbbbbbbbbbbbbbbbbT',
  '..DPPDPPDDDDDDDDPPDT',
  '..................TT',
  '..................XX',
  '.................XX.',
];

// --- Кошка ---

const CAT_STAND = [
  '.E........E.......',
  '.EE......EE.......',
  '.EIE....EIE.......',
  'AAABBSSBBZZZ......',
  'ABBBSBBSBBBZ......',
  'SBrkBBBBrkBS......',
  'BBRKBBBBRKBB......',
  'SCBuuNNuuBCS......',
  'BBBuuLLuuBBB......',
  '.BBBbbbbBBB.......',
  '..BBbbbbBB....TT..',
  '..BBbbbbBBB...TT..',
  '.BSBbbbbBSB...VV..',
  '.BBBbbbbBAAA..TT..',
  '.SBJJbbJJBSB..TT..',
  '.ZZJJbbJJBBB..VV..',
  '.ZZJJbbJJAABB.TT..',
  '.DBJJbbJJBBBBTTT..',
  '.DDPPDDPPDDDDTT...',
];

const CAT_LIE = [
  '..............E........E',
  '..............EE......EE',
  '..............EIE....EIE',
  '..............AABSSBBZZZ',
  '..............BBBSBBSBBB',
  '...BBBSBBBSBBBSBrkBBrkBS',
  '..BBBBSBBBSBBBBBRKBBRKBB',
  '.ZZBBBBBBBBBBBBCuuNNuuCB',
  '.ZZBBBBBBBAABBBBuuLLuuBB',
  '.BBBBBBBBAAABBBBbbbbBBB.',
  '.TTVTTVTTVTTVTTbbbbbbB..',
  '.DDDDDDDDDDDDDDDPPDPPD..',
];

const CAT_HELD = [
  '...E..........E.....',
  '...EE........EE.....',
  '...EIE......EIE.....',
  '...AAABBSSBBZZZ.....',
  '...ABBBSBBSBBBZ.....',
  '...BBhBBBBBBhBB.....',
  '...BhqhBBBBhqhB.....',
  '...SCBuuNNuuBCS.....',
  '..BBBBBuLLuBBBBB....',
  '.BBBSBbbbbbBSBBBB...',
  '.ZZBBbbbbbbbBBAAB...',
  '.ZZBBbbbbbbbBBAAB...',
  '.TTVTTVTTVTTVTTTB...',
  '..DPPDDDDDDDPPDD....',
];

// Вислоухая: вместо торчащих ушей — сложенные, по углам головы. Ниже ушей всё как у остальных кошек.

const CAT_FOLDED_STAND = [
  '..................',
  '..................',
  '...BBBBBB.........',
  'EEEBBBBBBEEE......',
  'BEEBBBBBBEEB......',
  ...CAT_STAND.slice(5),
];

const CAT_FOLDED_LIE = [
  '........................',
  '........................',
  '................BBBBBB..',
  '..............EEEBBBBEEE',
  '..............BEEBBBBEEB',
  ...CAT_LIE.slice(5),
];

const CAT_FOLDED_HELD = [
  '....................',
  '....................',
  '......BBBBBB........',
  '...EEEBBBBBBEEE.....',
  '...BEEBBBBBBEEB.....',
  ...CAT_HELD.slice(5),
];

// --- Тигр ---

const TIGER_STAND = [
  '.EE......EE.......',
  'EIE......EIE......',
  'EEBBBBBBBBEE......',
  'BBBSBSSBSBBB......',
  'SBbbBSSBbbBS......',
  'SBrkBBBBrkBS......',
  'BBRKBBBBRKBB......',
  'SbCbbNNbbCbS......',
  'SbbbbLLbbbbS......',
  '.BBBbbbbBBB.......',
  '..BBbbbbBB....XX..',
  '..BSbbbbSBB...TT..',
  '.BSBbbbbBSB...VV..',
  '.SBBbbbbBBSB..TT..',
  '.BSJJbbJJSBB..VV..',
  '.SBJJbbJJBSB..TT..',
  '.BSJJbbJJSBBB.VV..',
  '.DBJJbbJJBBBBTTT..',
  '.DDPPDDPPDDDDTT...',
];

const TIGER_LIE = [
  '...............EE....EE.',
  '..............EIEBBBBEIE',
  '..............BBSBSSBSBB',
  '..............SBbbSSbbBS',
  '....BBSBBSBBSBBBrkBBrkBB',
  '..BBBSBBSBBSBBSBRKBBRKBS',
  '.BBSBBSBBSBBSBbCbbNNbbCb',
  '.BBSBBSBBSBBSBSbbbLLbbbS',
  '.BBBBBBBBBBBBBBbbbbbbbB.',
  '.bbbbbbbbbbbbbbbbbbbbbB.',
  '.TTVTTVTTVTTVTTXXbbbbbB.',
  '.DDDDDDDDDDDDDDDDPPDPPD.',
];

const TIGER_HELD = [
  '...EE........EE.....',
  '..EIEBBBBBBBBEIE....',
  '...BBBSBSSBSBBB.....',
  '...SbbbBSSBbbbS.....',
  '...BBhBBBBBBhBB.....',
  '...BhqhBSSBhqhB.....',
  '...SbCbbNNbbCbS.....',
  '..BSbbbbLLbbbbSB....',
  '.BSBBbbbbbbBBSBSB...',
  '.SBBSbbbbbbBSBBSB...',
  '.BSBBbbbbbbBBSBBB...',
  '.TTVTTVTTVTTVTXXB...',
  '..DPPDDDDDDDPPDD....',
];

// --- Вомбат ---

const WOMBAT_STAND = [
  '..EE..........EE....',
  '..EIBBBBBBBBBBIE....',
  '.BBBBBBBBBBBBBBBB...',
  '.BBBWkBBBBBBWkBBB...',
  '.BBBKKBBBBBBKKBBB...',
  '.BCCBbbNNNNbbBCCB...',
  '.BBBbbbNNNNbbbBBB...',
  '.BBBbbbbLLbbbbBBB...',
  '.DDDDDDDDDDDDDDDD...',
  'BBBBBBbbbbbbBBBBBB..',
  'BBBBBbbbbbbbbBBBBB..',
  'BBBBbbbbbbbbbbBBBB..',
  'BBBBbbbbbbbbbbBBBB..',
  'BBBBbbbbbbbbbbBBBB..',
  'DBBBBbbbbbbbbBBBBD..',
  'DDDDDDDDDDDDDDDDDD..',
  '.PPPP........PPPP...',
];

const WOMBAT_LIE = [
  '...............EE....EE.',
  '..............BEIBBBBIEB',
  '.....BBBBBBBBBBBBBBBBBBB',
  '...BBBBBBBBBBBBWkBBBBWkB',
  '..BBBBBBBBBBBBBKKBBBBKKB',
  '.BBBBBBBBBBBBBBCbbbbbbCB',
  '.BBBBBBBBBBBBBBbbNNNNbbB',
  '.BBBBBBBBBBBBBBbbNNNNbbB',
  '.BBBBBBBBBBBBBBbbbLLbbbB',
  '.bbbbbbbbbbbbbbbbbbbbbB.',
  '.DDDDDDDDDDDDDDDDDDDDDD.',
  '.PPP.............PPP.PPP',
];

const WOMBAT_HELD = [
  '.EE..........EE...',
  '.EIBBBBBBBBBBIE...',
  'BBBBBBBBBBBBBBBB..',
  'BBBhBBBBBBBBhBBB..',
  'BBhqhBBBBBBhqhBB..',
  'BCCBbbNNNNbbBCCB..',
  'BBBBbbbNNbbbBBBB..',
  'BBBBbbbLLbbbBBBB..',
  'BBBPPbbbbbbPPBBB..',
  'BBBBbbbbbbbbBBBB..',
  'DBBBBBBBBBBBBBBD..',
  '.DDDDDDDDDDDDDD...',
  '..PPP......PPP....',
];

// --- Змея ---

const SNAKE_STAND = [
  '.....BBBBBBBBBBBB.....',
  '....BBBBBBBBBBBBBB....',
  '....BBBWkBBBBWkBBB....',
  '....BBBKKBBBBKKBBB....',
  '....BCCbbLbbLbbCCB....',
  '....BBbLbbbbbbLbBB....',
  '....DBbbLLLLLLbbBD....',
  '.....DDDbbGGbbDDD.....',
  '........BSBBSB........',
  '........BBBBBB........',
  '...BBBBBBBBBBBBBBBB...',
  '...BYSYBBBYSYBBBYSY...',
  '...bbbbbbbbbbbbbbbb...',
  '.BBBBBBBBBBBBBBBBBBBB.',
  '.BYSYBBBYSYBBBYSYBBBB.',
  '.bbbbbbbbbbbbbbbbbbbbT',
  '..DDDDDDDDDDDDDDDDDDTT',
];

const SNAKE_LIE = [
  '...............BBBBBBBB.',
  '..............BBBBBBBBBB',
  '.....BBBBBBBBBBBWkBBWkBB',
  '....BYSYBBYSYBBBKKBBKKBB',
  '....bbbbbbbbbbBCbLbbLbCB',
  '..BBBBBBBBBBBBBbLbbbbLbB',
  '.BYSYBBBYSYBBBDbbLLLLbbD',
  '.bbbbbbbbbbbbbbbbbGGbbb.',
  'TTDDDDDDDDDDDDDDDDDDDDD.',
];

const SNAKE_HELD = [
  '..BBBBBBBB..........',
  '.BBBBBBBBBB.........',
  '.BBhBBBBhBB.........',
  '.BhqhBBhqhB.........',
  '.CbbLbbLbbC.........',
  '.BLbbbbbbLB.BBBBBB..',
  '.DbbLLLLbbDBBYSYBB..',
  '..DDbGGbDDbbbbbbbb..',
  '.BBBBBBBBBBBBBBBBBB.',
  '.BYSYBBBYSYBBBYSYBBT',
  '.bbbbbbbbbbbbbbbbbbT',
  '..DDDDDDDDDDDDDDDD.T',
  '..................TT',
  '...................T',
];

const FIGURES: Record<SpeciesId, Record<Pose, Figure>> = {
  hamster: {
    stand: figure({ rows: HAMSTER_STAND, x: 28, y: bottom(HAMSTER_STAND, 188), drop: [15, 1], shadow: [1, 17] }),
    lie: figure({ rows: HAMSTER_LIE, x: 12, y: bottom(HAMSTER_LIE, 162), drop: [9, -2], shadow: [0, 22] }),
    held: figure({ rows: HAMSTER_HELD, x: 36, y: bottom(HAMSTER_HELD, 171), drop: [13, 2] }),
  },
  weasel: {
    stand: figure({ rows: WEASEL_STAND, x: 52, y: bottom(WEASEL_STAND, 189), drop: [11, 1], shadow: [0, 16] }),
    lie: figure({ rows: WEASEL_LIE, x: 4, y: bottom(WEASEL_LIE, 162), drop: [11, 1], shadow: [0, 24] }),
    // Нижний край — лапки (heldBottom 172), хвост свисает ниже.
    held: figure({ rows: WEASEL_HELD, x: 20, y: 172 - 10 * CELL, drop: [10, 0] }),
  },
  cat: {
    stand: figure({ rows: CAT_STAND, x: 52, y: bottom(CAT_STAND, 189), drop: [11, 3], shadow: [0, 16] }),
    lie: figure({ rows: CAT_LIE, x: 4, y: bottom(CAT_LIE, 162), drop: [10, 1], shadow: [0, 23] }),
    held: figure({ rows: CAT_HELD, x: 20, y: bottom(CAT_HELD, 180), drop: [15, 3] }),
  },
  tiger: {
    stand: figure({ rows: TIGER_STAND, x: 52, y: bottom(TIGER_STAND, 189), drop: [11, 3], shadow: [0, 16] }),
    lie: figure({ rows: TIGER_LIE, x: 4, y: bottom(TIGER_LIE, 162), drop: [11, 0], shadow: [0, 23] }),
    held: figure({ rows: TIGER_HELD, x: 20, y: bottom(TIGER_HELD, 180), drop: [15, 3] }),
  },
  wombat: {
    stand: figure({ rows: WOMBAT_STAND, x: 28, y: bottom(WOMBAT_STAND, 189), drop: [17, 2], shadow: [0, 18] }),
    lie: figure({ rows: WOMBAT_LIE, x: 4, y: bottom(WOMBAT_LIE, 162), drop: [9, -2], shadow: [0, 24] }),
    held: figure({ rows: WOMBAT_HELD, x: 36, y: bottom(WOMBAT_HELD, 175), drop: [16, 1] }),
  },
  snake: {
    stand: figure({ rows: SNAKE_STAND, x: 12, y: bottom(SNAKE_STAND, 189), drop: [18, 1], shadow: [1, 22] }),
    lie: figure({ rows: SNAKE_LIE, x: 4, y: bottom(SNAKE_LIE, 162), drop: [10, -2], shadow: [0, 23] }),
    // Нижний край — нижнее кольцо (heldBottom 170), хвост свисает ниже.
    held: figure({ rows: SNAKE_HELD, x: 20, y: 170 - 12 * CELL, drop: [11, 0] }),
  },
};

/** Вислоухая кошка: те же места и капля, другие только ряды с ушами. */
const CAT_FOLDED: Record<Pose, Figure> = {
  stand: figure({ ...FIGURES.cat.stand, rows: CAT_FOLDED_STAND }),
  lie: figure({ ...FIGURES.cat.lie, rows: CAT_FOLDED_LIE }),
  held: figure({ ...FIGURES.cat.held, rows: CAT_FOLDED_HELD }),
};

function figureOf(species: SpeciesId, coloring: string, pose: Pose): Figure {
  const folded = species === 'cat' && CAT_COLORINGS[coloring as ColoringId<'cat'>]?.folded;
  return folded ? CAT_FOLDED[pose] : FIGURES[species][pose];
}

/** Капля пота из квадратиков: s — край, S — середина. */
const DROP_ROWS = ['.s.', 'sSs', 'sSs', '.s.'];
const DROP_COLORS: PixelColors = { s: '#4f95c9', S: '#a9dcf7' };

type Colors = Record<string, string | undefined>;

/**
 * Цвета здорового по символам сетки. Кроме символов: O — обводка (из неё тень D), c — румянец (из него C).
 * sick — что у больного не просто бледнее.
 */
function healthyColors(species: SpeciesId, coloring: string): { c: Colors; sick?: Colors } {
  switch (species) {
    case 'hamster': {
      const col = HAMSTER_COLORINGS[coloring as ColoringId<'hamster'>] ?? HAMSTER_COLORINGS.ginger;
      const p = col.palette;
      const triangle = col.layers.includes('triangle');
      return {
        c: { B: p.body, b: p.belly, E: p.ear, I: p.earInner, N: p.nose, P: p.paws, K: p.eye, O: p.outline, L: p.outline, c: p.cheek, M: triangle ? p.mark : p.body },
        sick: triangle && p.sickMark ? { M: p.sickMark } : undefined,
      };
    }
    case 'weasel': {
      const p = (WEASEL_COLORINGS[coloring as ColoringId<'weasel'>] ?? WEASEL_COLORINGS.brown).palette;
      return { c: { B: p.body, b: p.belly, E: p.body, I: p.earInner, N: p.nose, P: p.paws, K: p.eye, O: p.outline, L: p.outline, c: p.cheek, T: p.tail, X: p.tip } };
    }
    case 'cat': {
      const col = CAT_COLORINGS[coloring as ColoringId<'cat'>] ?? CAT_COLORINGS['gray-tabby'];
      const p = col.palette;
      const stripes = col.layers.includes('stripes');
      const patches = col.layers.includes('patches');
      const points = col.layers.includes('points');
      return {
        c: {
          B: p.body,
          b: p.belly,
          u: p.muzzle,
          // Сложенные уши лежат на голове: темнее шерсти, иначе их не видно.
          E: points ? p.point : col.folded ? mix(p.body, p.outline, 0.35) : p.body,
          I: p.earInner,
          N: p.nose,
          P: p.paws,
          J: p.legs ?? p.body,
          K: p.eye,
          R: p.iris,
          O: p.outline,
          // У вислоухой тёмный нос: рот светлее, иначе они сливаются.
          L: p.detail ?? (col.folded ? mix(p.muzzle, p.outline, 0.45) : p.outline),
          c: p.cheek,
          S: stripes ? p.stripe : p.body,
          V: stripes ? p.stripe : p.tail,
          A: patches ? p.patchA : p.body,
          Z: patches ? p.patchB : p.body,
          T: p.tail,
        },
        // Светлый рот чёрной кошки не бледнеет, как у обычной.
        sick: p.detail ? { L: p.detail } : undefined,
      };
    }
    case 'tiger': {
      const p = (TIGER_COLORINGS[coloring as ColoringId<'tiger'>] ?? TIGER_COLORINGS.strawberry).palette;
      return {
        c: { B: p.body, b: p.white, E: p.body, I: p.earInner, N: p.nose, P: p.paws, J: p.body, K: p.eye, R: p.iris, O: p.outline, L: p.outline, c: p.cheek, S: p.stripe, V: p.stripe, T: p.body, X: p.tailTip ?? p.stripe },
      };
    }
    case 'wombat': {
      const p = (WOMBAT_COLORINGS[coloring as ColoringId<'wombat'>] ?? WOMBAT_COLORINGS.brown).palette;
      return { c: { B: p.body, b: p.belly, E: p.body, I: p.earInner, N: p.nose, P: p.paws, K: p.eye, O: p.outline, L: p.outline, c: p.cheek } };
    }
    case 'snake': {
      const col = SNAKE_COLORINGS[coloring as ColoringId<'snake'>] ?? SNAKE_COLORINGS.green;
      const p = col.palette;
      const marks = col.pattern !== 'none';
      return {
        c: {
          B: p.body,
          b: p.belly,
          K: p.eye,
          O: p.outline,
          L: p.outline,
          c: p.cheek,
          G: p.tongue,
          S: marks ? p.mark : p.body,
          Y: col.pattern === 'bands' ? p.markEdge : marks ? p.mark : p.body,
          T: p.body,
        },
      };
    }
  }
}

/** Цвета символов сетки для вида, раскраски и здоровья. */
function colors(species: SpeciesId, coloring: string, sick: boolean): Colors {
  const raw = healthyColors(species, coloring);
  const out: Colors = {};
  for (const [ch, col] of Object.entries(raw.c)) {
    if (!col) continue;
    if (!sick || ch === 'K' || ch === 'c') out[ch] = col;
    else if (ch === 'L' || ch === 'O') out[ch] = paler(col, true);
    else if (ch === 'R') out[ch] = mix(col, '#cfdadf', 0.3);
    else out[ch] = paler(col);
  }
  if (sick) Object.assign(out, raw.sick);
  const body = out.B!;
  const eye = out.K!;
  return {
    ...out,
    D: mix(body, out.O!, 0.35),
    k: sick ? body : eye,
    W: sick ? body : '#ffffff',
    h: sick ? body : eye,
    q: sick ? eye : body,
    r: sick ? body : out.R,
    C: sick ? body : mix(raw.c.B!, raw.c.c!, 0.55),
    G: sick ? out.b : out.G,
    // Хвост без своего цвета — шерсть; кончик без своего — как хвост.
    T: out.T ?? body,
    X: out.X ?? out.T ?? body,
  };
}

/** Кубический зверёк без своего <svg> — группа в координатах 200×200. Место поз — как у обычных рисунков. */
export function BlockyArt({ species, coloring, sick, pose }: ArtProps & { species: SpeciesId }) {
  const f = figureOf(species, coloring, pose);
  const palette = colors(species, coloring, sick);
  return (
    <g>
      {f.shadow && (
        <rect
          x={f.x + f.shadow[0] * CELL - 4}
          y={f.y + f.rows.length * CELL - 4}
          width={(f.shadow[1] - f.shadow[0]) * CELL + 8}
          height={CELL + 2}
          fill="#000000"
          opacity={0.12}
          shape-rendering="crispEdges"
        />
      )}
      <Pixels rows={f.rows} x={f.x} y={f.y} colors={palette} other={palette.B} />
      {sick && <Pixels rows={DROP_ROWS} x={f.x + f.drop[0] * CELL} y={f.y + f.drop[1] * CELL} colors={DROP_COLORS} />}
    </g>
  );
}
