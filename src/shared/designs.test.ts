import { beforeEach, expect, test } from 'vitest';

import {
  createDesigns,
  savedDesignFromJson,
  savedDesignToJson,
  type DesignStore,
  type SavedDesign,
} from './designs';

class MemoryStore implements DesignStore {
  readonly saved = new Map<string, SavedDesign>();
  readAll = async () => ({ designs: [...this.saved.values()], unreadable: 0 });
  write = async (design: SavedDesign) => void this.saved.set(design.id, design);
  delete = async (id: string) => void this.saved.delete(id);
}

let designs: ReturnType<typeof createDesigns>;
beforeEach(() => {
  designs = createDesigns(new MemoryStore());
});

const bench = {
  kind: 'bench',
  name: 'North wall',
  data: { version: 1 },
  isExample: false,
} as const;

test('saves, overwrites, renames and deletes', async () => {
  const id = await designs.getState().save(bench);
  await designs.getState().save({ ...bench, name: 'Second' }, id);
  expect(designs.getState().designs.map((d) => d.name)).toEqual(['Second']);
  await designs.getState().rename(designs.getState().designs[0]!, 'Third');
  expect(designs.getState().designs.map((d) => d.name)).toEqual(['Third']);
  await designs.getState().delete(designs.getState().designs[0]!);
  expect(designs.getState().designs).toEqual([]);
});

test('reads back what it writes', () => {
  const design: SavedDesign = { ...bench, id: 'a', savedAt: new Date('2026-12-28T10:00:00Z') };
  const json: unknown = JSON.parse(JSON.stringify(savedDesignToJson(design)));
  expect(savedDesignFromJson('a', json)).toEqual(design);
});

test.each([
  ['nothing', undefined],
  ['a list', []],
  ['a newer version', { version: 2 }],
  ['an unknown kind', { ...bench, version: 1, kind: 'shaft', savedAt: '2026-12-28' }],
  ['a bad date', { ...bench, version: 1, savedAt: 'yesterday' }],
])('rejects %s', (_, json) => {
  expect(savedDesignFromJson('a', json)).toBeNull();
});
