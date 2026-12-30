import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { api } from '../lib/api';
import { useIncidents } from '../lib/incidents';
import { useTheme } from '../lib/theme';
import { useSetUser, useUser } from '../lib/user';
import { Logo } from './Logo';

const icons = {
  monitors: <path d="M3 15V9M9 15V3M15 15V7" />,
  incidents: <path d="M9 2.5l7 12.5H2zM9 7.5v3.5M9 13v.1" />,
  alerts: <path d="M4 12V8a5 5 0 0 1 10 0v4l1 1.5H3zM7.5 16h3" />,
  status: <path d="M2.5 9a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0h13M9 2.5c4 4 4 9 0 13M9 2.5c-4 4-4 9 0 13" />,
};

function MenuLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs aria-[current=page]:bg-selected aria-[current=page]:font-medium lg:min-h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-[15px] lg:aria-[current=page]:bg-card"
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icon}
      </svg>
      {children}
    </NavLink>
  );
}

/** The frame around every private page. The menu is on the left, or at the bottom on small screens. */
export function Layout() {
  const { data: user } = useUser();
  const { data: openIncidents = [] } = useIncidents('status=open');
  const theme = useTheme();
  const setUser = useSetUser();
  const logout = useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => setUser(null),
  });

  return (
    <div className="mx-auto flex max-w-380 flex-col gap-5 p-4 pb-24 lg:flex-row lg:p-5">
      <a href="#main" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <div className="flex items-center lg:w-50 lg:flex-none lg:flex-col lg:items-stretch lg:px-3 lg:pt-4">
        <Link to="/monitors" className="lg:px-3 lg:pb-6">
          <Logo />
        </Link>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 flex gap-1 border-t border-line bg-card p-1.5 lg:static lg:flex-col lg:border-0 lg:bg-transparent lg:p-0"
        >
          <MenuLink to="/monitors" icon={icons.monitors}>
            Monitors
          </MenuLink>
          <MenuLink to="/incidents" icon={icons.incidents}>
            <span className="flex items-center gap-1.5 lg:flex-1 lg:justify-between">
              Incidents
              {openIncidents.length > 0 && (
                <span className="rounded-full bg-down-mark px-2 text-xs/5 font-medium text-white">
                  {openIncidents.length}
                  <span className="sr-only"> open</span>
                </span>
              )}
            </span>
          </MenuLink>
          <MenuLink to="/alerts" icon={icons.alerts}>
            Alerts
          </MenuLink>
          <MenuLink to="/status-page" icon={icons.status}>
            Status page
          </MenuLink>
        </nav>
        <div className="ml-auto flex items-center gap-4 text-quiet lg:mt-8 lg:ml-0 lg:flex-col lg:items-start lg:gap-1 lg:px-3">
          <span className="hidden max-w-full truncate lg:block">{user?.name}</span>
          <button type="button" className="min-h-11 hover:text-ink" onClick={theme.toggle}>
            {theme.label}
          </button>
          <button type="button" className="min-h-11 hover:text-ink" onClick={() => logout.mutate()} disabled={logout.isPending}>
            Log out
          </button>
        </div>
      </div>
      <main id="main" className="flex min-w-0 flex-1 flex-col gap-5">
        <Outlet />
        {user?.isDemo && (
          <p className="text-sm text-quiet">Demo account. The first 7 days of its history are sample data.</p>
        )}
      </main>
    </div>
  );
}
