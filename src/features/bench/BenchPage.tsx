import { useMemo } from 'react';

import { benchDesignToJson } from '../../core';
import { DesignActions } from '../../shared/DesignActions';
import { useOpenDesign } from '../../shared/designer';
import { DesignerLayout, EmptyDrawing } from '../../shared/DesignerLayout';
import { emptyBenchForm, exampleBenchForm, readBenchForm, useBenchDesigner } from './benchForm';
import { BenchInputs } from './BenchInputs';
import { BenchViewer } from './BenchViewer';

/** Inputs with a drawing that follows every change. */
export function BenchPage() {
  const { form, startNew } = useBenchDesigner();
  const { saved, unsaved } = useOpenDesign(useBenchDesigner);
  const result = useMemo(() => readBenchForm(form), [form]);
  return (
    <DesignerLayout
      title="Bench layout"
      actions={
        <DesignActions
          kind="bench"
          designer={useBenchDesigner}
          data={result.analysis && benchDesignToJson(result.analysis.design)}
          emptyForm={emptyBenchForm}
        />
      }
      inputs={<BenchInputs />}
    >
      {result.analysis ? (
        <BenchViewer
          analysis={result.analysis}
          designName={saved && (unsaved ? `${saved.name} (changed since saving)` : saved.name)}
        />
      ) : (
        <EmptyDrawing
          message={result.problem}
          wrong={result.wrong}
          onExample={
            // Never replaces typed values.
            [form.holes, form.within, ...Object.values(form.parameters)].every((t) => t === '')
              ? () => startNew(exampleBenchForm())
              : null
          }
        />
      )}
    </DesignerLayout>
  );
}
