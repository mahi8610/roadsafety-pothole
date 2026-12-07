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
import { themeTokens } from '../theme/tokens';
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

  const cards = [
    { label: 'Total Hazards', value: s.total ?? 0, accent: 'text-brand-text' },
    { label: 'Confirmed', value: s.confirmed ?? 0, accent: 'text-status-danger' },
    { label: 'Pending', value: s.pending ?? 0, accent: 'text-status-pending' },
    { label: 'Repaired', value: s.repaired ?? 0, accent: 'text-status-safe' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-card bg-brand-card p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
              {c.label}
            </p>
            <p className={`mt-2 text-3xl font-bold ${c.accent}`}>
              {summaryQ.isLoading ? '...' : c.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-card bg-brand-card p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-text">Detections per day</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendQ.data?.trend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke={themeTokens.colors.primary}
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-card bg-brand-card p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-text">Hazards by area (1 km grid)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(areaQ.data?.areas ?? []).slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="area" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill={themeTokens.colors.primary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-card bg-brand-card p-6 shadow-sm">
        <h2 className="text-base font-bold text-brand-text">High priority roads</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-brand-muted">
                <th className="py-2">Location</th>
                <th className="py-2">Type</th>
                <th className="py-2">Status</th>
                <th className="py-2">Severity</th>
                <th className="py-2">Reports</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {(priorityQ.data?.hazards ?? []).map((h) => (
                <tr key={h.id} className="border-b border-slate-100">
                  <td className="py-2.5 font-mono text-xs">
                    {h.lat.toFixed(4)}, {h.lon.toFixed(4)}
                  </td>
                  <td className="py-2.5 capitalize">{h.hazard_type.replace('_', ' ')}</td>
                  <td className="py-2.5">
                    <StatusBadge status={h.status} />
                  </td>
                  <td className="py-2.5 font-semibold">
                    {Math.round(h.severity * 100)}%
                  </td>
                  <td className="py-2.5">{h.report_count}</td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelected(h)}
                      className="text-xs font-semibold text-brand-primary hover:underline"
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
