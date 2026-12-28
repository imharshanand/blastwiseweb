import { analyseBlastParameters, type BlastParameter, type BlastResult } from '../../core';
import { NumberField } from '../../shared/fields';
import { kilograms, trimmed } from '../../shared/format';
import { Section } from '../../shared/layout';
import { readParameters, useBenchDesigner } from './benchForm';
import { parameterFields } from './benchText';

/** One hole's design. Every block below the first follows from the same inputs. */
export function ParameterSections() {
  const { form, change } = useBenchDesigner();
  const results = analyseBlastParameters(readParameters(form.parameters));
  const field = (id: BlastParameter) => {
    const { label, unit, optional } = parameterFields[id];
    return (
      <NumberField
        key={id}
        label={label}
        unit={unit}
        optional={optional}
        value={form.parameters[id]}
        onChange={(value) =>
          change((current) => ({
            ...current,
            parameters: { ...current.parameters, [id]: value },
          }))
        }
      />
    );
  };
  const { charge } = results;
  const chargeText = charge && 'value' in charge ? trimmed(charge.value) : null;

  return (
    <>
      <Section title="Blast design parameters">
        <div className="field-grid">
          {(
            [
              'holeDiameterMm',
              'chargeDiameterMm',
              'densityGcc',
              'burden',
              'spacing',
              'benchHeight',
              'subgrade',
              'deck',
              'stemming',
            ] as const
          ).map(field)}
        </div>
        <Result label="Hole depth" unit="m" result={results.holeDepth} />
        <p className="muted">For vertical holes with one explosive. Boosters are not included.</p>
      </Section>

      <Section title="Linear charge density">
        <Result
          label="Per metre of charged hole"
          unit="kg/m"
          result={results.linearDensity}
          missing="Enter the explosive diameter and density."
        />
      </Section>

      <Section title="Explosive per hole">
        <Result
          label="Per hole"
          unit="kg"
          result={charge}
          missing="Enter the explosive, bench height and stemming."
        />
        {chargeText !== null &&
          (chargeText === form.charge ? (
            <p className="muted">Used as the charge per hole for the vibration check.</p>
          ) : (
            <button
              type="button"
              className="button quiet"
              onClick={() => change((current) => ({ ...current, charge: chargeText }))}
            >
              Use {kilograms(Number(chargeText))} for the vibration check
            </button>
          ))}
      </Section>

      <Section title="Volume of rock">
        <Result
          label="Per hole"
          unit="m³"
          result={results.volume}
          missing="Enter the burden, spacing and bench height."
        />
      </Section>

      <Section title="Density of rock">
        {field('rockDensity')}
        <Result label="Rock per hole" unit="t" result={results.mass} />
      </Section>

      <Section title="Specific charge factor">
        <Result
          label="Explosive per m³ of rock"
          unit="kg/m³"
          result={results.specificCharge}
          missing="Needs the explosive per hole and the volume of rock."
        />
      </Section>
    </>
  );
}

function Result({
  label,
  unit,
  result,
  missing,
}: {
  label: string;
  unit: string;
  result: BlastResult;
  /** Shown in place of the result while inputs are missing. */
  missing?: string;
}) {
  if (!result && missing) return <p className="muted">{missing}</p>;
  if (result && 'problem' in result) return <p className="field-error">{result.problem}</p>;
  return (
    <dl className="lines">
      <div>
        <dt>{label}</dt>
        <dd>{result ? `${trimmed(result.value)} ${unit}` : '–'}</dd>
      </div>
    </dl>
  );
}
