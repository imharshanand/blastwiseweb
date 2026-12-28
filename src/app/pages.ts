import { calculators } from '../features/calculators/calculators';
import { referenceTopics } from '../features/reference/referenceData';

export interface PageInfo {
  readonly path: string;
  readonly title: string;
  readonly description: string;
}

/**
 * Every address of the site. The build writes an HTML file for each one, so that
 * links work on a plain file host and search engines see the right title.
 */
export const pages: readonly PageInfo[] = [
  {
    path: '/',
    title: 'BlastWise: rock blast planning',
    description:
      'Rock-blasting calculators, bench and tunnel delay layouts, and reference tables in your browser.',
  },
  {
    path: '/calculators',
    title: 'Blasting calculators',
    description: 'Charge per hole, specific charge, rock volume and ground vibration calculators.',
  },
  ...calculators.map(({ id, title, summary }) => ({
    path: `/calculators/${id}`,
    title,
    description: `${summary}, with the formula and what it assumes.`,
  })),
  {
    path: '/layout/bench',
    title: 'Bench delay layout',
    description:
      'Draw a bench blast, play its firing order and check overlapping holes, charge per delay and vibration.',
  },
  {
    path: '/layout/tunnel',
    title: 'Tunnel round designer',
    description:
      'Lay out a V-cut round in a D-shaped tunnel and check hole distances, powder factor and delays.',
  },
  {
    path: '/designs',
    title: 'Saved designs',
    description: 'Bench and tunnel designs saved in this browser.',
  },
  {
    path: '/reference',
    title: 'Blasting reference tables',
    description: 'Vibration limits, explosive properties and detonator delays with their sources.',
  },
  ...referenceTopics.map(({ id, title }) => ({
    path: `/reference/${id}`,
    title,
    description: `${title}: blasting reference table with its source and known doubts.`,
  })),
  {
    path: '/about',
    title: 'About BlastWise',
    description: 'What BlastWise does, who makes it, and its limits.',
  },
];

export const pageTitle = ({ path, title }: PageInfo) =>
  path === '/' ? title : `${title} | BlastWise`;
