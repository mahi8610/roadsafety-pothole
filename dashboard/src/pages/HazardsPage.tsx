import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { HazardDetailDrawer } from '../components/HazardDetailDrawer';
import { HazardFilters } from '../components/HazardFilters';
import { StatusBadge } from '../components/StatusBadge';
import { apiFetch } from '../lib/api';
import type { HazardFilterState, HazardItem } from '../types/hazard';

export function HazardsPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<HazardItem | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<'severity' | 'report_count'>('severity');
  const [filters, setFilters] = useState<HazardFilterState>({
    status: 'all',
    hazardType: 'all',
    minSeverity: 0,
    search: '',
  });

  const hazardsQ = useQuery({
    queryKey: ['hazards', 'bbox'],
    queryFn: () =>
      apiFetch<{ hazards: HazardItem[] }>(
        '/api/hazards/bbox?minLon=-180&minLat=-90&maxLon=180&maxLat=90'
      ),
  });

  const filtered = useMemo(() => {
    const list = (hazardsQ.data?.hazards ?? []).filter((h) => {
      if (filters.status !== 'all' && h.status !== filters.status) return false;
      if (filters.hazardType !== 'all' && h.hazard_type !== filters.hazardType) return false;
      if (h.severity < filters.minSeverity) return false;
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const text = `${h.id} ${h.hazard_type} ${h.lat} ${h.lon}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => b[sortBy] - a[sortBy]);
  }, [hazardsQ.data, filters, sortBy]);

  const pageSize = 15;
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  function exportCsv() {
    const header = 'id,lat,lon,type,status,severity,confidence,reports,last_reported\n';
    const rows = filtered
      .map(
        (h) =>
          `${h.id},${h.lat},${h.lon},${h.hazard_type},${h.status},${h.severity},${h.confidence},${h.report_count},${h.last_reported_at ?? ''}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roadsafe_hazards_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function bulkAssign() {
    for (const id of checkedIds) {
      await apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          hazardId: id,
          assignedTo: 'Road Crew A',
          status: 'assigned',
        }),
      });
    }
    setCheckedIds(new Set());
    await queryClient.invalidateQueries({ queryKey: ['maintenance'] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-brand-text">Hazards</h1>
        <div className="flex gap-2">
          {checkedIds.size > 0 && (
            <button
              type="button"
              onClick={() => void bulkAssign()}
              className="rounded-lg bg-brand-primary px-3 py-2 text-xs font-semibold text-white"
            >
              Bulk Assign ({checkedIds.size})
            </button>
          )}
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-brand-card px-3 py-2 text-xs font-semibold text-brand-text"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="rounded-card bg-brand-card p-5 shadow-sm">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Filter by ID or coords..."
            className="mb-4 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <HazardFilters value={filters} onChange={setFilters} />
        </div>

        <div className="overflow-x-auto rounded-card bg-brand-card p-5 shadow-sm lg:col-span-3">
          <div className="mb-3 flex justify-end gap-2 text-xs">
            <span className="text-brand-muted">Sort:</span>
            <button
              type="button"
              onClick={() => setSortBy('severity')}
              className={sortBy === 'severity' ? 'font-bold text-brand-primary' : ''}
            >
              Severity
            </button>
            <button
              type="button"
              onClick={() => setSortBy('report_count')}
              className={sortBy === 'report_count' ? 'font-bold text-brand-primary' : ''}
            >
              Reports
            </button>
          </div>

          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-brand-muted">
                <th className="py-2" />
                <th className="py-2">Location</th>
                <th className="py-2">Type</th>
                <th className="py-2">Severity</th>
                <th className="py-2">Confidence</th>
                <th className="py-2">Reports</th>
                <th className="py-2">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((h) => (
                <tr key={h.id} className="border-b border-slate-100">
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={checkedIds.has(h.id)}
                      onChange={(e) => {
                        const next = new Set(checkedIds);
                        if (e.target.checked) next.add(h.id);
                        else next.delete(h.id);
                        setCheckedIds(next);
                      }}
                    />
                  </td>
                  <td className="py-2 font-mono text-xs">
                    {h.lat.toFixed(4)}, {h.lon.toFixed(4)}
                  </td>
                  <td className="py-2 capitalize">{h.hazard_type.replace('_', ' ')}</td>
                  <td className="py-2 font-semibold">{Math.round(h.severity * 100)}%</td>
                  <td className="py-2">{Math.round(h.confidence * 100)}%</td>
                  <td className="py-2">{h.report_count}</td>
                  <td className="py-2">
                    <StatusBadge status={h.status} />
                  </td>
                  <td className="py-2">
                    <button
                      type="button"
                      onClick={() => setSelected(h)}
                      className="text-xs font-semibold text-brand-primary hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-brand-muted">
                    No matching hazards found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="mt-4 flex items-center justify-between text-xs text-brand-muted">
            <span>
              Showing {pageItems.length} of {filtered.length}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border px-2 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page * pageSize >= filtered.length}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border px-2 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      <HazardDetailDrawer hazard={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
