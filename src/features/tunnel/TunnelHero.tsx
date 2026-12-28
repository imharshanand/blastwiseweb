import { useEffect, useMemo, useState } from 'react';

import { DrawingCanvas } from '../../shared/DrawingCanvas';
import { usePalette } from '../../shared/palette';
import { facePaint, faceSize } from './tunnelDrawing';
import { exampleTunnelForm, readTunnelForm } from './tunnelForm';

const example = readTunnelForm(exampleTunnelForm()).analysis!;

/** The example round firing once, as a picture for the home page. */
export function TunnelHero() {
  const palette = usePalette();
  const [step, setStep] = useState<number | null>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : -1,
  );
  useEffect(() => {
    if (step === null) return;
    const timer = setTimeout(
      () => setStep(step + 1 < example.steps.length ? step + 1 : null),
      step < 0 ? 900 : 450,
    );
    return () => clearTimeout(timer);
  }, [step]);
  const size = useMemo(() => faceSize(example.design), []);
  const paint = useMemo(() => facePaint(example, palette, { step }), [palette, step]);
  return (
    <figure className="hero-figure">
      <DrawingCanvas
        still
        content={size}
        paint={paint}
        label="Example tunnel face with its holes numbered in firing order"
      />
      <figcaption>
        An example round, numbered by delay. The numbers are invented, not a design.
      </figcaption>
    </figure>
  );
}
