import { useState, type ReactNode } from 'react';

import { BrandMark } from '../shared/BrandMark';
import { DisclaimerList } from '../shared/DisclaimerList';
import { PageHeader, Section } from '../shared/layout';

const disclaimerVersion = '1';
const key = 'blastwise.disclaimer';

function readAccepted(): boolean {
  try {
    return localStorage.getItem(key) === disclaimerVersion;
  } catch {
    return false;
  }
}

/** Shows the warnings in place of a tool until the visitor has accepted them. */
export function DisclaimerGate({ children }: { children: ReactNode }) {
  const [accepted, setAccepted] = useState(readAccepted);
  if (accepted) return children;
  return (
    <div className="page narrow">
      <BrandMark size={56} />
      <PageHeader title="Before you start" />
      <Section>
        <DisclaimerList />
      </Section>
      <button
        type="button"
        className="button"
        onClick={() => {
          try {
            localStorage.setItem(key, disclaimerVersion);
          } catch {
            // Storage is blocked, so the question comes back on the next visit.
          }
          setAccepted(true);
        }}
      >
        I understand and agree
      </button>
    </div>
  );
}
