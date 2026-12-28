import { Maximize, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import type { Paint, Point, Size } from './canvas';
import { fontsReady } from './drawingExport';

interface Transform {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const padding = 16;
const maxScale = 4;

function fit(content: Size, viewport: Size): Transform {
  const scale = Math.max(
    0.01,
    Math.min(
      1.5,
      (viewport.width - padding * 2) / content.width,
      (viewport.height - padding * 2) / content.height,
    ),
  );
  return {
    scale,
    x: (viewport.width - content.width * scale) / 2,
    y: (viewport.height - content.height * scale) / 2,
  };
}

/** A drawing that can be moved, zoomed and clicked. Starts fully visible. */
export function DrawingCanvas({
  content,
  paint,
  label,
  onPick,
  actions,
  still = false,
}: {
  /** Natural size of the drawing. */
  content: Size;
  paint: Paint;
  /** Describes the drawing to screen readers. */
  label: string;
  /** Receives clicked places in the drawing's own units. */
  onPick?: (point: Point) => void;
  actions?: ReactNode;
  /** A plain picture that cannot be moved or zoomed. */
  still?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [viewport, setViewport] = useState<Size>({ width: 0, height: 0 });
  /** Null while the whole drawing is fitted to the frame. */
  const [moved, setMoved] = useState<Transform | null>(null);
  const [fontLoads, setFontLoads] = useState(0);

  // A drawing of another size starts fitted again.
  const [shownSize, setShownSize] = useState(content);
  if (shownSize.width !== content.width || shownSize.height !== content.height) {
    setShownSize(content);
    setMoved(null);
  }

  useLayoutEffect(() => {
    const element = frame.current!;
    const measure = () => setViewport({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    void fontsReady().then(() => active && setFontLoads((n) => n + 1));
    return () => {
      active = false;
    };
  }, []);

  const transform = moved ?? fit(content, viewport);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || viewport.width === 0 || viewport.height === 0) return;
    const { scale, x, y } = transform;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(viewport.width * ratio);
    const height = Math.round(viewport.height * ratio);
    if (ctx.canvas.width !== width) ctx.canvas.width = width;
    if (ctx.canvas.height !== height) ctx.canvas.height = height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);
    paint(ctx, {
      scale,
      left: -x / scale,
      top: -y / scale,
      right: (viewport.width - x) / scale,
      bottom: (viewport.height - y) / scale,
    });
  }, [paint, transform, viewport, fontLoads]);

  /** Moves and zooms, keeping the place under `at` still. */
  const change = useCallback(
    (by: { zoom?: number; dx?: number; dy?: number; at?: Point }) =>
      setMoved((previous) => {
        const whole = fit(content, viewport);
        const from = previous ?? whole;
        const at = by.at ?? { x: viewport.width / 2, y: viewport.height / 2 };
        const scale = Math.min(
          maxScale,
          Math.max(Math.min(0.3, whole.scale), from.scale * (by.zoom ?? 1)),
        );
        const ratio = scale / from.scale;
        // Some of the drawing always stays in the frame.
        const hold = (value: number, size: number, space: number) =>
          Math.min(space - 40, Math.max(40 - size * scale, value));
        return {
          scale,
          x: hold(at.x - (at.x - from.x) * ratio + (by.dx ?? 0), content.width, viewport.width),
          y: hold(at.y - (at.y - from.y) * ratio + (by.dy ?? 0), content.height, viewport.height),
        };
      }),
    [content, viewport],
  );

  const place = (event: { clientX: number; clientY: number }): Point => {
    const box = frame.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  // Trackpad pinches arrive as Ctrl + wheel. The plain wheel scrolls the page.
  useEffect(() => {
    if (still) return;
    const element = frame.current!;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      change({ zoom: Math.exp(-event.deltaY * 0.004), at: place(event) });
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [change, still]);

  const pointers = useRef(new Map<number, Point>());
  /** Where a press began, until it turns into a drag. */
  const press = useRef<Point | null>(null);

  if (still) {
    return (
      <div ref={frame} className="drawing-frame still">
        <canvas ref={canvas} role="img" aria-label={label} />
      </div>
    );
  }

  return (
    <div className="drawing">
      <div
        ref={frame}
        className="drawing-frame"
        role="group"
        aria-label="Drawing. Arrow keys move it, plus and minus zoom, 0 fits it to the frame."
        tabIndex={0}
        // While everything is visible, a finger can still scroll the page.
        style={{ touchAction: moved ? 'none' : 'pan-y' }}
        onKeyDown={(event) => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          const step = 48;
          const actions: Record<string, () => void> = {
            ArrowLeft: () => change({ dx: step }),
            ArrowRight: () => change({ dx: -step }),
            ArrowUp: () => change({ dy: step }),
            ArrowDown: () => change({ dy: -step }),
            '+': () => change({ zoom: 1.25 }),
            '=': () => change({ zoom: 1.25 }),
            '-': () => change({ zoom: 0.8 }),
            '0': () => setMoved(null),
          };
          const action = actions[event.key];
          if (!action) return;
          event.preventDefault();
          action();
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const at = place(event);
          pointers.current.set(event.pointerId, at);
          press.current = pointers.current.size === 1 ? at : null;
        }}
        onPointerMove={(event) => {
          const before = pointers.current.get(event.pointerId);
          if (!before) return;
          const now = place(event);
          if (press.current && Math.hypot(now.x - press.current.x, now.y - press.current.y) < 5) {
            return;
          }
          press.current = null;
          pointers.current.set(event.pointerId, now);
          const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
          if (other) {
            const distance = (p: Point) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
            change({ zoom: distance(now) / distance(before), at: other });
          } else {
            change({ dx: now.x - before.x, dy: now.y - before.y });
          }
        }}
        onPointerUp={(event) => {
          pointers.current.delete(event.pointerId);
          if (press.current && onPick) {
            const { scale, x, y } = transform;
            onPick({ x: (press.current.x - x) / scale, y: (press.current.y - y) / scale });
          }
          press.current = null;
        }}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          press.current = null;
        }}
      >
        <canvas ref={canvas} role="img" aria-label={label} />
      </div>
      <div className="drawing-tools">
        {actions}
        <button
          type="button"
          className="icon-button"
          title="Fit to frame"
          aria-label="Fit to frame"
          onClick={() => setMoved(null)}
        >
          <Maximize size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => change({ zoom: 1.25 })}
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => change({ zoom: 0.8 })}
        >
          <Minus size={18} />
        </button>
      </div>
    </div>
  );
}
