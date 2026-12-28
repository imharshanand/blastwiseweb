import { FolderOpen, Save } from 'lucide-react';
import { Link } from 'react-router';

import type { JsonObject } from '../core';
import { useLeaveWarning, useOpenDesign, type Designer } from './designer';
import { useDesigns, type DesignKind } from './designs';
import { askConfirm, askName, tell } from './dialogs';

/** Name of the open design with its save, open and clear buttons. */
export function DesignActions<Form>({
  kind,
  designer,
  data,
  isExample = false,
  emptyForm,
}: {
  kind: DesignKind;
  designer: Designer<Form>;
  /** The design on screen, or null while the inputs are incomplete or wrong. */
  data: JsonObject | null;
  isExample?: boolean;
  emptyForm: () => Form;
}) {
  const { saved, unsaved } = useOpenDesign(designer);
  useLeaveWarning(unsaved);

  const save = async () => {
    if (!data) return tell('Complete the layout before saving it.');
    const name = saved?.name ?? (await askName('Save design', 'Save'));
    if (name === null) return;
    try {
      const design = { kind, name, data, isExample };
      designer.getState().saved(await useDesigns.getState().save(design, saved?.id));
      tell(`Saved “${name}”.`);
    } catch (error) {
      console.error(error);
      tell('Not saved. Your browser is out of space or blocks storage for this site.');
    }
  };
  const clear = async () => {
    const discard =
      !unsaved ||
      (await askConfirm('Clear this layout?', 'Changes that are not saved are lost.', 'Clear'));
    if (discard) designer.getState().startNew(emptyForm());
  };

  return (
    <div className="design-actions">
      {saved && (
        <p className="design-name">
          {saved.name}
          {unsaved && <span> (changes not saved)</span>}
        </p>
      )}
      <button type="button" className="button quiet" onClick={() => void save()}>
        <Save size={18} aria-hidden="true" /> Save
      </button>
      <Link className="button quiet" to="/designs">
        <FolderOpen size={18} aria-hidden="true" /> Saved designs
      </Link>
      <button type="button" className="button quiet" onClick={() => void clear()}>
        Clear
      </button>
    </div>
  );
}
