import { BlastInputError, requireNonNegative, requirePositive } from './errors';
import { maxDensityGcc } from './formulas';
import { JsonReader, type JsonObject } from './json';
import { markValidated, type Validated } from './validated';

/** One explosive cartridge size. */
export interface Cartridge {
  diameterMm: number;
  lengthMm: number;
  massKg: number;
}

/** When a group of holes fires and what each charged hole contains. */
export interface HoleLoad {
  /** The number printed on the detonator, not a time. */
  delayNumber: number;
  /** How many of each `TunnelDesign.cartridges` entry go in one hole. */
  cartridges: readonly number[];
}

/** Short straight holes on the centreline, one on every cut row. */
export interface StabHoles {
  depth: number;
  load: HoleLoad;
}

/** A mirrored pair of hole columns, one hole on every cut row. */
export interface CutColumn {
  /** Distance out from the previous column, or from the centreline. */
  step: number;
  /**
   * Angle between hole and face, degrees. 90 is straight in; less leans
   * towards the centreline.
   */
  angle: number;
  load: HoleLoad;
}

/** Holes on an arc around the centre of the arch. */
export interface ArchRing {
  radius: number;
  holes: number;
  /** Angle of the first and last holes above the springline, degrees. */
  firstAngle: number;
  load: HoleLoad;
}

/** A horizontal row of evenly spaced holes. */
export interface HoleRow {
  height: number;
  holes: number;
  /** Distance from the wall line to the end holes. */
  wallGap: number;
  load: HoleLoad;
}

/** Contour holes on both walls, evenly spaced up to the springline. */
export interface WallContour {
  holesPerSide: number;
  lowest: number;
  unchargedBetween: number;
  load: HoleLoad;
}

/** Contour holes on the arch. */
export interface CrownContour {
  holes: number;
  firstAngle: number;
  unchargedBetween: number;
  load: HoleLoad;
}

/**
 * The inputs of a V-cut round in a D-shaped tunnel: vertical walls under a
 * semicircular arch. Lengths in metres unless named.
 *
 * Face coordinates are in metres: x from the centreline (right is positive),
 * y up from the floor.
 */
export interface TunnelDesignInput {
  width: number;
  height: number;
  holeDiameterMm: number;
  /** How far holes reach into the rock, measured square to the face. */
  depth: number;
  /** Expected advance. */
  pull: number;
  /** Holes closer than this anywhere along their length are reported. */
  minHoleDistance: number;
  cartridges: readonly Cartridge[];
  cutRows: number;
  lowestCutRow: number;
  cutRowSpacing: number;
  stab: StabHoles | null;
  /** From the centreline outwards. */
  columns: readonly CutColumn[];
  rings: readonly ArchRing[];
  rows: readonly HoleRow[];
  walls: WallContour | null;
  crown: CrownContour;
  lifters: HoleRow;
  /**
   * Nominal firing time of each delay number. May be incomplete, in which case
   * overlaps cannot be checked.
   */
  delayTimesMs: ReadonlyMap<number, number>;
  /** Delays firing less than this far apart count as overlapping. */
  delayWindowMs: number;
}

export type TunnelDesign = Validated<TunnelDesignInput>;

/** Catches millimetres typed as metres; not an engineering limit. */
const maxSize = 40;
const maxDepth = 10;
/** Sanity limit on typed angles; not an engineering limit. */
const minAngle = 30;
const maxPerGroup = 100;
export const maxHoles = 600;

export const archRadius = (d: TunnelDesign) => d.width / 2;

/** Height of the springline, where the wall meets the arch. */
export const wallHeight = (d: TunnelDesign) => d.height - d.width / 2;

/** Face area, m². */
export const faceArea = (d: TunnelDesign) =>
  d.width * wallHeight(d) + (Math.PI * archRadius(d) * archRadius(d)) / 2;

/** Whether a point is inside or on the outline. */
export function insideProfile(d: TunnelDesign, x: number, y: number): boolean {
  const tolerance = 1e-9;
  if (y < -tolerance || Math.abs(x) > archRadius(d) + tolerance) return false;
  if (y <= wallHeight(d)) return true;
  const up = y - wallHeight(d);
  return Math.sqrt(x * x + up * up) <= archRadius(d) + tolerance;
}

/**
 * Rejects input that cannot describe a round. Designs that can be drawn but
 * should not be used as they are get `TunnelAnalysis.issues`.
 */
export function createTunnelDesign(input: TunnelDesignInput): TunnelDesign {
  const { width, height, holeDiameterMm, depth, pull, cartridges, columns, stab, walls } = input;
  requirePositive(width, 'Tunnel width');
  requirePositive(height, 'Tunnel height');
  if (width > maxSize || height > maxSize) {
    throw new BlastInputError(
      `Tunnel width and height can be up to ${maxSize} m. Enter them in metres.`,
    );
  }
  if (height < width / 2) {
    throw new BlastInputError('Tunnel height must be at least half the width for a D-shape.');
  }
  cartridges.forEach(checkCartridge);
  requirePositive(holeDiameterMm, 'Hole diameter');
  requirePositive(depth, 'Drilled depth');
  requirePositive(pull, 'Expected pull');
  requirePositive(input.minHoleDistance, 'Closest allowed holes');
  if (depth > maxDepth) {
    throw new BlastInputError(`Drilled depth can be up to ${maxDepth} m. Enter it in metres.`);
  }
  if (pull > depth) {
    throw new BlastInputError('Expected pull cannot be more than the drilled depth.');
  }
  if (cartridges.length === 0) throw new BlastInputError('Enter at least one cartridge.');
  if (cartridges.some((c) => c.diameterMm > holeDiameterMm)) {
    throw new BlastInputError('Cartridge diameter cannot be larger than the hole diameter.');
  }
  checkCount(input.cutRows, 'Cut rows');
  requirePositive(input.lowestCutRow, 'Lowest cut row');
  requirePositive(input.cutRowSpacing, 'Cut row spacing');
  if (!columns.some((c) => c.angle < 90)) {
    throw new BlastInputError('A V-cut needs at least one column angled below 90°.');
  }
  columns.forEach((column, i) => {
    requirePositive(column.step, `Cut column ${i + 1} distance`);
    if (!(column.angle >= minAngle && column.angle <= 90)) {
      throw new BlastInputError(`Cut column ${i + 1} angle must be between ${minAngle}° and 90°.`);
    }
  });
  if (stab) {
    requirePositive(stab.depth, 'Stab hole depth');
    if (stab.depth > depth) {
      throw new BlastInputError('Stab holes cannot be deeper than the drilled depth.');
    }
  }
  input.rings.forEach((ring, i) => {
    requirePositive(ring.radius, `Ring ${i + 1} radius`);
    checkArc(ring.holes, ring.firstAngle, `Ring ${i + 1}`);
  });
  input.rows.forEach((row, i) => checkRow(row, `Stoping row ${i + 1}`, width));
  checkRow(input.lifters, 'Lifters', width);
  checkArc(input.crown.holes, input.crown.firstAngle, 'Crown');
  checkUncharged(input.crown.unchargedBetween);
  if (walls) {
    checkCount(walls.holesPerSide, 'Wall holes per side');
    checkUncharged(walls.unchargedBetween);
    requireNonNegative(walls.lowest, 'Lowest wall hole');
    if (walls.lowest > height - width / 2) {
      throw new BlastInputError('The lowest wall hole is above the springline.');
    }
  }
  if (!Number.isInteger(input.delayWindowMs) || input.delayWindowMs < 1) {
    throw new BlastInputError('Delay window must be at least 1 ms.');
  }
  for (const time of input.delayTimesMs.values()) {
    if (!Number.isInteger(time) || time < 0) {
      throw new BlastInputError('Delay times cannot be negative.');
    }
  }
  return markValidated({ ...input });
}

function checkCartridge(c: Cartridge) {
  requirePositive(c.diameterMm, 'Cartridge diameter');
  requirePositive(c.lengthMm, 'Cartridge length');
  requirePositive(c.massKg, 'Cartridge weight');
  const densityGcc = (c.massKg * 1e6) / ((Math.PI / 4) * c.diameterMm * c.diameterMm * c.lengthMm);
  if (densityGcc > maxDensityGcc) {
    throw new BlastInputError(
      'The cartridge is too heavy for its size. Enter its diameter and length in mm and its weight in kg.',
    );
  }
}

function checkCount(value: number, name: string) {
  if (!Number.isInteger(value) || value < 1 || value > maxPerGroup) {
    throw new BlastInputError(`${name} must be between 1 and ${maxPerGroup}.`);
  }
}

function checkUncharged(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 5) {
    throw new BlastInputError('Uncharged holes between contour holes must be between 0 and 5.');
  }
}

function checkArc(holes: number, firstAngle: number, name: string) {
  checkCount(holes, `${name} holes`);
  if (!(firstAngle >= 0 && firstAngle < 90)) {
    throw new BlastInputError(
      `${name} first hole must be from 0° to below 90° above the springline.`,
    );
  }
}

function checkRow(row: HoleRow, name: string, width: number) {
  checkCount(row.holes, `${name} holes`);
  requireNonNegative(row.height, `${name} height`);
  requireNonNegative(row.wallGap, `${name} gap to wall`);
  if (row.wallGap >= width / 2) {
    throw new BlastInputError(`${name} gap to wall must be less than half the tunnel width.`);
  }
}

const unsupported = () => new BlastInputError('This tunnel file is not supported.');

/** Throws `BlastInputError` for unknown versions, wrong types or invalid values. */
export function tunnelDesignFromJson(json: unknown): TunnelDesign {
  const r = new JsonReader(json, unsupported);
  if (r.get('version') !== 1) throw unsupported();

  const load = (from: JsonReader): HoleLoad => {
    const reader = from.object('load');
    return {
      delayNumber: reader.integer('delayNumber'),
      cartridges: reader.integers('cartridges'),
    };
  };
  const row = (from: JsonReader): HoleRow => ({
    height: from.number('height'),
    holes: from.integer('holes'),
    wallGap: from.number('wallGap'),
    load: load(from),
  });
  const stab = r.optionalObject('stab');
  const walls = r.optionalObject('walls');
  const crown = r.object('crown');
  return createTunnelDesign({
    width: r.number('width'),
    height: r.number('height'),
    holeDiameterMm: r.number('holeDiameterMm'),
    depth: r.number('depth'),
    pull: r.number('pull'),
    minHoleDistance: r.number('minHoleDistance'),
    cartridges: r.objects('cartridges', (c) => ({
      diameterMm: c.number('diameterMm'),
      lengthMm: c.number('lengthMm'),
      massKg: c.number('massKg'),
    })),
    cutRows: r.integer('cutRows'),
    lowestCutRow: r.number('lowestCutRow'),
    cutRowSpacing: r.number('cutRowSpacing'),
    stab: stab && { depth: stab.number('depth'), load: load(stab) },
    columns: r.objects('columns', (c) => ({
      step: c.number('step'),
      angle: c.number('angle'),
      load: load(c),
    })),
    rings: r.objects('rings', (c) => ({
      radius: c.number('radius'),
      holes: c.integer('holes'),
      firstAngle: c.number('firstAngle'),
      load: load(c),
    })),
    rows: r.objects('rows', row),
    walls: walls && {
      holesPerSide: walls.integer('holesPerSide'),
      lowest: walls.number('lowest'),
      unchargedBetween: walls.integer('unchargedBetween'),
      load: load(walls),
    },
    crown: {
      holes: crown.integer('holes'),
      firstAngle: crown.number('firstAngle'),
      unchargedBetween: crown.integer('unchargedBetween'),
      load: load(crown),
    },
    lifters: row(r.object('lifters')),
    delayTimesMs: new Map(
      r
        .object('delayTimesMs')
        .entries()
        .map(([key, time]) => {
          if (!/^-?\d+$/.test(key) || !Number.isSafeInteger(time)) throw unsupported();
          return [Number(key), time as number];
        }),
    ),
    delayWindowMs: r.integer('delayWindowMs'),
  });
}

export function tunnelDesignToJson(design: TunnelDesign): JsonObject {
  return {
    version: 1,
    width: design.width,
    height: design.height,
    holeDiameterMm: design.holeDiameterMm,
    depth: design.depth,
    pull: design.pull,
    minHoleDistance: design.minHoleDistance,
    cartridges: design.cartridges,
    cutRows: design.cutRows,
    lowestCutRow: design.lowestCutRow,
    cutRowSpacing: design.cutRowSpacing,
    stab: design.stab,
    columns: design.columns,
    rings: design.rings,
    rows: design.rows,
    walls: design.walls,
    crown: design.crown,
    lifters: design.lifters,
    delayTimesMs: Object.fromEntries(design.delayTimesMs),
    delayWindowMs: design.delayWindowMs,
  };
}
