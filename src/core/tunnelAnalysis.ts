import { BlastInputError } from './errors';
import {
  archRadius,
  faceArea,
  insideProfile,
  maxHoles,
  wallHeight,
  type HoleLoad,
  type HoleRow,
  type TunnelDesign,
} from './tunnelDesign';

/** Part of the face a hole belongs to. */
export const tunnelZones = ['cut', 'stoping', 'contour', 'lifters'] as const;
export type TunnelZone = (typeof tunnelZones)[number];

export interface FacePoint {
  readonly x: number;
  readonly y: number;
}

/**
 * A distance on the face, with its ends so that the drawing and the number
 * cannot disagree.
 */
export interface FaceMeasure {
  readonly from: FacePoint;
  readonly to: FacePoint;
  readonly length: number;
}

const measure = (from: FacePoint, to: FacePoint): FaceMeasure => ({
  from,
  to,
  length: Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2),
});

export interface TunnelHole {
  /** Position on the face. */
  readonly x: number;
  readonly y: number;
  /** x of the far end. Holes do not rise or fall, so y stays the same. */
  readonly endX: number;
  /** Reach into the rock, square to the face. */
  readonly depth: number;
  readonly charged: boolean;
  /** Length to drill. */
  readonly length: number;
}

const hole = (x: number, y: number, endX: number, depth: number, charged: boolean): TunnelHole => ({
  x,
  y,
  endX,
  depth,
  charged,
  length: Math.sqrt(depth * depth + (endX - x) ** 2),
});

/** Holes that share a purpose, a delay number and a load. */
export interface HoleGroup {
  readonly name: string;
  readonly zone: TunnelZone;
  readonly load: HoleLoad;
  readonly holes: readonly TunnelHole[];
  readonly chargedHoles: number;
  /** kg. */
  readonly chargePerHole: number;
  /** kg, all holes together. */
  readonly charge: number;
  /** Hole length left after the cartridges, m. */
  readonly unchargedLength: number;
  /**
   * Distance to the next line of holes on the side that breaks first, measured
   * on the face. Null where there is no such line.
   */
  readonly burden: FaceMeasure | null;
  /** Distance between neighbouring charged holes. Null for a single hole. */
  readonly spacing: FaceMeasure | null;
}

/** All holes that share a delay number. */
export interface FiringStep {
  readonly delayNumber: number;
  readonly timeMs: number | null;
  readonly holes: number;
  /** kg. */
  readonly charge: number;
}

/** A problem in a design that can still be drawn. */
export interface TunnelIssue {
  readonly message: string;
  readonly holes: ReadonlySet<TunnelHole>;
}

/** Hole positions, charges and checks computed from a tunnel design. */
export interface TunnelAnalysis {
  readonly design: TunnelDesign;
  readonly groups: readonly HoleGroup[];
  /** The stab holes, or null when there are none. */
  readonly stab: HoleGroup | null;
  /** One group per `design.columns` entry, in the same order. */
  readonly columns: readonly HoleGroup[];
  /** In firing order: by time when every time is known, else by number. */
  readonly steps: readonly FiringStep[];
  readonly issues: readonly TunnelIssue[];
  /** Overlaps are only checked when this is empty. */
  readonly delaysWithoutTime: readonly number[];
  /** Rock broken: face area × expected pull, m³. */
  readonly volume: number;
  /** kg. */
  readonly totalCharge: number;
  /** kg/m³ of rock broken. */
  readonly powderFactor: number;
  /**
   * Most explosive firing together, kg. Holes sharing a delay number count as
   * simultaneous. Different numbers are added together when they fire within
   * the delay window, which needs every delay time.
   */
  readonly maxChargePerDelay: number;
  readonly chargedHoles: number;
  readonly unchargedHoles: number;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export function analyseTunnel(design: TunnelDesign): TunnelAnalysis {
  const groups = layOut(design);
  const holeCount = sum(groups.map((group) => group.holes.length));
  if (holeCount > maxHoles) {
    throw new BlastInputError(`A round can have up to ${maxHoles} holes.`);
  }

  const numbers = [...new Set(groups.map((group) => group.load.delayNumber))].sort((a, b) => a - b);
  const missing = numbers.filter((number) => !design.delayTimesMs.has(number));
  const steps = numbers.map((delayNumber): FiringStep => {
    const firing = groups.filter((group) => group.load.delayNumber === delayNumber);
    return {
      delayNumber,
      timeMs: design.delayTimesMs.get(delayNumber) ?? null,
      holes: sum(firing.map((group) => group.chargedHoles)),
      charge: sum(firing.map((group) => group.charge)),
    };
  });

  const issues = positionIssues(design, groups);
  let peak = Math.max(...steps.map((step) => step.charge));
  if (missing.length === 0) {
    const time = (step: FiringStep) => step.timeMs!;
    // Before sorting by time: a higher number must not fire earlier.
    for (let i = 1; i < steps.length; i++) {
      if (time(steps[i]!) < time(steps[i - 1]!)) {
        issues.push({
          message:
            `Delay ${steps[i]!.delayNumber} fires before delay ` +
            `${steps[i - 1]!.delayNumber}. Check the delay times.`,
          holes: new Set(),
        });
      }
    }
    steps.sort((a, b) => time(a) - time(b));
    for (let i = 1; i < steps.length; i++) {
      const pair = [steps[i - 1]!.delayNumber, steps[i]!.delayNumber];
      const gap = time(steps[i]!) - time(steps[i - 1]!);
      if (gap < design.delayWindowMs) {
        issues.push({
          message:
            `Delays ${pair[0]} and ${pair[1]} fire ${gap} ms apart and overlap ` +
            `within ${design.delayWindowMs} ms.`,
          holes: new Set(
            groups
              .filter((group) => pair.includes(group.load.delayNumber))
              .flatMap((group) => group.holes.filter((h) => h.charged)),
          ),
        });
      }
    }
    for (const start of steps) {
      const together = steps.filter(
        (step) => time(step) >= time(start) && time(step) - time(start) < design.delayWindowMs,
      );
      peak = Math.max(peak, sum(together.map((step) => step.charge)));
    }
  }

  const totalCharge = sum(groups.map((group) => group.charge));
  const volume = faceArea(design) * design.pull;
  const chargedHoles = sum(groups.map((group) => group.chargedHoles));
  const cutStart = design.stab ? 1 : 0;
  return {
    design,
    groups,
    stab: design.stab ? groups[0]! : null,
    columns: groups.slice(cutStart, cutStart + design.columns.length),
    steps,
    issues,
    delaysWithoutTime: missing,
    volume,
    totalCharge,
    powderFactor: totalCharge / volume,
    maxChargePerDelay: peak,
    chargedHoles,
    unchargedHoles: holeCount - chargedHoles,
  };
}

function layOut(design: TunnelDesign): HoleGroup[] {
  const spring = wallHeight(design);
  const radius = archRadius(design);
  const cutHeights = range(design.cutRows).map(
    (i) => design.lowestCutRow + i * design.cutRowSpacing,
  );
  const lowestCut = cutHeights[0]!;

  const straight = (p: FacePoint, charged = true, depth = design.depth) =>
    hole(p.x, p.y, p.x, depth, charged);

  /**
   * `line` is one run of neighbouring charged holes, used for the spacing. It
   * runs from the left where possible, because spacing is measured on the left
   * half and burden on the right or the centreline.
   */
  const group = (
    name: string,
    zone: TunnelZone,
    load: HoleLoad,
    holes: TunnelHole[],
    line: FacePoint[],
    burden: FaceMeasure | null = null,
  ): HoleGroup => {
    if (!Number.isInteger(load.delayNumber) || load.delayNumber < 0 || load.delayNumber > 100) {
      throw new BlastInputError(`${name}: delay number must be between 0 and 100.`);
    }
    if (
      load.cartridges.length !== design.cartridges.length ||
      load.cartridges.some((count) => !Number.isInteger(count) || count < 0)
    ) {
      throw new BlastInputError(`${name}: check the cartridges per hole.`);
    }
    const each = (value: (index: number) => number) =>
      sum(load.cartridges.map((count, i) => count * value(i)));
    const chargePerHole = each((i) => design.cartridges[i]!.massKg);
    if (chargePerHole <= 0) {
      throw new BlastInputError(`${name}: enter the cartridges per hole.`);
    }
    const chargeLength = sum(
      load.cartridges.map((count, i) => (count * design.cartridges[i]!.lengthMm) / 1000),
    );
    const unchargedLength = holes[0]!.length - chargeLength;
    if (unchargedLength <= 0) {
      throw new BlastInputError(`${name}: the cartridges fill or exceed the hole length.`);
    }
    const pair = Math.floor((line.length - 1) / 4);
    const chargedHoles = holes.filter((h) => h.charged).length;
    return {
      name,
      zone,
      load,
      holes,
      chargedHoles,
      chargePerHole,
      charge: chargedHoles * chargePerHole,
      unchargedLength,
      burden,
      spacing: line.length < 2 ? null : measure(line[pair]!, line[pair + 1]!),
    };
  };

  const onArc = (r: number, degrees: number): FacePoint => {
    const angle = (degrees * Math.PI) / 180;
    return { x: r * Math.cos(angle), y: spring + r * Math.sin(angle) };
  };
  const arc = (r: number, holes: number, first: number) =>
    range(holes).map((i) =>
      onArc(r, holes === 1 ? 90 : first + (i * (180 - 2 * first)) / (holes - 1)),
    );

  /** From the arc at `r` in to the next ring, or to the top cut row. */
  const arcBurden = (r: number) => {
    const inner = design.rings.map((ring) => ring.radius).filter((other) => other < r);
    const from = inner.length === 0 ? cutHeights.at(-1)! : spring + Math.max(...inner);
    const to = spring + r;
    return from < to ? measure({ x: 0, y: from }, { x: 0, y: to }) : null;
  };

  /** From a horizontal row up to the next row or the lowest cut row. */
  const rowBurden = (height: number) => {
    const above = [lowestCut, ...design.rows.map((row) => row.height)].filter(
      (other) => other > height,
    );
    return above.length === 0
      ? null
      : measure({ x: 0, y: height }, { x: 0, y: Math.min(...above) });
  };

  const rowGroup = (name: string, zone: TunnelZone, row: HoleRow) => {
    const half = radius - row.wallGap;
    const line = range(row.holes).map((i) => ({
      x: row.holes === 1 ? 0 : -half + (i * 2 * half) / (row.holes - 1),
      y: row.height,
    }));
    return group(
      name,
      zone,
      row.load,
      line.map((p) => straight(p)),
      line,
      rowBurden(row.height),
    );
  };

  /** `at` places a hole; whole numbers are charged holes. */
  const contour = (holes: number, unchargedBetween: number, at: (i: number) => FacePoint) =>
    range(holes).flatMap((i) => [
      straight(at(i)),
      ...(i < holes - 1
        ? range(unchargedBetween).map((j) =>
            straight(at(i + (j + 1) / (unchargedBetween + 1)), false),
          )
        : []),
    ]);

  const groups: HoleGroup[] = [];
  const { stab, walls, crown } = design;
  if (stab) {
    const line = cutHeights.map((y) => ({ x: 0, y }));
    groups.push(
      group(
        'Stab holes',
        'cut',
        stab.load,
        line.map((p) => straight(p, true, stab.depth)),
        line,
      ),
    );
  }

  let x = 0;
  design.columns.forEach((column, i) => {
    const previous = x;
    x += column.step;
    const collar = x;
    const lean = column.angle === 90 ? 0 : design.depth / Math.tan((column.angle * Math.PI) / 180);
    groups.push(
      group(
        `Cut column ${i + 1}`,
        column.angle < 90 ? 'cut' : 'stoping',
        column.load,
        [1, -1].flatMap((side) =>
          cutHeights.map((y) => hole(side * collar, y, side * (collar - lean), design.depth, true)),
        ),
        cutHeights.map((y) => ({ x: -collar, y })),
        measure({ x: previous, y: lowestCut }, { x: collar, y: lowestCut }),
      ),
    );
  });

  design.rings.forEach((ring, i) => {
    const line = arc(ring.radius, ring.holes, ring.firstAngle);
    groups.push(
      group(
        `Ring ${i + 1}`,
        'stoping',
        ring.load,
        line.map((p) => straight(p)),
        line.toReversed(),
        arcBurden(ring.radius),
      ),
    );
  });
  design.rows.forEach((row, i) => {
    groups.push(rowGroup(`Stoping row ${i + 1}`, 'stoping', row));
  });

  if (walls) {
    const gap = walls.holesPerSide === 1 ? 0 : (spring - walls.lowest) / (walls.holesPerSide - 1);
    const at = (side: number, i: number) => ({ x: side * radius, y: walls.lowest + i * gap });
    groups.push(
      group(
        'Wall contour',
        'contour',
        walls.load,
        [1, -1].flatMap((side) =>
          contour(walls.holesPerSide, walls.unchargedBetween, (i) => at(side, i)),
        ),
        range(walls.holesPerSide).map((i) => at(-1, i)),
        x < radius && lowestCut <= spring
          ? measure({ x, y: lowestCut }, { x: radius, y: lowestCut })
          : null,
      ),
    );
  }

  const crownStep = crown.holes === 1 ? 0 : (180 - 2 * crown.firstAngle) / (crown.holes - 1);
  groups.push(
    group(
      'Crown contour',
      'contour',
      crown.load,
      contour(crown.holes, crown.unchargedBetween, (i) =>
        onArc(radius, crown.holes === 1 ? 90 : crown.firstAngle + i * crownStep),
      ),
      arc(radius, crown.holes, crown.firstAngle).toReversed(),
      arcBurden(radius),
    ),
    rowGroup('Lifters', 'lifters', design.lifters),
  );
  return groups;
}

const range = (length: number) => Array.from({ length }, (_, i) => i);

function positionIssues(design: TunnelDesign, groups: readonly HoleGroup[]): TunnelIssue[] {
  const issues: TunnelIssue[] = [];
  for (const group of groups) {
    const outside = group.holes.filter((h) => !insideProfile(design, h.x, h.y));
    if (outside.length > 0) {
      issues.push({
        message: `${group.name}: ${outside.length} of ${group.holes.length} holes are outside the tunnel profile.`,
        holes: new Set(outside),
      });
    }
  }

  groups.forEach((a, indexA) => {
    for (const b of groups.slice(indexA)) {
      const close = new Set<TunnelHole>();
      let closest = Infinity;
      a.holes.forEach((first, i) => {
        for (const second of a === b ? b.holes.slice(i + 1) : b.holes) {
          const distance = holeDistance(first, second);
          // The tolerance keeps rounding from flagging holes exactly at the
          // limit.
          if (distance < design.minHoleDistance - 1e-9) {
            close.add(first).add(second);
            closest = Math.min(closest, distance);
          }
        }
      });
      if (close.size === 0) continue;
      const who = a === b ? `${a.name}: holes` : `${a.name} and ${b.name}`;
      issues.push({
        message:
          closest < design.holeDiameterMm / 1000
            ? `${who} meet or run into each other.`
            : `${who} come within ${Math.floor(closest * 1000)} mm of each other. ` +
              `Your limit is ${Math.round(design.minHoleDistance * 1000)} mm.`,
        holes: close,
      });
    }
  });
  return issues;
}

/**
 * Shortest distance between the centrelines of two holes over their whole
 * length, so that angled holes meeting inside the rock are found too.
 */
function holeDistance(a: TunnelHole, b: TunnelHole): number {
  // Holes stay at one height, so the vertical part is constant and the rest is
  // the distance between two segments in plan (x, depth).
  const rise = a.y - b.y;
  const leanA = (a.endX - a.x) / a.depth;
  const leanB = (b.endX - b.x) / b.depth;
  const shared = Math.min(a.depth, b.depth);
  const gapAtFace = a.x - b.x;
  const gapAtEnd = gapAtFace + (leanA - leanB) * shared;
  let plan = 0;
  if (gapAtFace * gapAtEnd > 0) {
    // Without a crossing, the closest pair includes an end of one hole.
    plan = Math.min(
      pointToHole(a.x, 0, b),
      pointToHole(a.endX, a.depth, b),
      pointToHole(b.x, 0, a),
      pointToHole(b.endX, b.depth, a),
    );
  }
  return Math.sqrt(plan * plan + rise * rise);
}

function pointToHole(x: number, depth: number, h: TunnelHole): number {
  const dx = h.endX - h.x;
  const t = Math.min(
    1,
    Math.max(0, ((x - h.x) * dx + depth * h.depth) / (dx * dx + h.depth * h.depth)),
  );
  const ex = x - h.x - t * dx;
  const ey = depth - t * h.depth;
  return Math.sqrt(ex * ex + ey * ey);
}
