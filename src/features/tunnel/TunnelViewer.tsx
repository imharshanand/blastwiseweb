import { Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { tunnelZones, type TunnelAnalysis } from '../../core';
import { DrawingCanvas } from '../../shared/DrawingCanvas';
import { ExportMenu } from '../../shared/ExportMenu';
import { kilograms, metres } from '../../shared/format';
import { usePalette } from '../../shared/palette';
import {
  facePaint,
  faceSize,
  holeAt,
  sectionPaint,
  sectionSize,
  zoneColors,
  zoneNames,
  type PickedHole,
} from './tunnelDrawing';
import { faceExport, sectionExport, stepLabel, stepMs, tunnelReport } from './tunnelExport';
import { TunnelResults, TunnelSummary } from './TunnelResults';

const views = { face: 'Face', section: 'Cut section', results: 'Results' };
type TunnelView = keyof typeof views;

/** Face drawing with firing steps, cut section and results. */
export function TunnelViewer({
  analysis,
  isExample,
  designName,
}: {
  analysis: TunnelAnalysis;
  /** Marks saved pictures as an example. */
  isExample: boolean;
  designName: string | null;
}) {
  const palette = usePalette();
  const { design, steps } = analysis;
  const [view, setView] = useState<TunnelView>('face');
  const [dimensions, setDimensions] = useState(false);
  const [byOrder, setByOrder] = useState(false);
  const [selected, setSelected] = useState<PickedHole | null>(null);
  /** Null once everything has fired, which is also the resting state. */
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  // Playback and the selected hole belong to one round only.
  const [shown, setShown] = useState(analysis);
  if (shown !== analysis) {
    setShown(analysis);
    setSelected(null);
    setStep(null);
    setPlaying(false);
  }

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      const next = (step ?? 0) + 1;
      if (next < steps.length) {
        setStep(next);
      } else {
        setStep(null);
        setPlaying(false);
      }
    }, stepMs);
    return () => clearTimeout(timer);
  }, [playing, step, steps]);

  const face = useMemo(
    () => ({
      size: faceSize(design),
      paint: facePaint(analysis, palette, {
        step,
        selected: selected?.hole ?? null,
        dimensions,
        byOrder,
      }),
    }),
    [analysis, design, palette, step, selected, dimensions, byOrder],
  );
  const section = useMemo(
    () => ({ size: sectionSize(design), paint: sectionPaint(analysis, palette) }),
    [analysis, design, palette],
  );
  const exportMenu = (
    <ExportMenu
      drawing={() =>
        view === 'section'
          ? sectionExport(analysis, palette, isExample)
          : faceExport(analysis, palette, { isExample, dimensions, byOrder })
      }
      report={() => tunnelReport(analysis, isExample)}
      designName={designName}
      animated={view === 'face'}
    />
  );

  return (
    <div className="viewer">
      <TunnelSummary analysis={analysis} />
      <div className="switch" role="group" aria-label="View">
        {(Object.entries(views) as [TunnelView, string][]).map(([id, name]) => (
          <button
            type="button"
            key={id}
            aria-pressed={view === id}
            onClick={() => {
              setPlaying(false);
              setView(id);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      {view === 'results' && <TunnelResults analysis={analysis} />}

      {view === 'section' && (
        <>
          <DrawingCanvas
            key="section"
            content={section.size}
            paint={section.paint}
            label="Section through the V-cut"
            actions={exportMenu}
          />
          <p>Cut holes seen from above, to scale in length and angle. Every cut row is the same.</p>
        </>
      )}

      {view === 'face' && (
        <>
          <DrawingCanvas
            key="face"
            content={face.size}
            paint={face.paint}
            label={
              `Tunnel face with ${analysis.chargedHoles} charged and ` +
              `${analysis.unchargedHoles} uncharged holes. The Results view lists them.`
            }
            onPick={(point) => setSelected(holeAt(analysis, point))}
            actions={exportMenu}
          />
          <div className="playback">
            <button
              type="button"
              className="icon-button strong"
              aria-label={playing ? 'Pause' : 'Play firing order'}
              title={playing ? 'Pause' : 'Play firing order'}
              onClick={() => {
                if (!playing) setStep(step ?? 0);
                setPlaying(!playing);
              }}
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <input
              type="range"
              aria-label="Firing step"
              aria-valuetext={step === null ? 'All delays' : `Delay ${steps[step]!.delayNumber}`}
              min={0}
              max={steps.length}
              value={step ?? steps.length}
              onChange={(event) => {
                setPlaying(false);
                const index = Number(event.target.value);
                setStep(index < steps.length ? index : null);
              }}
            />
          </div>
          <p role="status">
            <strong>
              {step === null ? `All ${steps.length} delays shown.` : `${stepLabel(steps[step]!)}.`}
            </strong>
          </p>
          <div className="chips">
            <label className="chip">
              <input
                type="checkbox"
                checked={dimensions}
                onChange={(event) => setDimensions(event.target.checked)}
              />
              Burden and spacing
            </label>
            <label className="chip">
              <input
                type="checkbox"
                checked={byOrder}
                onChange={(event) => setByOrder(event.target.checked)}
              />
              Colour by order
            </label>
          </div>
          {!byOrder && (
            <div className="legend">
              {tunnelZones.map((zone) => (
                <span key={zone}>
                  <i className="dot" style={{ background: zoneColors[zone] }} /> {zoneNames[zone]}
                </span>
              ))}
            </div>
          )}
          <p role="status">
            {selected
              ? describe(selected)
              : 'Click or tap a hole for details. Hole size is not to scale.'}
          </p>
        </>
      )}
    </div>
  );
}

function describe({ group, hole }: PickedHole): string {
  const side =
    Math.abs(hole.x) < 0.005
      ? 'On the centreline'
      : `${metres(Math.abs(hole.x))} ${hole.x < 0 ? 'left' : 'right'} of centre`;
  const contents = hole.charged
    ? `delay ${group.load.delayNumber}, ${kilograms(group.chargePerHole)}`
    : 'uncharged';
  return `${group.name}, ${contents}. ${side}, ${metres(hole.y)} above floor, ${metres(hole.length)} long.`;
}
