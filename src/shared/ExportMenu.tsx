import { Download, FileText, Film, Image, LoaderCircle, Printer } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { tell } from './dialogs';
import { toGif, toPng, type DrawingExport } from './drawingExport';
import { download, printPdf, stampedName } from './files';
import { toPdf, type Report } from './report';

/** Saves a drawing as a picture or animation, or a report as a PDF. */
export function ExportMenu({
  drawing,
  report,
  designName,
  animated = true,
}: {
  /** Called when saving starts, so the picture matches what is on screen. */
  drawing: () => DrawingExport;
  report: () => Report;
  designName: string | null;
  /** Whether to offer the animation too. */
  animated?: boolean;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const run = async (work: () => Promise<void>) => {
    menu.current?.hidePopover();
    setProgress(0);
    try {
      await work();
    } catch (error) {
      console.error(error);
      tell('That did not work. Please try again.');
    } finally {
      setProgress(null);
    }
  };
  const makePdf = async () => {
    const content = report();
    const madeAt = new Date();
    return {
      blob: await toPdf(content, { designName, madeAt }),
      name: stampedName(content.name, 'pdf', madeAt),
    };
  };

  const items = [
    {
      icon: FileText,
      label: 'Download report (PDF)',
      work: async () => {
        const { blob, name } = await makePdf();
        download(blob, name);
      },
    },
    { icon: Printer, label: 'Print report', work: async () => printPdf((await makePdf()).blob) },
    {
      icon: Image,
      label: 'Download picture (PNG)',
      work: async () => {
        const picture = drawing();
        download(await toPng(picture), stampedName(picture.name, 'png'));
      },
    },
    ...(animated
      ? [
          {
            icon: Film,
            label: 'Download animation (GIF)',
            work: async () => {
              const picture = drawing();
              download(await toGif(picture, setProgress), stampedName(picture.name, 'gif'));
            },
          },
        ]
      : []),
  ];
  const busy = progress !== null;
  return (
    <div className="export">
      <button type="button" className="button" popoverTarget={id} disabled={busy}>
        {busy ? <LoaderCircle size={18} className="spin" /> : <Download size={18} />}
        {busy ? `Working${progress > 0 ? ` ${Math.round(progress * 100)}%` : ''}` : 'Export'}
      </button>
      <div ref={menu} id={id} popover="auto" className="menu">
        {items.map(({ icon: Icon, label, work }) => (
          <button type="button" key={label} onClick={() => void run(work)}>
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
