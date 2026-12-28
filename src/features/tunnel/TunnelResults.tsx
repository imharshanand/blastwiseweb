import { faceArea, type FaceMeasure, type TunnelAnalysis } from '../../core';
import { counted, kilograms, metres } from '../../shared/format';
import { Notice, Section } from '../../shared/layout';

/** The verdict of the checks, including what could not be checked. */
export function TunnelSummary({ analysis }: { analysis: TunnelAnalysis }) {
  const issues = analysis.issues.length;
  const unchecked = analysis.delaysWithoutTime.length > 0;
  return (
    <div className="verdict" role="status">
      <Notice tone={issues > 0 ? 'bad' : unchecked ? 'info' : 'good'}>
        <strong>
          {issues > 0
            ? `${counted(issues, 'problem')} found`
            : unchecked
              ? 'Hole positions pass; delays not checked'
              : 'Hole positions and delays pass'}
        </strong>
        <p>
          {analysis.chargedHoles} charged, {analysis.unchargedHoles} uncharged holes.{' '}
          {kilograms(analysis.totalCharge)}, {analysis.powderFactor.toFixed(2)} kg/m³.
        </p>
      </Notice>
    </div>
  );
}

const Lines = ({ rows }: { rows: [string, string][] }) => (
  <dl className="lines">
    {rows.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

const lengthOf = (measure: FaceMeasure | null) =>
  measure ? metres(measure.length) : 'not applicable';

export function TunnelResults({ analysis }: { analysis: TunnelAnalysis }) {
  const { design, issues, delaysWithoutTime: missing } = analysis;
  return (
    <div className="results">
      <Section title="Checks">
        {issues.map(({ message }) => (
          <Notice key={message} tone="bad">
            {message}
          </Notice>
        ))}
        {issues.length === 0 && (
          <Notice tone="good">Holes are inside the profile and no closer than your limit.</Notice>
        )}
        {missing.length > 0 && (
          <Notice>Delay overlap not checked. Enter times for delay {missing.join(', ')}.</Notice>
        )}
      </Section>
      <Section title="Round">
        <Lines
          rows={[
            ['Face area', `${faceArea(design).toFixed(2)} m²`],
            ['Rock broken', `${analysis.volume.toFixed(2)} m³`],
            ['Charged holes', `${analysis.chargedHoles}`],
            ['Uncharged holes', `${analysis.unchargedHoles}`],
            ['Total explosive', kilograms(analysis.totalCharge)],
            ['Powder factor', `${analysis.powderFactor.toFixed(2)} kg/m³`],
            ['Maximum charge per delay', kilograms(analysis.maxChargePerDelay)],
          ]}
        />
        <p className="muted">
          {missing.length === 0
            ? `Maximum charge adds all holes firing within ${design.delayWindowMs} ms.`
            : 'Maximum charge is the largest single delay number. It may be higher if delays overlap.'}
        </p>
      </Section>
      <Section title="Firing order">
        <Lines
          rows={analysis.steps.map(({ delayNumber, timeMs, holes, charge }) => [
            `Delay ${delayNumber}${timeMs === null ? '' : ` at ${timeMs} ms`}`,
            `${counted(holes, 'hole')}, ${kilograms(charge)}`,
          ])}
        />
      </Section>
      <Section title="Holes">
        {analysis.groups.map((group) => (
          <div className="hole-group" key={group.name}>
            <h3>
              {group.name} · delay {group.load.delayNumber}
            </h3>
            <p>
              {group.chargedHoles} × {kilograms(group.chargePerHole)} = {kilograms(group.charge)}
              <br />
              Burden {lengthOf(group.burden)}, spacing {lengthOf(group.spacing)}
              <br />
              Length {metres(group.holes[0]!.length)}, of which {metres(group.unchargedLength)}{' '}
              uncharged
            </p>
          </div>
        ))}
      </Section>
      <Section title="How to read this">
        <p>
          Burden and spacing are measured on the face; in the V-cut they change with depth. Apart
          from the V-cut, holes are taken as straight in, without look-out. Times are nominal;
          detonator scatter is not included. A blasting engineer must check the design before use.
        </p>
      </Section>
    </div>
  );
}
