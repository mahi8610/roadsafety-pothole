import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HazardDetailDrawer } from '../components/HazardDetailDrawer';
import { StatusBadge } from '../components/StatusBadge';
import { apiFetch } from '../lib/api';
import type { HazardItem } from '../types/hazard';

export function OverviewPage() {
  const [selected, setSelected] = useState<HazardItem | null>(null);

  const summaryQ = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () =>
      apiFetch<{ summary: Record<string, number> }>('/api/analytics/summary'),
  });

  const trendQ = useQuery({
    queryKey: ['analytics', 'trend'],
    queryFn: () =>
      apiFetch<{ trend: Array<{ date: string; count: number }> }>(
        '/api/analytics/trend?days=30'
      ),
  });

  const areaQ = useQuery({
    queryKey: ['analytics', 'by-area'],
    queryFn: () =>
      apiFetch<{ areas: Array<{ area: string; count: number; avgSeverity: number }> }>(
        '/api/analytics/by-area'
      ),
  });

  const priorityQ = useQuery({
    queryKey: ['analytics', 'priority'],
    queryFn: () =>
      apiFetch<{ hazards: Array<HazardItem & { priorityScore: number }> }>(
        '/api/analytics/priority?limit=10'
      ),
  });

  const s = summaryQ.data?.summary ?? {};
  const totalCount = s.total ?? 0;
  const repairedCount = s.repaired ?? 0;
  const repairPct = totalCount > 0 ? Math.round((repairedCount / totalCount) * 100) : 0;

  const cards = [
    { label: 'Total Hazards', value: totalCount, accent: 'text-white', glow: true },
    { label: 'Confirmed', value: s.confirmed ?? 0, accent: 'text-status-danger', glow: false },
    { label: 'Pending', value: s.pending ?? 0, accent: 'text-status-pending', glow: false },
    { label: 'Repaired', value: repairedCount, accent: 'text-status-safe', glow: false },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <div
            key={c.label}
            className={`rounded-card p-5 ${c.glow ? 'glass-card-glow' : 'glass-card'}`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              {c.label}
            </p>
            <p className={`mt-2 text-3xl font-bold ${c.accent}`}>
              {summaryQ.isLoading ? '...' : c.value}
            </p>
          </div>
        ))}

        {/* Circular Progress Ring Bento Card */}
        <div className="glass-card-glow flex items-center justify-between rounded-card p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              Resolution
            </p>
            <p className="mt-1 text-xl font-bold text-white">
              {repairedCount}/{totalCount}
            </p>
            <p className="text-xs text-purple-300">Repaired</p>
          </div>
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(#c084fc ${repairPct * 3.6}deg, rgba(255,255,255,0.12) 0deg)`,
            }}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-card text-xs font-bold text-white">
              {repairPct}%
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-card p-6">
          <h2 className="text-base font-bold text-white">Detections per day</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendQ.data?.trend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#A19CB8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#A19CB8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#140F23',
                    borderColor: 'rgba(192,132,252,0.3)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#C084FC"
                  strokeWidth={2.5}
                  dot={{ fill: '#A855F7', r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-card p-6">
          <h2 className="text-base font-bold text-white">Hazards by area (1 km grid)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(areaQ.data?.areas ?? []).slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="area" tick={{ fontSize: 10, fill: '#A19CB8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#A19CB8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#140F23',
                    borderColor: 'rgba(192,132,252,0.3)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="count" fill="#A855F7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-card p-6">
        <h2 className="text-base font-bold text-white">High priority roads</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase text-brand-muted">
                <th className="py-2.5">Location</th>
                <th className="py-2.5">Type</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5">Severity</th>
                <th className="py-2.5">Reports</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(priorityQ.data?.hazards ?? []).map((h) => (
                <tr key={h.id} className="border-b border-white/5 transition hover:bg-white/5">
                  <td className="py-3 font-mono text-xs text-purple-200">
                    {h.lat.toFixed(4)}, {h.lon.toFixed(4)}
                  </td>
                  <td className="py-3 capitalize text-white">
                    {h.hazard_type.replace('_', ' ')}
                  </td>
                  <td className="py-3">
                    <StatusBadge status={h.status} />
                  </td>
                  <td className="py-3 font-semibold text-white">
                    {Math.round(h.severity * 100)}%
                  </td>
                  <td className="py-3 text-brand-muted">{h.report_count}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(h)}
                      className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-brand-bg shadow-sm transition hover:bg-purple-100"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {!priorityQ.isLoading && (priorityQ.data?.hazards ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-brand-muted">
                    No priority hazards yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <HazardDetailDrawer hazard={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
