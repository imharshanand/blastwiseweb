import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { PageHeader } from '../../shared/layout';

const tools = [
  {
    to: '/layout/bench',
    title: 'Bench layout',
    text: 'Set rows, holes and delays. See the firing order, which holes overlap, the charge per delay and the predicted vibration.',
  },
  {
    to: '/layout/tunnel',
    title: 'Tunnel round',
    text: 'Lay out a V-cut round in a D-shaped tunnel. Check hole distances, burden, spacing, powder factor and delays.',
  },
  {
    to: '/calculators',
    title: 'Calculators',
    text: 'Charge per hole, specific charge, rock volume, linear charge density and ground vibration.',
  },
  {
    to: '/reference',
    title: 'Reference tables',
    text: 'Vibration limits, explosive properties and detonator delays, with their sources and known doubts.',
  },
];

export function HomePage({ hero }: { hero: ReactNode }) {
  return (
    <div className="page home">
      <section className="hero">
        <div>
          <PageHeader title="See the whole blast before you charge a hole" />
          <p className="lead">
            Rock-blasting calculators and layouts that show their formulas, flag what overlaps and
            say what they could not check.
          </p>
          <p className="hero-actions">
            <Link className="button" to="/layout/bench">
              Design a bench <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="button quiet" to="/calculators">
              Open calculators
            </Link>
          </p>
        </div>
        {hero}
      </section>
      <ul className="tools">
        {tools.map(({ to, title, text }) => (
          <li key={to}>
            <h2>
              <Link to={to}>{title}</Link>
            </h2>
            <p>{text}</p>
          </li>
        ))}
      </ul>
      <p className="muted">
        Free to use, no account needed. Results are estimates for trained, authorised people. A
        qualified blasting engineer must check every design.
      </p>
    </div>
  );
}
