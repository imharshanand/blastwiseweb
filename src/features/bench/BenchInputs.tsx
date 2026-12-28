import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Plus,
  Table,
  X,
} from 'lucide-react';
import { useState } from 'react';

import { isMiddle, maxRows } from '../../core';
import { NumberField, StepperField } from '../../shared/fields';
import { Section } from '../../shared/layout';
import { rowDelay, useBenchDesigner, type BenchForm } from './benchForm';
import { vibrationNote } from './benchText';
import { LimitPicker } from './LimitPicker';
import { ParameterSections } from './ParameterSections';

const starts = [
  ['topLeft', ArrowDownRight, 'Top left'],
  ['topMiddle', ArrowDown, 'Top middle'],
  ['topRight', ArrowDownLeft, 'Top right'],
  ['bottomLeft', ArrowUpRight, 'Bottom left'],
  ['bottomMiddle', ArrowUp, 'Bottom middle'],
  ['bottomRight', ArrowUpLeft, 'Bottom right'],
] as const;

export function BenchInputs() {
  const { form, change } = useBenchDesigner();
  const [picking, setPicking] = useState(false);
  const set = (values: Partial<BenchForm>) => change((current) => ({ ...current, ...values }));

  return (
    <>
      <ParameterSections />

      <Section title="Pattern">
        <StepperField
          label="Holes per row"
          min={1}
          value={form.holes}
          onChange={(holes) => set({ holes })}
        />
        <StepperField
          label="Delay within rows"
          unit="ms"
          value={form.within}
          onChange={(within) => set({ within })}
        />
      </Section>

      <Section title="Start firing from">
        <div className="start-grid" role="radiogroup" aria-label="Start firing from">
          {starts.map(([start, Icon, name]) => (
            <label key={start} className="chip">
              <input
                type="radio"
                name="start"
                checked={form.start === start}
                onChange={() => set({ start })}
              />
              <Icon size={16} aria-hidden="true" />
              {name}
            </label>
          ))}
        </div>
        <p className="muted">
          {isMiddle(form.start)
            ? 'V pattern: each row fires from its middle hole outwards. Row 1 is on this side and holes count from the left.'
            : 'Row 1 and hole 1 are at this corner. Arrows show the way the firing moves.'}
        </p>
        {isMiddle(form.start) && (
          <StepperField
            label="Extra delay, right side"
            helper="At 0, matching holes on both sides fire together"
            unit="ms"
            value={form.rightExtra}
            onChange={(rightExtra) => set({ rightExtra })}
          />
        )}
      </Section>

      <Section title="Delay between rows">
        {form.rowDelays.map(({ id, value }, i) => (
          <StepperField
            key={id}
            label={`Row ${i + 1} to ${i + 2}`}
            unit="ms"
            value={value}
            onChange={(next) =>
              set({
                rowDelays: form.rowDelays.map((row) => (row.id === id ? { id, value: next } : row)),
              })
            }
            trailing={
              <button
                type="button"
                className="icon-button plain"
                aria-label={`Remove row ${i + 2}`}
                title={`Remove row ${i + 2}`}
                onClick={() => set({ rowDelays: form.rowDelays.filter((row) => row.id !== id) })}
              >
                <X size={18} />
              </button>
            }
          />
        ))}
        <button
          type="button"
          className="button quiet"
          disabled={form.rowDelays.length + 1 >= maxRows}
          onClick={() =>
            // Rows usually share one delay, so start from the previous row's.
            set({
              rowDelays: [...form.rowDelays, rowDelay(form.rowDelays.at(-1)?.value ?? '')],
            })
          }
        >
          <Plus size={18} aria-hidden="true" /> Add row
        </button>
      </Section>

      <Section title="Timing check">
        <StepperField
          label="Delay window"
          helper="Holes closer than this overlap"
          unit="ms"
          min={1}
          value={form.window}
          onChange={(window) => set({ window })}
        />
        <StepperField
          label="Initial time"
          helper="When the first hole fires"
          unit="ms"
          value={form.initial}
          onChange={(initial) => set({ initial })}
        />
      </Section>

      <Section title="Charge and vibration (optional)">
        <NumberField
          label="Charge per hole"
          unit="kg"
          value={form.charge}
          onChange={(charge) => set({ charge })}
        />
        <NumberField
          label="Distance to the nearest structure"
          unit="m"
          value={form.distance}
          onChange={(distance) => set({ distance })}
        />
        <div className="field-grid">
          <NumberField
            label="Site constant K"
            value={form.siteK}
            onChange={(siteK) => set({ siteK })}
          />
          <NumberField
            label="Site constant b"
            value={form.siteB}
            onChange={(siteB) => set({ siteB })}
          />
        </div>
        <NumberField
          label="Vibration limit"
          unit="mm/s"
          value={form.limit}
          // A typed limit no longer comes from the table.
          onChange={(limit) => set({ limit, limitSource: null })}
        />
        {form.limitSource && <p className="source">{form.limitSource}</p>}
        <button type="button" className="button quiet" onClick={() => setPicking(true)}>
          <Table size={18} aria-hidden="true" /> Pick a DGMS limit
        </button>
        <p className="muted">
          K and b must come from blasts monitored at your site, fitted in mm/s, m and kg.{' '}
          {vibrationNote}
        </p>
      </Section>

      {picking && (
        <LimitPicker
          onClose={() => setPicking(false)}
          onPick={(limit, limitSource) => {
            set({ limit, limitSource });
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
