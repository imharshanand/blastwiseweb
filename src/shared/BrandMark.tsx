/** Nine blast holes shaded in firing order: a bench layout, small. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="brand-mark">
      <rect width="64" height="64" rx="18" />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((column) => (
          <circle
            key={`${row}${column}`}
            cx={16 * (column + 1)}
            cy={16 * (row + 1)}
            r="5.1"
            opacity={1 - (row + column) / 5.5}
          />
        )),
      )}
    </svg>
  );
}
