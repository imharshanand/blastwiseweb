import { timestamp } from './format';

export function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Some browsers start reading only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const stampedName = (name: string, extension: string, at = new Date()) =>
  `${name}-${timestamp(at).replace(' ', 'T').replaceAll(':', '-')}.${extension}`;

/** Opens the browser's print dialog for a PDF without leaving the page. */
export function printPdf(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const frame = document.createElement('iframe');
  frame.className = 'print-frame';
  frame.title = 'Report to print';
  frame.addEventListener('load', () => {
    try {
      frame.contentWindow!.focus();
      frame.contentWindow!.print();
    } catch {
      // This browser keeps its PDF viewer out of reach; show the report instead.
      window.open(url, '_blank');
    }
  });
  frame.src = url;
  document.body.append(frame);
  // Kept while the dialog may be open; removed long after.
  setTimeout(() => {
    frame.remove();
    URL.revokeObjectURL(url);
  }, 600_000);
}
