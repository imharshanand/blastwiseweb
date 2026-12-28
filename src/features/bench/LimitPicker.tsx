import { Dialog } from '../../shared/dialogs';
import {
  mineOwnedLimits,
  notMineOwnedLimits,
  vibrationColumns,
  vibrationSource,
} from '../../shared/vibrationLimits';

const groups = [
  { owner: 'Not owned by the mine', rows: notMineOwnedLimits },
  { owner: 'Owned by the mine, limited life', rows: mineOwnedLimits },
];

/** Lets the user pick a limit from the DGMS table. */
export function LimitPicker({
  onPick,
  onClose,
}: {
  onPick: (value: string, source: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title="Vibration limit (mm/s)" onClose={onClose}>
      <p>
        Pick the structure and the dominant frequency measured there. If the frequency is not known,
        the first limit is the strictest.
      </p>
      {groups.map(({ owner, rows }) => (
        <section key={owner}>
          <h3>{owner}</h3>
          {rows.map(([structure, ...limits]) => (
            <div key={structure} role="group" aria-label={structure} className="limit-row">
              <p>{structure}</p>
              <div className="chips">
                {limits.map((limit, i) => {
                  const frequency = vibrationColumns[i + 1];
                  return (
                    <button
                      type="button"
                      className="chip"
                      key={frequency}
                      onClick={() =>
                        onPick(
                          limit,
                          `${structure}, ${owner.toLowerCase()}, ${frequency}. ${vibrationSource}`,
                        )
                      }
                    >
                      {frequency}: <strong>{limit}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      ))}
      <p className="source">Source: {vibrationSource}</p>
      <div className="dialog-actions">
        <button type="button" className="button quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
