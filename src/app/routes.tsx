import {
  createBrowserRouter,
  isRouteErrorResponse,
  Link,
  Navigate,
  Outlet,
  useParams,
  useRouteError,
} from 'react-router';

import { calculators } from '../features/calculators/calculators';
import { CalculatorListPage } from '../features/calculators/CalculatorListPage';
import { CalculatorPage } from '../features/calculators/CalculatorPage';
import { HomePage } from '../features/home/HomePage';
import { referenceTopics } from '../features/reference/referenceData';
import { ReferenceListPage } from '../features/reference/ReferenceListPage';
import { ReferenceTopicPage } from '../features/reference/ReferenceTopicPage';
import { TunnelHero } from '../features/tunnel/TunnelHero';
import { PageHeader } from '../shared/layout';
import { DisclaimerGate } from './DisclaimerGate';
import { Shell } from './Shell';

function CalculatorRoute() {
  const { id } = useParams();
  const calculator = calculators.find((item) => item.id === id);
  // The key clears the inputs when moving between calculators.
  return calculator ? <CalculatorPage key={id} calculator={calculator} /> : <NotFound />;
}

function ReferenceRoute() {
  const { id } = useParams();
  const topic = referenceTopics.find((item) => item.id === id);
  return topic ? <ReferenceTopicPage topic={topic} /> : <NotFound />;
}

function NotFound() {
  return (
    <div className="page narrow">
      <PageHeader title="Page not found" />
      <p>
        There is nothing at this address. <Link to="/">Go to the start page</Link>.
      </p>
    </div>
  );
}

/** Shown when a page fails, for example because its code could not be loaded. */
function ErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return (
    <div className="page narrow">
      <PageHeader title="Something went wrong" />
      <p>This page could not be shown. Saved designs are not affected.</p>
      <button type="button" className="button" onClick={() => window.location.reload()}>
        Reload
      </button>
    </div>
  );
}

const Gated = () => (
  <DisclaimerGate>
    <Outlet />
  </DisclaimerGate>
);

export const router = createBrowserRouter(
  [
    {
      element: <Shell />,
      hydrateFallbackElement: <p className="loading">Loading…</p>,
      children: [
        {
          errorElement: <ErrorPage />,
          children: [
            { index: true, element: <HomePage hero={<TunnelHero />} /> },
            {
              path: 'about',
              lazy: async () => {
                const { AboutPage } = await import('../features/about/AboutPage');
                return { Component: AboutPage };
              },
            },
            {
              element: <Gated />,
              children: [
                { path: 'calculators', element: <CalculatorListPage /> },
                { path: 'calculators/:id', element: <CalculatorRoute /> },
                { path: 'layout', element: <Navigate to="/layout/bench" replace /> },
                {
                  path: 'layout/bench',
                  lazy: async () => {
                    const { BenchPage } = await import('../features/bench/BenchPage');
                    return { Component: BenchPage };
                  },
                },
                {
                  path: 'layout/tunnel',
                  lazy: async () => {
                    const { TunnelPage } = await import('../features/tunnel/TunnelPage');
                    return { Component: TunnelPage };
                  },
                },
                {
                  path: 'designs',
                  lazy: async () => {
                    const { DesignsRoute } = await import('./DesignsRoute');
                    return { Component: DesignsRoute };
                  },
                },
                { path: 'reference', element: <ReferenceListPage /> },
                { path: 'reference/:id', element: <ReferenceRoute /> },
              ],
            },
            { path: '*', element: <NotFound /> },
          ],
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);
