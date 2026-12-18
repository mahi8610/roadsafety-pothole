import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Map,
  Search,
  Settings,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

const navItems: NavItem[] = [
  { to: '/', label: 'Overview', icon: <LayoutDashboard className="h-5 w-5" /> },
  { to: '/map', label: 'Live Map', icon: <Map className="h-5 w-5" /> },
  { to: '/hazards', label: 'Hazards', icon: <AlertTriangle className="h-5 w-5" /> },
  { to: '/analytics', label: 'Analytics', icon: <BarChart3 className="h-5 w-5" /> },
  { to: '/maintenance', label: 'Maintenance', icon: <Wrench className="h-5 w-5" /> },
  { to: '/reports', label: 'Reports', icon: <FileSpreadsheet className="h-5 w-5" /> },
  { to: '/settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, role, signOut } = useAuth();
  const [search, setSearch] = useState('');

  return (
    <div className="flex min-h-screen bg-brand-bg text-brand-text">
      {/* Slim dark obsidian icon rail matching reference UI */}
      <aside className="flex w-20 shrink-0 flex-col items-center border-r border-white/10 bg-brand-sidebar py-5">
        <img
          src="/logo.png"
          alt="RoadSafe"
          title="RoadSafe Authority Portal"
          className="mb-6 h-11 w-11 rounded-2xl border border-purple-400/30 object-cover shadow-lg shadow-purple-700/30"
        />
        <nav className="flex flex-1 flex-col items-center gap-3" aria-label="Sidebar navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                `flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                  isActive
                    ? 'bg-gradient-to-br from-purple-400 to-violet-600 text-white shadow-lg shadow-purple-600/40'
                    : 'bg-white/5 text-brand-muted hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.icon}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => void signOut()}
          title="Logout"
          aria-label="Logout"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-bg shadow-md transition hover:scale-105"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </aside>

      <div className="flex flex-1 flex-col bg-[radial-gradient(ellipse_at_top_right,rgba(124,58,237,0.16),transparent_50%)]">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-8 py-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Overview</h1>
            <p className="text-xs text-brand-muted">RoadSafe Municipal Authority Portal</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-72">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-brand-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Start searching here..."
                className="w-full rounded-full border border-white/10 bg-brand-card py-2 pl-10 pr-4 text-sm text-white placeholder:text-brand-muted focus:border-purple-400/50 focus:outline-none"
              />
            </div>

            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand-bg shadow-sm transition hover:scale-105"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5 rounded-full border border-white/10 bg-brand-card px-3.5 py-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-violet-600 text-xs font-bold text-white">
                {(user?.email?.[0] ?? 'A').toUpperCase()}
              </div>
              <div className="text-left text-xs">
                <div className="max-w-[140px] truncate font-semibold text-white">
                  {user?.email ?? 'Authority'}
                </div>
                <div className="capitalize text-brand-muted">{role}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
}
