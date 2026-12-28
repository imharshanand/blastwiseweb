import { useState } from 'react';

import { BlastInputError } from '../../core';
import { NumberField } from '../../shared/fields';
import { PageHeader, Section } from '../../shared/layout';
import { parseNumber } from '../../shared/numbers';
import { formatResult, type Calculator, type CalculatorOutput } from './calculators';

type Outcome =
  | { state: 'incomplete' }
  | { state: 'wrong'; message: string }
  | { state: 'done'; outputs: readonly CalculatorOutput[] };

function evaluate(calculator: Calculator, texts: Record<string, string>): Outcome {
  const values: Record<string, number> = {};
  for (const { id, optional } of calculator.inputs) {
    const text = texts[id] ?? '';
    const value = optional && text === '' ? 0 : parseNumber(text);
    if (value === null) return { state: 'incomplete' };
    values[id] = value;
  }
  try {
    return { state: 'done', outputs: calculator.compute(values) };
  } catch (error) {
    if (error instanceof BlastInputError) return { state: 'wrong', message: error.message };
    throw error;
  }
}

/** Inputs with a result that follows every change. */
export function CalculatorPage({ calculator }: { calculator: Calculator }) {
  const [texts, setTexts] = useState<Record<string, string>>({});
  const outcome = evaluate(calculator, texts);
  const groups = [...new Set(calculator.inputs.map((input) => input.group ?? 'Inputs'))];
  return (
    <div className="page">
      <PageHeader title={calculator.title}>
        <button type="button" className="button quiet" onClick={() => setTexts({})}>
          Clear
        </button>
      </PageHeader>
      <div className="calculator">
        <div>
          {groups.map((group) => (
            <Section key={group} title={group}>
              <div className="field-grid">
                {calculator.inputs
                  .filter((input) => (input.group ?? 'Inputs') === group)
                  .map(({ id, label, unit, optional }) => (
                    <NumberField
                      key={id}
                      label={label}
                      unit={unit}
                      optional={optional}
                      value={texts[id] ?? ''}
                      onChange={(value) => setTexts((all) => ({ ...all, [id]: value }))}
                    />
                  ))}
              </div>
            </Section>
          ))}
          <Section title="Formula">
            {calculator.formula.map((line) => (
              <p className="formula" key={line}>
                {line}
              </p>
            ))}
            {calculator.note && <p className="muted">{calculator.note}</p>}
          </Section>
        </div>
        <div className={`result ${outcome.state}`} role="status" aria-label="Result">
          {outcome.state === 'done' ? (
            <dl>
              {outcome.outputs.map(({ label, value, unit }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {formatResult(value)} <span>{unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>
              {outcome.state === 'wrong'
                ? outcome.message
                : 'Fill in the values to see the result.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
