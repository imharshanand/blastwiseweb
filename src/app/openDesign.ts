import { benchDesignFromJson, BlastInputError, tunnelDesignFromJson } from '../core';
import { benchFormFrom, readBenchForm, useBenchDesigner } from '../features/bench/benchForm';
import { readTunnelForm, tunnelFormFrom, useTunnelDesigner } from '../features/tunnel/tunnelForm';
import type { SavedDesign } from '../shared/designs';

/** Validates a saved design and returns how to show it on its page. */
function prepare({ id, kind, data, isExample }: SavedDesign): () => void {
  if (kind === 'bench') {
    const form = benchFormFrom(benchDesignFromJson(data));
    const result = readBenchForm(form);
    if (!result.analysis) throw new BlastInputError(result.problem);
    return () => useBenchDesigner.getState().open(form, id);
  }
  const form = tunnelFormFrom(tunnelDesignFromJson(data), isExample);
  const result = readTunnelForm(form);
  if (!result.analysis) throw new BlastInputError(result.problem);
  return () => useTunnelDesigner.getState().open(form, id);
}

/** Why a design cannot be opened, or null if it can. */
export function problemWith(design: SavedDesign): string | null {
  try {
    prepare(design);
    return null;
  } catch (error) {
    if (error instanceof BlastInputError) return error.message;
    throw error;
  }
}

/** Throws `BlastInputError` if the design cannot be shown. */
export const openDesign = (design: SavedDesign) => prepare(design)();
