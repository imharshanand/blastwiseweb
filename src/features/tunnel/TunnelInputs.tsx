import { Plus, X } from 'lucide-react';

import { NumberField } from '../../shared/fields';
import { Notice, Section } from '../../shared/layout';
import {
  cartridgeSpecs,
  cutSpecs,
  delayNumbers,
  generalSpecs,
  groupForm,
  groupSpecs,
  groupSummary,
  minDistanceSpec,
  useTunnelDesigner,
  windowSpec,
  type FieldSpec,
  type GroupForm,
  type GroupKind,
  type TunnelForm,
} from './tunnelForm';

function Fields({
  specs,
  values,
  onChange,
}: {
  specs: readonly FieldSpec[];
  values: readonly string[];
  onChange: (values: readonly string[]) => void;
}) {
  return (
    <div className="field-grid">
      {specs.map((spec, i) => (
        <NumberField
          key={spec.label}
          {...spec}
          value={values[i] ?? ''}
          onChange={(value) => onChange(values.with(i, value))}
        />
      ))}
    </div>
  );
}

function Group({
  name,
  group,
  onChange,
  onRemove,
}: {
  name: string;
  group: GroupForm;
  onChange: (group: GroupForm) => void;
  onRemove?: () => void;
}) {
  return (
    <details className="group">
      <summary>
        <span>
          {name}
          <small>{groupSummary(group)}</small>
        </span>
      </summary>
      <Fields
        specs={groupSpecs(group.kind)}
        values={group.values}
        onChange={(values) => onChange({ ...group, values })}
      />
      {onRemove && (
        <button type="button" className="button quiet" onClick={onRemove}>
          <X size={18} aria-hidden="true" /> Remove {name.toLowerCase()}
        </button>
      )}
    </details>
  );
}

function AddButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" className="button quiet" onClick={onClick}>
      <Plus size={18} aria-hidden="true" /> Add {name.toLowerCase()}
    </button>
  );
}

function GroupList({
  name,
  kind,
  groups,
  onChange,
}: {
  name: string;
  kind: GroupKind;
  groups: readonly GroupForm[];
  onChange: (groups: readonly GroupForm[]) => void;
}) {
  return (
    <>
      {groups.map((group, i) => (
        <Group
          key={group.id}
          name={`${name} ${i + 1}`}
          group={group}
          onChange={(changed) => onChange(groups.with(i, changed))}
          onRemove={() => onChange(groups.toSpliced(i, 1))}
        />
      ))}
      <AddButton name={name} onClick={() => onChange([...groups, groupForm(kind)])} />
    </>
  );
}

/** A group that a round can do without. */
function OptionalGroup({
  name,
  kind,
  group,
  onChange,
}: {
  name: string;
  kind: GroupKind;
  group: GroupForm | null;
  onChange: (group: GroupForm | null) => void;
}) {
  return group ? (
    <Group
      key={group.id}
      name={name}
      group={group}
      onChange={onChange}
      onRemove={() => onChange(null)}
    />
  ) : (
    <AddButton name={name} onClick={() => onChange(groupForm(kind))} />
  );
}

export function TunnelInputs() {
  const { form, change } = useTunnelDesigner();
  const set = (values: Partial<TunnelForm>) => change((current) => ({ ...current, ...values }));
  const numbers = delayNumbers(form);
  return (
    <>
      {form.isExample && (
        <Section>
          <Notice tone="warning">
            Example with invented numbers, not a recommended design. Replace every value with your
            own.
          </Notice>
          <button type="button" className="button quiet" onClick={() => set({ isExample: false })}>
            These are my values
          </button>
        </Section>
      )}
      <Section title="D-shaped tunnel">
        <Fields
          specs={generalSpecs}
          values={form.general}
          onChange={(general) => set({ general })}
        />
      </Section>
      <Section title="Cartridge 1">
        <Fields
          specs={cartridgeSpecs}
          values={form.cartridge1}
          onChange={(cartridge1) => set({ cartridge1 })}
        />
      </Section>
      <Section title="Cartridge 2 (optional)">
        <Fields
          specs={cartridgeSpecs}
          values={form.cartridge2}
          onChange={(cartridge2) => set({ cartridge2 })}
        />
      </Section>
      <Section title="V-cut">
        <Fields specs={cutSpecs} values={form.cut} onChange={(cut) => set({ cut })} />
        <OptionalGroup
          name="Stab holes"
          kind="stab"
          group={form.stab}
          onChange={(stab) => set({ stab })}
        />
        <GroupList
          name="Cut column"
          kind="column"
          groups={form.columns}
          onChange={(columns) => set({ columns })}
        />
      </Section>
      <Section title="Stoping">
        <GroupList
          name="Ring"
          kind="ring"
          groups={form.rings}
          onChange={(rings) => set({ rings })}
        />
        <GroupList
          name="Stoping row"
          kind="row"
          groups={form.rows}
          onChange={(rows) => set({ rows })}
        />
      </Section>
      <Section title="Contour and lifters">
        <OptionalGroup
          name="Wall contour"
          kind="walls"
          group={form.walls}
          onChange={(walls) => set({ walls })}
        />
        <Group name="Crown contour" group={form.crown} onChange={(crown) => set({ crown })} />
        <Group name="Lifters" group={form.lifters} onChange={(lifters) => set({ lifters })} />
      </Section>
      <Section title="Checks">
        <Fields
          specs={[minDistanceSpec, windowSpec]}
          values={[form.minDistance, form.window]}
          onChange={([minDistance = '', window = '']) => set({ minDistance, window })}
        />
      </Section>
      <Section title="Delay times (optional)">
        <p className="muted">
          Nominal firing time of each delay number, from the detonator datasheet. Needed to check
          overlaps.
        </p>
        <div className="field-grid">
          {numbers.map((number) => (
            <NumberField
              key={number}
              label={`Delay ${number}`}
              unit="ms"
              whole
              value={form.delayTimes[number] ?? ''}
              onChange={(value) => set({ delayTimes: { ...form.delayTimes, [number]: value } })}
            />
          ))}
        </div>
      </Section>
    </>
  );
}
