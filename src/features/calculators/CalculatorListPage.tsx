import {
  Activity,
  ArrowDownToLine,
  Box,
  Calculator as CalculatorIcon,
  ChevronRight,
  Ruler,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';

import { PageHeader } from '../../shared/layout';
import { calculators } from './calculators';

const icons: Record<string, LucideIcon> = {
  'rock-volume': Box,
  'linear-charge-density': Ruler,
  'charge-per-hole': ArrowDownToLine,
  vibration: Activity,
};

export function CalculatorListPage() {
  return (
    <div className="page narrow">
      <PageHeader title="Calculators" />
      <ul className="link-list">
        {calculators.map(({ id, title, summary }) => {
          const Icon = icons[id] ?? CalculatorIcon;
          return (
            <li key={id}>
              <Link to={`/calculators/${id}`}>
                <Icon size={24} aria-hidden="true" />
                <span>
                  <strong>{title}</strong>
                  <small>{summary}</small>
                </span>
                <ChevronRight size={20} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
