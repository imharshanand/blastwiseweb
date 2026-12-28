import { useSyncExternalStore } from 'react';

/** Colours used on canvases, which cannot read CSS variables. See tokens.css. */
export interface Palette {
  /** Behind drawings. */
  panel: string;
  surface: string;
  ink: string;
  muted: string;
  outline: string;
  faint: string;
  primary: string;
  /** Start of the firing-order shades, which end at `primary`. */
  primarySoft: string;
  accent: string;
  error: string;
  onError: string;
}

export const lightPalette: Palette = {
  panel: '#f1f5f4',
  surface: '#ffffff',
  ink: '#14211f',
  muted: '#4b5b59',
  outline: '#6d7d7b',
  faint: '#c3cecc',
  primary: '#1f5c66',
  primarySoft: '#c4e8ee',
  accent: '#8a4b00',
  error: '#b3261e',
  onError: '#ffffff',
};

const darkPalette: Palette = {
  panel: '#16201f',
  surface: '#0e1615',
  ink: '#e3ebe9',
  muted: '#a8b8b5',
  outline: '#82938f',
  faint: '#3b4a48',
  primary: '#8ed1dc',
  primarySoft: '#1d434a',
  accent: '#ffb870',
  error: '#ffb4ab',
  onError: '#690005',
};

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export function usePalette(): Palette {
  const dark = useSyncExternalStore(
    (changed) => {
      const query = darkQuery();
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => darkQuery().matches,
  );
  return dark ? darkPalette : lightPalette;
}

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Shade for a hole's place in the firing order, from first (0) to last (1). */
export function sequenceColor(palette: Palette, fraction: number): string {
  const from = channels(palette.primarySoft);
  const to = channels(palette.primary);
  const mixed = from.map((value, i) => Math.round(value + (to[i]! - value) * fraction));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** Black or white, whichever is easier to read on `background`. */
export function textOn(background: string): string {
  const [r, g, b] = channels(background).map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  // Both contrast equally at a luminance of about 0.18.
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#000000' : '#ffffff';
}
