import { FileUp, Grid3x3, TrainTrack, type LucideIcon } from 'lucide-react';
import { useRef } from 'react';

import {
  designKindNames,
  maxNameLength,
  parseJson,
  savedDesignFromJson,
  savedDesignToJson,
  useDesigns,
  type DesignKind,
  type SavedDesign,
} from '../../shared/designs';
import { askConfirm, askName, tell } from '../../shared/dialogs';
import { download } from '../../shared/files';
import { counted } from '../../shared/format';
import { Notice, PageHeader, Section } from '../../shared/layout';

const icons: Record<DesignKind, LucideIcon> = { bench: Grid3x3, tunnel: TrainTrack };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Lists saved bench and tunnel designs. */
export function DesignsPage({
  problemWith,
  onOpen,
}: {
  /** Why a design cannot be used, or null if it can. */
  problemWith: (design: SavedDesign) => string | null;
  onOpen: (design: SavedDesign) => Promise<void>;
}) {
  const { designs, unreadable, status, save, rename, delete: remove } = useDesigns();
  const picker = useRef<HTMLInputElement>(null);

  const run = (work: () => Promise<unknown>) => {
    work().catch((error: unknown) => {
      console.error(error);
      tell('That did not work. Your browser is out of space or blocks storage for this site.');
    });
  };

  const actions: [string, (design: SavedDesign) => Promise<unknown>][] = [
    [
      'Rename',
      async (design) => {
        const name = await askName('Rename design', 'Rename', design.name);
        if (name !== null) await rename(design, name);
      },
    ],
    [
      'Copy',
      async ({ kind, name, data, isExample }) => {
        const copy = await askName('Copy design', 'Copy', `${name} copy`.slice(0, maxNameLength));
        if (copy !== null) await save({ kind, name: copy, data, isExample });
      },
    ],
    [
      'Download',
      async (design) => {
        const text = JSON.stringify(savedDesignToJson(design), null, 2);
        const name = design.name.replace(/[\\/:*?"<>|]+/g, '-');
        download(new Blob([text], { type: 'application/json' }), `${name}.blastwise.json`);
      },
    ],
    [
      'Delete',
      async (design) => {
        const sure = await askConfirm(
          `Delete “${design.name}”?`,
          'This cannot be undone.',
          'Delete',
        );
        if (sure) await remove(design);
      },
    ],
  ];

  const importFiles = async (files: readonly File[]) => {
    const problems: string[] = [];
    for (const file of files) {
      const design = savedDesignFromJson('', parseJson(await file.text()));
      const problem = design ? problemWith(design) : 'Not a BlastWise design.';
      if (!design || problem) {
        problems.push(`${file.name}: ${problem}`);
        continue;
      }
      const { kind, data, isExample } = design;
      const name = design.name.trim().slice(0, maxNameLength) || 'Imported design';
      await save({ kind, name, data, isExample });
    }
    tell(
      problems.length > 0
        ? `Not imported. ${problems.join(' ')}`
        : `Imported ${counted(files.length, 'design')}.`,
    );
  };

  return (
    <div className="page narrow">
      <PageHeader title="Saved designs">
        <button type="button" className="button quiet" onClick={() => picker.current?.click()}>
          <FileUp size={18} aria-hidden="true" /> Import file
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          multiple
          hidden
          aria-label="Design files to import"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            // Lets the same file be picked again.
            event.target.value = '';
            if (files.length > 0) run(() => importFiles(files));
          }}
        />
      </PageHeader>

      {status === 'failed' && (
        <Notice tone="bad">
          Saved designs could not be read. Your browser may block storage for this site.
        </Notice>
      )}
      {status === 'ready' && designs.length === 0 && (
        <p className="empty">
          Nothing saved yet. Complete a bench or tunnel layout and press Save.
        </p>
      )}
      {designs.length > 0 && (
        <Section>
          <ul className="designs">
            {designs.map((design) => {
              const Icon = icons[design.kind];
              return (
                <li key={design.id}>
                  <button type="button" className="open" onClick={() => run(() => onOpen(design))}>
                    <Icon size={22} aria-hidden="true" />
                    <span>
                      <strong>{design.name}</strong>
                      <small>
                        {designKindNames[design.kind]}
                        {design.isExample && ' example'} · {dateFormat.format(design.savedAt)}
                      </small>
                    </span>
                  </button>
                  <div className="design-buttons" role="group" aria-label={design.name}>
                    {actions.map(([label, action]) => (
                      <button
                        type="button"
                        className="text-button"
                        key={label}
                        onClick={() => run(() => action(design))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
      {unreadable > 0 && (
        <Notice tone="warning">
          {unreadable} saved {unreadable === 1 ? 'design' : 'designs'} could not be read. Nothing
          was deleted.
        </Notice>
      )}
      <p className="muted">
        Designs are kept in this browser on this device only. Clearing its data deletes them, and
        some browsers do so by themselves after weeks without a visit. Download the ones you need to
        keep.
      </p>
    </div>
  );
}
