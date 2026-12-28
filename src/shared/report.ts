import type { jsPDF } from 'jspdf';

import robotoBold from '../assets/fonts/Roboto-Bold.ttf?url';
import robotoRegular from '../assets/fonts/Roboto-Regular.ttf?url';
import type { Size } from './canvas';
import { drawingToPng, engineerWarning, type DrawingExport } from './drawingExport';
import { timestamp } from './format';

export interface ReportTable {
  readonly title: string;
  /** Null for a plain list of names and values. */
  readonly headers: readonly string[] | null;
  readonly rows: readonly (readonly string[])[];
}

/** A design as a PDF for printing, signing and filing. */
export interface Report {
  /** Start of the file name. */
  readonly name: string;
  readonly title: string;
  readonly drawings: readonly DrawingExport[];
  readonly tables: readonly ReportTable[];
  /** Problems, shown in red above everything else. */
  readonly warnings: readonly string[];
  readonly notes: readonly string[];
}

// A4 in points.
const page = { width: 595.28, height: 841.89, margin: 40 };
const contentWidth = page.width - page.margin * 2;
const bottom = page.height - page.margin - 24;
const heading = '#1f5c66';
const danger = '#b3261e';

async function fontData(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Font not loaded: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

/** Whether the report's own font can show `text`. */
const isLatin = (text: string) => /^[\u0020-\u024f]*$/.test(text);

/**
 * Other scripts, such as Devanagari, are drawn by the browser, which has the
 * fonts and knows how to join their letters.
 */
function textImage(text: string): { png: string; size: Size } {
  const scale = 4;
  const font = '700 13px system-ui, sans-serif';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const size = { width: Math.ceil(ctx.measureText(text).width), height: 20 };
  canvas.width = size.width * scale;
  canvas.height = size.height * scale;
  ctx.scale(scale, scale);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, size.height / 2);
  return { png: canvas.toDataURL('image/png'), size };
}

/** As large as fits, but never enlarged. */
function shrink(size: Size, width: number, height: number): Size {
  const scale = Math.min(1, width / size.width, height / size.height);
  return { width: size.width * scale, height: size.height * scale };
}

export async function toPdf(
  report: Report,
  { designName, madeAt }: { designName: string | null; madeAt: Date },
): Promise<Blob> {
  const [{ jsPDF }, { autoTable }, regular, bold] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    fontData(robotoRegular),
    fontData(robotoBold),
  ]);
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  pdf.addFileToVFS('Roboto-Regular.ttf', regular);
  pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  pdf.addFileToVFS('Roboto-Bold.ttf', bold);
  pdf.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
  pdf.setProperties({ title: report.title, creator: 'BlastWise' });

  let y = page.margin;
  const reserve = (height: number) => {
    if (y + height > bottom && y > page.margin) {
      pdf.addPage();
      y = page.margin;
    }
  };
  const text = (
    value: string,
    { size = 9, style = 'normal', color = '#000000', indent = 0 } = {},
  ) => {
    pdf.setFont('Roboto', style).setFontSize(size).setTextColor(color);
    const lines = pdf.splitTextToSize(value, contentWidth - indent) as string[];
    for (const content of lines) {
      reserve(size * 1.3);
      pdf.text(content, page.margin + indent, y, { baseline: 'top' });
      y += size * 1.3;
    }
  };
  const title = (value: string) => {
    y += 14;
    text(value, { size: 12, style: 'bold', color: heading });
    y += 3;
  };

  text(report.title, { size: 18, style: 'bold' });
  if (designName !== null) {
    if (isLatin(designName)) {
      text(designName, { size: 13, style: 'bold' });
    } else {
      const { png, size } = textImage(designName);
      const fit = shrink(size, contentWidth, 60);
      pdf.addImage(png, 'PNG', page.margin, y, fit.width, fit.height);
      y += fit.height;
    }
  }
  text(`Made on ${timestamp(madeAt).slice(0, 16)}`);
  const half = (contentWidth - 24) / 2;
  blankLine(pdf, 'Mine or site', page.margin, y + 24, half);
  blankLine(pdf, 'Blast number', page.margin + half + 24, y + 24, half);
  y += 36;

  for (const warning of report.warnings) {
    text(warning, { size: 11, style: 'bold', color: danger });
  }
  for (const drawing of report.drawings) {
    const size = shrink(drawing.size, contentWidth, 400);
    y += 10;
    reserve(size.height);
    pdf.addImage(
      await drawingToPng(drawing),
      'PNG',
      (page.width - size.width) / 2,
      y,
      size.width,
      size.height,
    );
    y += size.height;
  }

  for (const table of report.tables) {
    // Short tables stay on one page; long ones keep their title and first rows.
    reserve(34 + Math.min(table.rows.length + 1, table.rows.length <= 20 ? 21 : 4) * 17);
    title(table.title);
    const plain = table.headers === null;
    autoTable(pdf, {
      startY: y,
      margin: { left: page.margin, right: page.margin, bottom: page.height - bottom },
      ...(table.headers ? { head: [[...table.headers]] } : {}),
      body: table.rows.map((row) => [...row]),
      theme: 'grid',
      tableWidth: plain || table.headers.length > 6 ? 'auto' : 'wrap',
      styles: {
        font: 'Roboto',
        fontSize: 9,
        cellPadding: { horizontal: 4, vertical: 2.5 },
        textColor: '#000000',
        lineColor: '#bdbdbd',
        lineWidth: 0.5,
      },
      headStyles: { fillColor: '#eeeeee', fontStyle: 'bold' },
      columnStyles: plain ? { 0: { cellWidth: contentWidth * 0.4 } } : {},
      didParseCell: ({ cell, column }) => {
        cell.styles.halign = !plain && column.index > 0 ? 'right' : 'left';
      },
      didDrawPage: ({ cursor }) => {
        if (cursor) y = cursor.y;
      },
    });
  }

  reserve(60);
  title('Notes');
  for (const note of report.notes) {
    reserve(24);
    pdf.setFillColor('#000000').circle(page.margin + 4, y + 5, 1.3, 'F');
    text(note, { indent: 14 });
    y += 2;
  }

  reserve(150);
  title('Approval');
  ['Prepared by', 'Checked by blasting engineer'].forEach((role, i) => {
    const x = page.margin + i * (half + 24);
    pdf.setFont('Roboto', 'bold').setFontSize(9).setTextColor('#000000');
    pdf.text(role, x, y + 8);
    ['Name', 'Signature', 'Date'].forEach((name, row) => {
      blankLine(pdf, name, x, y + 34 + row * 27, half);
    });
  });

  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i).setFont('Roboto', 'normal').setFontSize(7.5).setTextColor('#616161');
    pdf.text(engineerWarning, page.margin, page.height - page.margin);
    pdf.setFontSize(9).setTextColor('#000000');
    pdf.text(`Page ${i} of ${pages}`, page.width - page.margin, page.height - page.margin, {
      align: 'right',
    });
  }
  return pdf.output('blob');
}

/** A name with a line to write on. */
function blankLine(pdf: jsPDF, name: string, x: number, y: number, width: number) {
  pdf.setFont('Roboto', 'normal').setFontSize(9).setTextColor('#000000');
  pdf.text(name, x, y);
  pdf
    .setDrawColor('#000000')
    .setLineWidth(0.5)
    .line(x + 62, y, x + width, y);
}
