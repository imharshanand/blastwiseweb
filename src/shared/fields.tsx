import { Minus, Plus } from 'lucide-react';
import { useId, type ReactNode } from 'react';

import { parseNumber, parseWhole, withDecimalPoint } from './numbers';

/** A labelled number input that always shows its unit. */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  whole = false,
  optional = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string | undefined;
  whole?: boolean | undefined;
  optional?: boolean | undefined;
}) {
  const id = useId();
  const invalid = value !== '' && (whole ? parseWhole(value) : parseNumber(value)) === null;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {unit && <span className="visually-hidden">, {unit}</span>}
        {optional && <span className="optional"> (optional)</span>}
      </label>
      <div className="field-box" data-invalid={invalid || undefined}>
        <input
          id={id}
          inputMode={whole ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={value}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(event) => onChange(withDecimalPoint(event.target.value))}
        />
        {unit && (
          <span className="unit" aria-hidden="true">
            {unit}
          </span>
        )}
      </div>
      {invalid && (
        <p className="field-error" id={`${id}-error`}>
          {whole ? 'Enter a whole number' : 'Enter a valid number'}
        </p>
      )}
    </div>
  );
}

/** A whole number that can be typed or nudged with − and +. */
export function StepperField({
  label,
  value,
  onChange,
  unit,
  helper,
  min = 0,
  trailing,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string;
  helper?: string;
  min?: number;
  trailing?: ReactNode;
}) {
  const id = useId();
  const invalid = value !== '' && parseWhole(value) === null;
  const nudge = (by: number) => onChange(String(Math.max(min, (parseWhole(value) ?? 0) + by)));
  return (
    <div className="stepper">
      <label htmlFor={id}>
        {label}
        {unit && ` (${unit})`}
        {helper && <small>{helper}</small>}
      </label>
      <div className="stepper-box" data-invalid={invalid || undefined}>
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => nudge(-1)}>
          <Minus size={18} />
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="–"
          value={value}
          aria-invalid={invalid}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="button" aria-label={`Increase ${label}`} onClick={() => nudge(1)}>
          <Plus size={18} />
        </button>
      </div>
      {trailing}
    </div>
  );
}
