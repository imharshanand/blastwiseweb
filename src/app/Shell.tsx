import { BookOpen, Calculator, Grid3x3, Info } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { BrandMark } from '../shared/BrandMark';
import { DialogHost } from '../shared/dialogs';
import { pages, pageTitle } from './pages';

const tabs = [
  { to: '/calculators', icon: Calculator, label: 'Calculators', section: '/calculators' },
  { to: '/layout/bench', icon: Grid3x3, label: 'Layouts', section: '/layout' },
  { to: '/reference', icon: BookOpen, label: 'Reference', section: '/reference' },
  { to: '/about', icon: Info, label: 'About', section: '/about' },
];

export function Shell() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/';
    const page = pages.find((info) => info.path === path);
    document.title = page ? pageTitle(page) : 'Page not found | BlastWise';
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className="site-header">
        <Link to="/" className="site-brand">
          <BrandMark /> BlastWise
        </Link>
        <nav aria-label="Main" className="site-nav">
          {tabs.map(({ to, icon: Icon, label, section }) => (
            <NavLink
              key={to}
              to={to}
              className={pathname.startsWith(section) ? 'active' : undefined}
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <UpdateNotice />
      <DialogHost />
      <ScrollRestoration />
    </>
  );
}

/**
 * Offers a new version instead of loading it unasked, which would throw away
 * typed values.
 */
function UpdateNotice() {
  const {
    needRefresh: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW();
  if (!ready) return null;
  return (
    <div className="update" role="status">
      <p>A new version of BlastWise is ready. Save your work before reloading.</p>
      <button type="button" className="button" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button type="button" className="button quiet" onClick={() => setReady(false)}>
        Later
      </button>
    </div>
  );
}
