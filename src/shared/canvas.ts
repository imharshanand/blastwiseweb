export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** What part of a drawing is on screen, in the drawing's own units. */
export interface View {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Draws at natural size. `view` is only given on screen, to skip hidden detail. */
export type Paint = (ctx: CanvasRenderingContext2D, view?: View) => void;

export const fontFamily = 'Barlow, system-ui, sans-serif';

/** Below this scale, text on a drawing is too small to read. */
export const readableScale = 0.4;

export function line(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  width: number,
) {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function dashedLine(...[ctx, ...rest]: Parameters<typeof line>) {
  ctx.setLineDash([6, 4]);
  line(ctx, ...rest);
  ctx.setLineDash([]);
}

export function circle(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  paint: { fill?: string; stroke?: string; width?: number; alpha?: number },
) {
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  if (paint.fill) {
    ctx.globalAlpha = paint.alpha ?? 1;
    ctx.fillStyle = paint.fill;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (paint.stroke) {
    ctx.strokeStyle = paint.stroke;
    ctx.lineWidth = paint.width ?? 1;
    ctx.stroke();
  }
}

/** Text centred on a point, optionally on a patch that hides lines behind it. */
export function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  center: Point,
  color: string,
  { size = 13, background }: { size?: number; background?: string } = {},
) {
  ctx.font = `600 ${size}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (background) {
    const width = ctx.measureText(text).width + 4;
    const height = size * 1.2;
    ctx.fillStyle = background;
    ctx.fillRect(center.x - width / 2, center.y - height / 2, width, height);
  }
  ctx.fillStyle = color;
  // Middle alignment sits slightly high for digits.
  ctx.fillText(text, center.x, center.y + size * 0.06);
}
