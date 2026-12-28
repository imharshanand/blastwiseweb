import { Activity, Pause, Play, Scale } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { overlapsWith, rowCount, type BenchAnalysis, type TimedHole } from '../../core';
import { DrawingCanvas } from '../../shared/DrawingCanvas';
import { ExportMenu } from '../../shared/ExportMenu';
import { counted } from '../../shared/format';
import { Notice } from '../../shared/layout';
import { sequenceColor, usePalette } from '../../shared/palette';
import { benchPaint, benchSize, holeAt } from './benchDrawing';
import { benchDrawingExport, benchReport, playbackMs } from './benchExport';
import { chargeText, overlapText, startNames, vibrationText } from './benchText';

/**
 * Blast time during playback, in ms. Null at rest, when every hole has fired
 * and the full layout is visible.
 */
function usePlayback(start: number, end: number, duration: number) {
  const [now, setNow] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let previous: number | null = null;
    let request = requestAnimationFrame(function tick(timestamp) {
      const passed = previous === null ? 0 : timestamp - previous;
      previous = timestamp;
      setNow((time) => {
        const next = (time ?? start) + (passed / duration) * (end - start);
        return Math.min(next, end);
      });
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [playing, start, end, duration]);
  if (playing && now !== null && now >= end) {
    setPlaying(false);
    setNow(null);
  }
  return {
    now,
    playing,
    toggle: () => setPlaying((value) => !value),
    seek: (time: number) => {
      setPlaying(false);
      setNow(time >= end ? null : time);
    },
  };
}

/** The checked layout: verdict, drawing, playback and firing times. */
export function BenchViewer({
  analysis,
  designName,
}: {
  analysis: BenchAnalysis;
  designName: string | null;
}) {
  const { delays } = analysis;
  const { plan } = delays;
  const palette = usePalette();
  const [selected, setSelected] = useState<TimedHole | null>(null);
  const end = delays.lastFiringTime + plan.delayWindow;
  const { now, playing, toggle, seek } = usePlayback(plan.initialTime, end, playbackMs(delays));
  // Playback and the selected hole belong to one layout only.
  const [shown, setShown] = useState(analysis);
  if (shown !== analysis) {
    setShown(analysis);
    setSelected(null);
    seek(end);
  }
  const size = useMemo(() => benchSize(plan), [plan]);
  const paint = useMemo(
    () => benchPaint(delays, palette, { now, selected }),
    [delays, palette, now, selected],
  );
  const charge = chargeText(analysis);
  const vibration = vibrationText(analysis);
  const shownTime = Math.min(Math.floor(now ?? end), delays.lastFiringTime);

  return (
    <div className="viewer">
      <div className="verdict" role="status">
        <Notice tone={delays.overlappingHoles.length === 0 ? 'good' : 'bad'}>
          <strong>{overlapText(analysis)}</strong>
          <p>
            Up to {delays.maxHolesInWindow} in one window. Last hole at {delays.lastFiringTime} ms.
            Nominal times; detonator scatter is not included.
          </p>
        </Notice>
        {charge && <Notice icon={Scale}>{charge}</Notice>}
        {vibration && (
          <Notice {...(analysis.exceedsLimit ? { tone: 'bad' } : { icon: Activity })}>
            {vibration}
          </Notice>
        )}
      </div>

      <DrawingCanvas
        content={size}
        paint={paint}
        label={
          `Hole layout. ${counted(rowCount(plan), 'row')} of ` +
          `${counted(plan.holesPerRow, 'hole')}, starting at the ${startNames[plan.start]}.`
        }
        onPick={(point) => setSelected(holeAt(delays, point))}
        actions={
          <ExportMenu
            drawing={() => benchDrawingExport(analysis, palette)}
            report={() => benchReport(analysis)}
            designName={designName}
          />
        }
      />

      <div className="playback">
        <button
          type="button"
          className="icon-button strong"
          aria-label={playing ? 'Pause' : 'Play in slow motion'}
          title={playing ? 'Pause' : 'Play in slow motion'}
          onClick={toggle}
        >
          {playing ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <input
          type="range"
          aria-label="Blast time"
          aria-valuetext={`${shownTime} ms`}
          min={plan.initialTime}
          max={end}
          step={1}
          value={Math.floor(now ?? end)}
          onChange={(event) => seek(Number(event.target.value))}
        />
        <output>{shownTime} ms</output>
      </div>

      <div className="legend">
        <span>
          <i className="ring" /> Start
        </span>
        <span>
          Fires first
          <i
            className="ramp"
            style={{
              background: `linear-gradient(90deg, ${sequenceColor(palette, 0)}, ${sequenceColor(palette, 1)})`,
            }}
          />
          last
        </span>
        <span>
          <i className="cross">×</i> Overlaps
        </span>
      </div>
      <p role="status">
        {selected ? describe(analysis, selected) : 'Click or tap a hole for details.'}
      </p>
      <FiringTimes analysis={analysis} />
    </div>
  );
}

function describe({ delays }: BenchAnalysis, hole: TimedHole): string {
  const title = `Row ${hole.row + 1}, hole ${hole.column + 1} fires at ${hole.time} ms.`;
  const others = overlapsWith(delays, hole);
  if (others.length === 0) return `${title} No overlap.`;
  const shown = others.slice(0, 3).map((other) => `R${other.row + 1} H${other.column + 1}`);
  const more = others.length > 3 ? ` and ${others.length - 3} more` : '';
  return `${title} Overlaps ${shown.join(', ')}${more}.`;
}

/** The drawing as text: for screen readers, copying and checking overlaps. */
function FiringTimes({ analysis: { delays } }: { analysis: BenchAnalysis }) {
  const [open, setOpen] = useState(false);
  const { plan, holes } = delays;
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Firing times as a table</summary>
      {/* Up to 5000 cells, so only made when wanted. */}
      {open && (
        <div className="table-scroll" tabIndex={0} role="group" aria-label="Firing times">
          <table className="times">
            <caption>Times in ms. An asterisk marks a time that overlaps another.</caption>
            <thead>
              <tr>
                <th scope="col">Row</th>
                {Array.from({ length: plan.holesPerRow }, (_, i) => (
                  <th scope="col" key={i}>
                    {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rowCount(plan) }, (_, row) => (
                <tr key={row}>
                  <th scope="row">{row + 1}</th>
                  {holes.slice(row * plan.holesPerRow, (row + 1) * plan.holesPerRow).map((hole) => (
                    <td key={hole.column} className={hole.overlaps ? 'overlap' : undefined}>
                      {hole.time}
                      {hole.overlaps && '*'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
