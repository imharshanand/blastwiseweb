import { Gavel, HardHat, IdCard, PowerOff } from 'lucide-react';

import { Notice } from './layout';

/**
 * Raise `disclaimerVersion` in app/DisclaimerGate.tsx whenever this changes in
 * meaning; everyone is then asked to accept again.
 */
export function DisclaimerList() {
  return (
    <>
      <Notice icon={IdCard}>
        This site is for people trained and authorised to work with explosives.
      </Notice>
      <Notice icon={HardHat}>
        Results are estimates. A qualified blasting engineer must check every design before it is
        used.
      </Notice>
      <Notice icon={Gavel}>
        Reference values can be out of date. The current law, regulator and manufacturer
        instructions always come first.
      </Notice>
      <Notice icon={PowerOff}>
        The site does not control, connect to or time any initiation equipment.
      </Notice>
    </>
  );
}
