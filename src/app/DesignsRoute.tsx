import { useNavigate } from 'react-router';

import { designKindNames, useDesigns, type SavedDesign } from '../shared/designs';
import { askConfirm, tell } from '../shared/dialogs';
import { DesignsPage } from '../features/designs/DesignsPage';
import { useBenchDesigner } from '../features/bench/benchForm';
import { useTunnelDesigner } from '../features/tunnel/tunnelForm';
import { openDesign, problemWith } from './openDesign';

/** Whether opening another design would lose what is on the layout page. */
function hasUnsavedWork(kind: SavedDesign['kind']): boolean {
  const designer = kind === 'bench' ? useBenchDesigner : useTunnelDesigner;
  const { edited, savedId } = designer.getState();
  const { designs } = useDesigns.getState();
  return edited || (savedId !== null && !designs.some((design) => design.id === savedId));
}

export function DesignsRoute() {
  const navigate = useNavigate();
  const open = async (design: SavedDesign) => {
    const problem = problemWith(design);
    if (problem) return tell(problem);
    if (hasUnsavedWork(design.kind)) {
      const replace = await askConfirm(
        'Replace unsaved changes?',
        `The ${designKindNames[design.kind].toLowerCase()} layout has changes that are not saved. ` +
          `Opening “${design.name}” discards them.`,
        'Discard and open',
      );
      if (!replace) return;
    }
    openDesign(design);
    await navigate(`/layout/${design.kind}`);
  };
  return <DesignsPage problemWith={problemWith} onOpen={open} />;
}
