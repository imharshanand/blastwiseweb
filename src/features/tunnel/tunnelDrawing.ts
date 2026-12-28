import {
  archRadius,
  wallHeight,
  type FaceMeasure,
  type HoleGroup,
  type TunnelAnalysis,
  type TunnelDesign,
  type TunnelHole,
  type TunnelZone,
} from '../../core';
import {
  circle,
  dashedLine,
  label as drawLabel,
  line,
  readableScale,
  type Paint,
  type Point,
  type Size,
} from '../../shared/canvas';
import { metres, trimmed } from '../../shared/format';
import { sequenceColor, textOn, type Palette } from '../../shared/palette';

/**
 * Fixed colours, easy to tell apart with common colour blindness. Holes also
 * carry their delay number, so nothing depends on colour alone.
 */
export const zoneColors: Record<TunnelZone, string> = {
  cut: '#f2c037',
  stoping: '#e07b39',
  contour: '#0072b2',
  lifters: '#009e73',
};
export const zoneNames: Record<TunnelZone, string> = {
  cut: 'Cut',
  stoping: 'Stoping',
  contour: 'Contour',
  lifters: 'Lifters',
};

// Maps the face, in metres, to the canvas. Shared by drawing and hit testing.
const scale = 80;
const margin = 56;
const holeRadius = 13;

export const faceSize = (design: TunnelDesign): Size => ({
  width: design.width * scale + margin * 2,
  height: design.height * scale + margin * 2,
});

const onFace = (design: TunnelDesign, { x, y }: Point): Point => ({
  x: margin + (x + archRadius(design)) * scale,
  y: margin + (design.height - y) * scale,
});

export interface PickedHole {
  readonly group: HoleGroup;
  readonly hole: TunnelHole;
}

export function holeAt({ design, groups }: TunnelAnalysis, at: Point): PickedHole | null {
  let best: PickedHole | null = null;
  let closest = 24;
  for (const group of groups) {
    for (const hole of group.holes) {
      const center = onFace(design, hole);
      const distance = Math.hypot(center.x - at.x, center.y - at.y);
      if (distance < closest) {
        closest = distance;
        best = { group, hole };
      }
    }
  }
  return best;
}

const label = (
  ctx: CanvasRenderingContext2D,
  text: string,
  center: Point,
  color: string,
  background?: string,
) => drawLabel(ctx, text, center, color, { size: 12, ...(background ? { background } : {}) });

const shift = (p: Point, x: number, y: number): Point => ({ x: p.x + x, y: p.y + y });

export function facePaint(
  analysis: TunnelAnalysis,
  colors: Palette,
  {
    step = null,
    selected = null,
    dimensions = false,
    byOrder = false,
  }: {
    /** Index of the firing step to highlight, or null to show every hole fired. */
    step?: number | null;
    selected?: TunnelHole | null;
    dimensions?: boolean;
    /** Shade by firing order instead of zone. */
    byOrder?: boolean;
  } = {},
): Paint {
  const { design, groups, steps, issues } = analysis;
  const radius = archRadius(design);
  const spring = wallHeight(design);
  const at = (x: number, y: number) => onFace(design, { x, y });
  const order = new Map(steps.map(({ delayNumber }, i) => [delayNumber, i]));
  const faulty = new Set(issues.flatMap((issue) => [...issue.holes]));
  const measures: [FaceMeasure, string, string][] = !dimensions
    ? []
    : groups.flatMap(({ burden, spacing }) => [
        ...(burden ? [[burden, 'B', colors.primary] as [FaceMeasure, string, string]] : []),
        ...(spacing ? [[spacing, 'S', colors.accent] as [FaceMeasure, string, string]] : []),
      ]);

  return (ctx, view) => {
    const showText = !view || view.scale >= readableScale;
    const arch = at(0, spring);
    const springLeft = at(-radius, spring);
    const springRight = at(radius, spring);
    const floor = at(0, 0).y;
    ctx.beginPath();
    ctx.moveTo(springLeft.x, floor);
    ctx.lineTo(springLeft.x, springLeft.y);
    ctx.arc(arch.x, arch.y, radius * scale, Math.PI, 0);
    ctx.lineTo(springRight.x, floor);
    ctx.closePath();
    ctx.fillStyle = colors.surface;
    ctx.fill();
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    dashedLine(ctx, at(0, 0), at(0, design.height), colors.faint, 1);
    dashedLine(ctx, springLeft, springRight, colors.faint, 1);

    for (const [{ from, to }, , color] of measures) {
      line(ctx, onFace(design, from), onFace(design, to), color, 2);
    }

    for (const { holes, load, zone } of groups) {
      const index = order.get(load.delayNumber)!;
      const fired = step === null || index <= step;
      const color = byOrder
        ? sequenceColor(colors, index / Math.max(1, order.size - 1))
        : zoneColors[zone];
      for (const hole of holes) {
        const center = onFace(design, hole);
        const size = hole.charged ? holeRadius : 5;
        if (index === step && hole.charged) {
          circle(ctx, center, size + 7, { fill: colors.primary, alpha: 0.35 });
        }
        const filled = hole.charged && fired;
        circle(ctx, center, size, {
          fill: filled ? color : colors.surface,
          stroke: colors.ink,
          width: 1.2,
        });
        if (faulty.has(hole)) {
          circle(ctx, center, size + 3, { stroke: colors.error, width: 3.5 });
        }
        if (showText && hole.charged) {
          label(ctx, `${load.delayNumber}`, center, filled ? textOn(color) : colors.ink);
        }
      }
    }

    // Labels go above the holes, their lines below.
    for (const [{ from, to, length }, prefix, color] of measures) {
      const a = onFace(design, from);
      const b = onFace(design, to);
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      // Beside upright lines, below level ones, so labels miss the holes.
      const upright = Math.abs(b.x - a.x) < Math.abs(b.y - a.y);
      const place = upright ? shift(middle, 24, 0) : shift(middle, 0, 11);
      label(ctx, `${prefix} ${length.toFixed(2)}`, place, color, colors.surface);
    }
    if (showText) {
      label(ctx, `Width ${metres(design.width)}`, shift(at(0, 0), 0, 36), colors.ink);
      label(
        ctx,
        `Height ${metres(design.height)}`,
        shift(at(0, design.height), 0, -36),
        colors.ink,
      );
    }
    if (selected) {
      circle(ctx, onFace(design, selected), holeRadius + 4, { stroke: colors.ink, width: 2.5 });
    }
  };
}

const sectionScale = 100;
const sectionMargin = 64;

export const sectionSize = (design: TunnelDesign): Size => ({
  width: design.width * sectionScale + sectionMargin * 2,
  height: design.depth * sectionScale + sectionMargin * 2,
});

/** The cut seen from above: the face at the bottom, rock towards the top. */
export function sectionPaint(analysis: TunnelAnalysis, colors: Palette): Paint {
  const { design, stab, columns } = analysis;
  const half = archRadius(design);
  const at = (x: number, depth: number): Point => ({
    x: sectionMargin + (x + half) * sectionScale,
    y: sectionMargin + (design.depth - depth) * sectionScale,
  });
  // Every cut row looks the same from above, so one is drawn.
  const oneRow = (group: HoleGroup) => group.holes.filter((hole) => hole.y === group.holes[0]!.y);
  const drill = (ctx: CanvasRenderingContext2D, hole: TunnelHole, zone: TunnelZone) => {
    const collar = at(hole.x, 0);
    const end = at(hole.endX, hole.depth);
    ctx.lineCap = 'round';
    line(ctx, collar, end, colors.ink, 8);
    line(ctx, collar, end, zoneColors[zone], 5);
    ctx.lineCap = 'butt';
    return { collar, end };
  };

  return (ctx) => {
    dashedLine(ctx, at(-half, design.depth), at(half, design.depth), colors.outline, 1.5);
    if (design.pull < design.depth) {
      dashedLine(ctx, at(-half, design.pull), at(half, design.pull), colors.primary, 1.5);
      label(
        ctx,
        `Pull ${metres(design.pull)}`,
        shift(at(-half, design.pull), -4, 11),
        colors.primary,
        colors.panel,
      );
    }
    label(
      ctx,
      `Depth ${metres(design.depth)}`,
      shift(at(-half, design.depth), -4, -11),
      colors.ink,
    );

    if (stab) {
      const hole = stab.holes[0]!;
      const { end } = drill(ctx, hole, stab.zone);
      label(ctx, metres(hole.length), shift(end, 0, -16), colors.ink, colors.panel);
    }
    columns.forEach((group, i) => {
      for (const hole of oneRow(group)) {
        const { collar, end } = drill(ctx, hole, group.zone);
        // Lengths on the right half, angles on the left.
        if (hole.x > 0) {
          const place = shift(end, 6, i % 2 === 1 ? -32 : -16);
          label(ctx, metres(hole.length), place, colors.ink, colors.panel);
        } else {
          label(ctx, `${trimmed(design.columns[i]!.angle)}°`, shift(collar, 0, 16), colors.ink);
        }
      }
      if (group.burden) {
        const { from, to, length } = group.burden;
        const place = shift(at((from.x + to.x) / 2, 0), 0, 16);
        label(ctx, length.toFixed(2), place, colors.primary);
      }
    });
    line(ctx, at(-half, 0), at(half, 0), colors.ink, 3);
    label(ctx, 'Tunnel face', shift(at(0, 0), 0, 40), colors.muted);
  };
}
