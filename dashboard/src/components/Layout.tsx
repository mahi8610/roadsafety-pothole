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
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-brand-sidebar text-brand-text">
        <div className="border-b border-slate-200 px-6 py-5">
          <span className="text-xl font-bold tracking-tight text-brand-primary">RoadSafe</span>
          <p className="mt-0.5 text-xs text-brand-muted">Authority Portal</p>
        </div>
        <nav className="flex-1 space-y-1 p-4" aria-label="Sidebar navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 font-semibold text-brand-primary'
                    : 'text-brand-muted hover:bg-slate-100 hover:text-brand-text'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-brand-card px-8 py-4">
          <div className="relative w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-brand-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hazards or coordinates..."
              className="w-full rounded-lg border border-slate-200 bg-brand-bg py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              className="rounded-lg p-2 text-brand-muted hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
            </button>
            <div className="text-right text-xs">
              <div className="font-semibold text-brand-text">{user?.email}</div>
              <div className="capitalize text-brand-muted">{role}</div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-brand-text hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
}
