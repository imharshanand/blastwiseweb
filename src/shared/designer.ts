import { useEffect } from 'react';
import { create, type StoreApi, type UseBoundStore } from 'zustand';

import { useDesigns } from './designs';

/**
 * What a layout screen is working on. Kept outside the screen, so typed values
 * survive a visit to another page.
 */
export interface DesignerState<Form> {
  readonly form: Form;
  /** The saved design being edited, if any. */
  readonly savedId: string | null;
  /** Whether the form has changed since it was saved, opened or cleared. */
  readonly edited: boolean;
  readonly change: (update: (form: Form) => Form) => void;
  readonly startNew: (form: Form) => void;
  readonly open: (form: Form, savedId: string) => void;
  readonly saved: (id: string) => void;
}

export type Designer<Form> = UseBoundStore<StoreApi<DesignerState<Form>>>;

export const createDesigner = <Form>(initial: Form): Designer<Form> =>
  create<DesignerState<Form>>()((set) => ({
    form: initial,
    savedId: null,
    edited: false,
    change: (update) => set((state) => ({ form: update(state.form), edited: true })),
    startNew: (form) => set({ form, savedId: null, edited: false }),
    open: (form, savedId) => set({ form, savedId, edited: false }),
    saved: (savedId) => set({ savedId, edited: false }),
  }));

/**
 * The open saved design and whether something would be lost by replacing the
 * form. A design deleted elsewhere leaves its values on screen, unsaved.
 */
export function useOpenDesign<Form>(designer: Designer<Form>) {
  const { savedId, edited } = designer();
  const saved = useDesigns((state) => state.designs.find((design) => design.id === savedId));
  return { saved: saved ?? null, unsaved: edited || (savedId !== null && !saved) };
}

/** Asks before a tab with unsaved work is closed or reloaded. */
export function useLeaveWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
}
