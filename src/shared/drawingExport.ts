import { fontFamily, type Paint, type Size } from './canvas';
import type { Palette } from './palette';

/** One picture of an exported animation. */
export interface ExportFrame {
  readonly caption: string;
  readonly durationMs: number;
  readonly paint: Paint;
}

/**
 * A drawing on a page of its own, with the text it needs once it has left the
 * site: what it is, its key figures, the result of the checks and the warning.
 */
export interface DrawingExport {
  /** Start of the file name. */
  readonly name: string;
  readonly title: string;
  readonly notes: readonly string[];
  /** Shown in the error colour above the notes. */
  readonly warnings: readonly string[];
  readonly palette: Palette;
  /** Natural size of the drawing. */
  readonly size: Size;
  /** The still picture. */
  readonly paint: Paint;
  /** Empty when the drawing does not move. */
  readonly frames: readonly ExportFrame[];
}

export const engineerWarning =
  'Made with BlastWise. Results are estimates. A qualified blasting engineer must check this design before use.';

// Longest sides, in pixels. The still is large enough to zoom into; the
// animation is small enough to send.
const photoSide = 4096;
const animationSide = 1080;

const margin = 28;
const gap = 8;
const captionHeight = 40;

function newCanvas(size: Size, scale: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(size.width * scale));
  canvas.height = Math.max(1, Math.floor(size.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available');
  return { canvas, ctx };
}

async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('The picture could not be encoded');
  return blob;
}

/**
 * Drawings must not be made before their font has arrived. If it never does,
 * they are made in the system's own.
 */
export const fontsReady = () =>
  Promise.allSettled(
    ['400', '600', '700'].map((w) => document.fonts.load(`${w} 13px Barlow`, 'R1')),
  );

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const longer = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(longer).width > width) {
      lines.push(current);
      current = word;
    } else {
      current = longer;
    }
  }
  return [...lines, current];
}

/** Lays out title, drawing, caption and notes from top to bottom. */
function layOutPage(drawing: DrawingExport, hasCaption: boolean) {
  const { palette, size } = drawing;
  const width = Math.max(520, size.width) + margin * 2;
  const { ctx: ruler } = newCanvas({ width: 1, height: 1 }, 1);
  const block = (text: string, px: number, color: string, weight: number) => {
    const font = `${weight} ${px}px ${fontFamily}`;
    ruler.font = font;
    const lines = wrap(ruler, text, width - margin * 2);
    return { lines, font, color, lineHeight: px * 1.3, height: lines.length * px * 1.3 };
  };
  const title = block(drawing.title, 22, palette.ink, 700);
  const below = [
    ...drawing.warnings.map((text) => block(text, 15, palette.error, 700)),
    ...drawing.notes.map((text) => block(text, 14, palette.ink, 400)),
    block(engineerWarning, 12, palette.muted, 400),
  ];
  const height =
    margin * 2 +
    title.height +
    gap +
    size.height +
    (hasCaption ? captionHeight : 0) +
    below.reduce((total, item) => total + gap + item.height, 0);

  const write = (ctx: CanvasRenderingContext2D, item: typeof title, y: number) => {
    ctx.font = item.font;
    ctx.fillStyle = item.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    item.lines.forEach((text, i) => ctx.fillText(text, margin, y + i * item.lineHeight));
  };

  const paint = (ctx: CanvasRenderingContext2D, scale: number, draw: Paint, caption?: string) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = palette.panel;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    write(ctx, title, margin);
    let y = margin + title.height + gap;
    ctx.save();
    ctx.translate((width - size.width) / 2, y);
    draw(ctx);
    ctx.restore();
    y += size.height;
    if (hasCaption) {
      ctx.font = `700 20px ${fontFamily}`;
      ctx.fillStyle = palette.primary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(caption ?? '', width / 2, y + gap, width - margin * 2);
      y += captionHeight;
    }
    for (const item of below) {
      y += gap;
      write(ctx, item, y);
      y += item.height;
    }
  };
  return { size: { width, height }, paint };
}

export async function toPng(drawing: DrawingExport): Promise<Blob> {
  await fontsReady();
  const page = layOutPage(drawing, false);
  const scale = Math.min(3, photoSide / Math.max(page.size.width, page.size.height));
  const { canvas, ctx } = newCanvas(page.size, scale);
  page.paint(ctx, scale, drawing.paint);
  return toBlob(canvas);
}

/** Only the drawing, without title and notes, for a report that has its own. */
export async function drawingToPng(drawing: DrawingExport): Promise<Uint8Array> {
  await fontsReady();
  const { size, palette } = drawing;
  const scale = Math.min(3, 3000 / Math.max(size.width, size.height));
  const { canvas, ctx } = newCanvas(size, scale);
  ctx.fillStyle = palette.panel;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  drawing.paint(ctx);
  return new Uint8Array(await (await toBlob(canvas)).arrayBuffer());
}

/** Encodes the frames as a looping GIF. `onProgress` goes from 0 to 1. */
export async function toGif(
  drawing: DrawingExport,
  onProgress: (fraction: number) => void,
): Promise<Blob> {
  const [{ GIFEncoder, applyPalette, quantize }] = await Promise.all([
    import('gifenc'),
    fontsReady(),
  ]);
  const { frames } = drawing;
  const page = layOutPage(drawing, true);
  const scale = Math.min(1.5, animationSide / Math.max(page.size.width, page.size.height));
  const { canvas, ctx } = newCanvas(page.size, scale);
  const { width, height } = canvas;
  const pixels = (frame: ExportFrame) => {
    page.paint(ctx, scale, frame.paint, frame.caption);
    return ctx.getImageData(0, 0, width, height).data;
  };

  // One palette for all frames, so that colours do not flicker. The last frame
  // has every hole colour and the middle one has highlighted holes.
  const samples = [frames[Math.floor(frames.length / 2)]!, frames.at(-1)!].map(pixels);
  const both = new Uint8ClampedArray(samples[0]!.length * 2);
  samples.forEach((sample, i) => both.set(sample, i * sample.length));
  const palette = quantize(both, 256);

  const gif = GIFEncoder();
  for (const [i, frame] of frames.entries()) {
    gif.writeFrame(applyPalette(pixels(frame), palette), width, height, {
      ...(i === 0 ? { palette } : {}),
      delay: frame.durationMs,
    });
    onProgress((i + 1) / frames.length);
    // Lets the page redraw and stay responsive between frames.
    await new Promise((resolve) => setTimeout(resolve));
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
