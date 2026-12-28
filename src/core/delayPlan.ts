import { BlastInputError } from './errors';
import { JsonReader, type JsonObject } from './json';
import { markValidated, type Validated } from './validated';

/**
 * Where firing starts when the bench is seen from above.
 *
 * Row 1 is on this side. From a corner, holes are counted from that corner and
 * each row fires along its length. From the middle, holes are counted from the
 * left and each row fires outwards both ways, which gives a V pattern.
 */
export const startPoints = [
  'topLeft',
  'topMiddle',
  'topRight',
  'bottomLeft',
  'bottomMiddle',
  'bottomRight',
] as const;
export type StartPoint = (typeof startPoints)[number];

export const isMiddle = (start: StartPoint) => start === 'topMiddle' || start === 'bottomMiddle';
export const isRight = (start: StartPoint) => start === 'topRight' || start === 'bottomRight';
export const isBottom = (start: StartPoint) => start.startsWith('bottom');

export const maxRows = 50;
export const maxHolesPerRow = 100;
export const maxDelay = 60000;

/** The inputs of a row-and-column delay layout. All times are whole ms. */
export interface DelayPlanInput {
  holesPerRow: number;
  /** Firing time of the first hole, at the starting column of the first row. */
  initialTime: number;
  delayWithinRow: number;
  /** One entry per row after the first. */
  delaysBetweenRows: readonly number[];
  /** Holes firing less than this many ms apart are treated as overlapping. */
  delayWindow: number;
  start: StartPoint;
  /**
   * Added to every hole right of the starting column when firing from the
   * middle, so that matching holes on the two sides need not fire together.
   * Always 0 when starting from a corner.
   */
  rightSideExtra: number;
}

export type DelayPlan = Validated<DelayPlanInput>;

export function createDelayPlan(input: DelayPlanInput): DelayPlan {
  const { holesPerRow, delaysBetweenRows, delayWindow, start } = input;
  if (!wholeBetween(holesPerRow, 1, maxHolesPerRow)) {
    throw new BlastInputError(`Holes per row must be between 1 and ${maxHolesPerRow}.`);
  }
  if (delaysBetweenRows.length >= maxRows) {
    throw new BlastInputError(`A layout can have up to ${maxRows} rows.`);
  }
  if (!wholeBetween(delayWindow, 1, maxDelay)) {
    throw new BlastInputError(`Delay window must be between 1 and ${maxDelay} ms.`);
  }
  const delays = [
    input.initialTime,
    input.delayWithinRow,
    input.rightSideExtra,
    ...delaysBetweenRows,
  ];
  if (!delays.every((delay) => wholeBetween(delay, 0, maxDelay))) {
    throw new BlastInputError(`Delays must be between 0 and ${maxDelay} ms.`);
  }
  return markValidated({
    ...input,
    delaysBetweenRows: [...delaysBetweenRows],
    rightSideExtra: isMiddle(start) ? input.rightSideExtra : 0,
  });
}

const wholeBetween = (value: number, low: number, high: number) =>
  Number.isInteger(value) && value >= low && value <= high;

/** Throws `BlastInputError` for unknown versions, wrong types or invalid values. */
export function delayPlanFromJson(json: unknown): DelayPlan {
  const reader = new JsonReader(json, unsupportedLayout);
  // Plans written before these could be chosen start at the top left.
  const start = startPoints.find((point) => point === (reader.get('start') ?? 'topLeft'));
  if (reader.get('version') !== 1 || !start) throw unsupportedLayout();
  return createDelayPlan({
    holesPerRow: reader.integer('holesPerRow'),
    initialTime: reader.integer('initialTimeMs'),
    delayWithinRow: reader.integer('delayWithinRowMs'),
    delaysBetweenRows: reader.integers('delaysBetweenRowsMs'),
    delayWindow: reader.integer('delayWindowMs'),
    start,
    rightSideExtra: reader.get('rightSideExtraMs') == null ? 0 : reader.integer('rightSideExtraMs'),
  });
}

export const unsupportedLayout = () => new BlastInputError('This layout file is not supported.');

export const delayPlanToJson = (plan: DelayPlan): JsonObject => ({
  version: 1,
  holesPerRow: plan.holesPerRow,
  initialTimeMs: plan.initialTime,
  delayWithinRowMs: plan.delayWithinRow,
  delaysBetweenRowsMs: plan.delaysBetweenRows,
  delayWindowMs: plan.delayWindow,
  start: plan.start,
  rightSideExtraMs: plan.rightSideExtra,
});

/**
 * The column that fires first in each row. With an even number of holes, the
 * left one of the middle two.
 */
export const startColumn = (plan: DelayPlan) =>
  isMiddle(plan.start) ? Math.floor((plan.holesPerRow - 1) / 2) : 0;

export const rowCount = (plan: DelayPlan) => plan.delaysBetweenRows.length + 1;

/** `row` and `column` start at 0, counted as `StartPoint` describes. */
export interface TimedHole {
  readonly row: number;
  readonly column: number;
  /** Firing time, ms. */
  readonly time: number;
  /** Whether any other hole fires within the delay window of this one. */
  readonly overlaps: boolean;
}

export interface DelayAnalysis {
  readonly plan: DelayPlan;
  /** Row by row, then by column. */
  readonly holes: readonly TimedHole[];
  /**
   * The most holes that fire within any single delay window. Multiply by the
   * charge per hole to estimate the maximum charge per delay.
   */
  readonly maxHolesInWindow: number;
  /** Firing time of the last hole, ms. */
  readonly lastFiringTime: number;
  readonly overlappingHoles: readonly TimedHole[];
}

export function analyseDelays(plan: DelayPlan): DelayAnalysis {
  const first = startColumn(plan);
  const placed: { row: number; column: number; time: number }[] = [];
  let rowStart = plan.initialTime;
  for (let row = 0; row < rowCount(plan); row++) {
    if (row > 0) rowStart += plan.delaysBetweenRows[row - 1]!;
    for (let column = 0; column < plan.holesPerRow; column++) {
      placed.push({
        row,
        column,
        time:
          rowStart +
          Math.abs(column - first) * plan.delayWithinRow +
          (column > first ? plan.rightSideExtra : 0),
      });
    }
  }

  // In time order, a hole overlaps something exactly when it overlaps one of
  // its two neighbours, so sorting avoids comparing every pair.
  const sorted = placed.map((hole) => hole.time).sort((a, b) => a - b);
  const overlapping = new Set<number>();
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]! - sorted[i - 1]! < plan.delayWindow) {
      overlapping.add(sorted[i - 1]!).add(sorted[i]!);
    }
  }

  let peak = 0;
  for (let start = 0, end = 0; end < sorted.length; end++) {
    while (sorted[end]! - sorted[start]! >= plan.delayWindow) start++;
    peak = Math.max(peak, end - start + 1);
  }

  const holes = placed.map((hole) => ({ ...hole, overlaps: overlapping.has(hole.time) }));
  return {
    plan,
    holes,
    maxHolesInWindow: peak,
    lastFiringTime: sorted.at(-1)!,
    overlappingHoles: holes.filter((hole) => hole.overlaps),
  };
}

/** The other holes that fire within the delay window of `hole`. */
export const overlapsWith = (analysis: DelayAnalysis, hole: TimedHole) =>
  analysis.holes.filter(
    (other) =>
      (other.row !== hole.row || other.column !== hole.column) &&
      Math.abs(other.time - hole.time) < analysis.plan.delayWindow,
  );
