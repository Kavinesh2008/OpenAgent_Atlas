import { NavLink } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { APP_CONFIG } from '../../config/env';

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/directory', label: 'Directory' },
  { to: '/capabilities', label: 'Capabilities' },
  { to: '/inspector', label: 'Inspector' },
  { to: '/lab', label: 'Lab' },
  { to: '/docs', label: 'Agent & Docs' },
] as const;

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <NavLink to="/" className="flex items-center gap-2.5 text-slate-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
            <Compass className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight">
              {APP_CONFIG.name}
            </span>
            <span className="block text-[11px] text-slate-400">{APP_CONFIG.specProfile}</span>
          </div>
        </NavLink>

        <nav
          aria-label="Primary"
          className="flex max-w-[65vw] items-center gap-1 overflow-x-auto sm:max-w-none sm:gap-2"
        >
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
                  isActive
                    ? 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
