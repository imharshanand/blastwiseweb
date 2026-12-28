import { useMemo } from 'react';

import { tunnelDesignToJson } from '../../core';
import { DesignActions } from '../../shared/DesignActions';
import { useOpenDesign } from '../../shared/designer';
import { DesignerLayout, EmptyDrawing } from '../../shared/DesignerLayout';
import {
  emptyTunnelForm,
  exampleTunnelForm,
  isUntouched,
  readTunnelForm,
  useTunnelDesigner,
} from './tunnelForm';
import { TunnelInputs } from './TunnelInputs';
import { TunnelViewer } from './TunnelViewer';

/** Inputs for a V-cut round in a D-shaped tunnel, with a live drawing. */
export function TunnelPage() {
  const { form, startNew } = useTunnelDesigner();
  const { saved, unsaved } = useOpenDesign(useTunnelDesigner);
  const result = useMemo(() => readTunnelForm(form), [form]);
  return (
    <DesignerLayout
      title="Tunnel round"
      actions={
        <DesignActions
          kind="tunnel"
          designer={useTunnelDesigner}
          data={result.analysis && tunnelDesignToJson(result.analysis.design)}
          isExample={form.isExample}
          emptyForm={emptyTunnelForm}
        />
      }
      inputs={<TunnelInputs />}
    >
      {result.analysis ? (
        <TunnelViewer
          analysis={result.analysis}
          isExample={form.isExample}
          designName={saved && (unsaved ? `${saved.name} (changed since saving)` : saved.name)}
        />
      ) : (
        <EmptyDrawing
          message={result.problem}
          wrong={result.wrong}
          onExample={isUntouched(form) ? () => startNew(exampleTunnelForm()) : null}
        />
      )}
    </DesignerLayout>
  );
}
