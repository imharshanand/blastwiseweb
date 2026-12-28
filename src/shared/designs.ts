import { create } from 'zustand';

import { isObject, type JsonObject } from '../core';

export type DesignKind = 'bench' | 'tunnel';
export const designKindNames: Record<DesignKind, string> = { bench: 'Bench', tunnel: 'Tunnel' };

/**
 * A saved layout. Its JSON is the same as the mobile app's files, so designs can
 * move between the two.
 */
export interface SavedDesign {
  readonly id: string;
  readonly kind: DesignKind;
  readonly name: string;
  readonly savedAt: Date;
  /** JSON of a bench or tunnel design, validated again when it is opened. */
  readonly data: JsonObject;
  /** Whether the values are still the invented example. */
  readonly isExample: boolean;
}

export const maxNameLength = 60;

export const savedDesignToJson = (design: SavedDesign): JsonObject => ({
  version: 1,
  kind: design.kind,
  name: design.name,
  savedAt: design.savedAt.toISOString(),
  isExample: design.isExample,
  data: design.data,
});

/** Null if `json` is not a saved design. */
export function savedDesignFromJson(id: string, json: unknown): SavedDesign | null {
  if (!isObject(json)) return null;
  const { version, kind, name, savedAt, isExample, data } = json;
  if (version !== 1 || (kind !== 'bench' && kind !== 'tunnel')) return null;
  if (typeof name !== 'string' || typeof savedAt !== 'string') return null;
  if (typeof isExample !== 'boolean' || !isObject(data)) return null;
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return null;
  return { id, kind, name, savedAt: date, data, isExample };
}

/** `unreadable` counts entries that are damaged or from a newer version. */
export interface DesignList {
  readonly designs: readonly SavedDesign[];
  readonly unreadable: number;
}

/**
 * Where designs are kept. Asynchronous so that an online account can replace the
 * browser without changing any screen.
 */
export interface DesignStore {
  readAll(): Promise<DesignList>;
  write(design: SavedDesign): Promise<void>;
  delete(id: string): Promise<void>;
}

const keyPrefix = 'blastwise.design.';

/** One entry per design, so that a damaged entry costs one design at most. */
export class BrowserDesignStore implements DesignStore {
  async readAll(): Promise<DesignList> {
    const designs: SavedDesign[] = [];
    let unreadable = 0;
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(keyPrefix)) continue;
      const design = savedDesignFromJson(
        key.slice(keyPrefix.length),
        parseJson(localStorage.getItem(key)!),
      );
      if (design) designs.push(design);
      else unreadable++;
    }
    return { designs, unreadable };
  }

  async write(design: SavedDesign) {
    localStorage.setItem(keyPrefix + design.id, JSON.stringify(savedDesignToJson(design)));
  }

  async delete(id: string) {
    localStorage.removeItem(keyPrefix + id);
  }
}

/** Undefined if the text is not JSON. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

interface DesignsState extends DesignList {
  readonly status: 'loading' | 'ready' | 'failed';
  readonly reload: () => Promise<void>;
  readonly save: (design: Omit<SavedDesign, 'id' | 'savedAt'>, id?: string) => Promise<string>;
  readonly rename: (design: SavedDesign, name: string) => Promise<void>;
  readonly delete: (design: SavedDesign) => Promise<void>;
}

export const createDesigns = (store: DesignStore) =>
  create<DesignsState>()((set, get) => ({
    designs: [],
    unreadable: 0,
    status: 'loading',
    async reload() {
      try {
        const { designs, unreadable } = await store.readAll();
        set({
          designs: designs.toSorted((a, b) => b.savedAt.getTime() - a.savedAt.getTime()),
          unreadable,
          status: 'ready',
        });
      } catch {
        set({ status: 'failed' });
      }
    },
    /** Saves over the design with the same id, if there is one. */
    async save(design, id = crypto.randomUUID()) {
      await store.write({ ...design, id, savedAt: new Date() });
      await get().reload();
      return id;
    },
    async rename(design, name) {
      await store.write({ ...design, name });
      await get().reload();
    },
    async delete(design) {
      await store.delete(design.id);
      await get().reload();
    },
  }));

export const useDesigns = createDesigns(new BrowserDesignStore());

/** Loads the list and follows changes made in other tabs. */
export function startDesigns() {
  const { reload } = useDesigns.getState();
  void reload();
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key.startsWith(keyPrefix)) void reload();
  });
}
