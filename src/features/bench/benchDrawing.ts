import {
  isBottom,
  isRight,
  rowCount,
  startColumn,
  type DelayAnalysis,
  type DelayPlan,
  type TimedHole,
} from '../../core';
import {
  circle,
  label,
  line,
  readableScale,
  type Paint,
  type Point,
  type Size,
} from '../../shared/canvas';
import { sequenceColor, type Palette } from '../../shared/palette';

// Where holes sit on the canvas. Shared by drawing and hit testing.
const cell = { width: 56, height: 64 };
const rowLabelWidth = 36;
const radius = 12;

export const benchSize = (plan: DelayPlan): Size => ({
  width: rowLabelWidth + plan.holesPerRow * cell.width,
  height: rowCount(plan) * cell.height,
});

// Turning works both ways: from hole to place and from place to hole.
const across = (plan: DelayPlan, column: number) =>
  isRight(plan.start) ? plan.holesPerRow - 1 - column : column;
const down = (plan: DelayPlan, row: number) =>
  isBottom(plan.start) ? rowCount(plan) - 1 - row : row;

const centerOf = (plan: DelayPlan, row: number, column: number): Point => ({
  x: rowLabelWidth + (across(plan, column) + 0.5) * cell.width,
  y: down(plan, row) * cell.height + 22,
});

export function holeAt({ plan, holes }: DelayAnalysis, at: Point): TimedHole | null {
  const column = Math.floor((at.x - rowLabelWidth) / cell.width);
  const row = Math.floor(at.y / cell.height);
  if (column < 0 || row < 0 || column >= plan.holesPerRow || row >= rowCount(plan)) return null;
  return holes[down(plan, row) * plan.holesPerRow + across(plan, column)] ?? null;
}

/**
 * Paints the layout. With `now`, a time in ms, only holes that have fired by
 * then are filled in; without it every hole is.
 */
export function benchPaint(
  analysis: DelayAnalysis,
  colors: Palette,
  { now = null, selected = null }: { now?: number | null; selected?: TimedHole | null } = {},
): Paint {
  const { plan, holes, lastFiringTime } = analysis;
  const first = plan.initialTime;
  const span = Math.max(1, lastFiringTime - first);
  const start = startColumn(plan);
  return (ctx, view) => {
    const showText = !view || view.scale >= readableScale;
    const visible = ({ x, y }: Point) =>
      !view ||
      (x > view.left - cell.width &&
        x < view.right + cell.width &&
        y > view.top - cell.height &&
        y < view.bottom + cell.height);

    // Each row runs away from its starting hole, which follows from the
    // starting hole of the row before.
    for (let row = 0; row < rowCount(plan); row++) {
      const from = centerOf(plan, row, 0);
      line(ctx, from, centerOf(plan, row, plan.holesPerRow - 1), colors.faint, 2);
      if (row > 0) {
        line(ctx, centerOf(plan, row - 1, start), centerOf(plan, row, start), colors.faint, 2);
      }
      if (showText) label(ctx, `R${row + 1}`, { x: rowLabelWidth / 2, y: from.y }, colors.muted);
    }

    for (const hole of holes) {
      const center = centerOf(plan, hole.row, hole.column);
      if (!visible(center)) continue;
      if (showText) {
        const below = { x: center.x, y: center.y + 24 };
        // The patch keeps times readable where they cross the line between rows.
        label(ctx, `${hole.time}`, below, hole.overlaps ? colors.error : colors.ink, {
          background: colors.panel,
        });
      }
      if (now !== null && hole.time > now) {
        circle(ctx, center, radius, { fill: colors.panel, stroke: colors.outline, width: 1.5 });
        continue;
      }
      // Holes that fired within the last delay window glow together, which is
      // exactly the group that adds up to the charge per delay.
      if (now !== null && now - hole.time < plan.delayWindow) {
        const fill = hole.overlaps ? colors.error : colors.primary;
        circle(ctx, center, radius + 7, { fill, alpha: 0.28 });
      }
      if (hole.overlaps) {
        circle(ctx, center, radius, { fill: colors.error });
        // The cross keeps overlaps recognisable without relying on colour.
        const arm = radius * Math.SQRT1_2 * 0.6;
        const { x, y } = center;
        line(ctx, { x: x - arm, y: y - arm }, { x: x + arm, y: y + arm }, colors.onError, 2.5);
        line(ctx, { x: x + arm, y: y - arm }, { x: x - arm, y: y + arm }, colors.onError, 2.5);
      } else {
        const fill = sequenceColor(colors, (hole.time - first) / span);
        circle(ctx, center, radius, { fill, stroke: colors.primary, width: 1.5 });
      }
    }

    // Marks where firing starts.
    circle(ctx, centerOf(plan, 0, start), radius + 4, { stroke: colors.accent, width: 2.5 });
    if (selected) {
      const center = centerOf(plan, selected.row, selected.column);
      circle(ctx, center, radius + 4, { stroke: colors.ink, width: 2.5 });
    }
  };
}
