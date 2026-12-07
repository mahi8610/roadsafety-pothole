import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HazardItem } from '../types/hazard';

export function ReportsPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const hazardsQ = useQuery({
    queryKey: ['hazards', 'bbox'],
    queryFn: () =>
      apiFetch<{ hazards: HazardItem[] }>(
        '/api/hazards/bbox?minLon=-180&minLat=-90&maxLon=180&maxLat=90'
      ),
  });

  const rows = useMemo(() => {
    return (hazardsQ.data?.hazards ?? []).filter((h) => {
      if (!h.last_reported_at) return true;
      const d = h.last_reported_at.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [hazardsQ.data, fromDate, toDate]);

  function downloadCsv() {
    const header = 'id,lat,lon,type,status,severity,confidence,reports,last_reported\n';
    const body = rows
      .map(
        (h) =>
          `${h.id},${h.lat},${h.lon},${h.hazard_type},${h.status},${h.severity},${h.confidence},${h.report_count},${h.last_reported_at ?? ''}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roadsafe_report_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-2xl font-bold text-brand-text">Reports</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-brand-card px-3 py-2 text-xs font-semibold"
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <div className="flex gap-4 rounded-card bg-brand-card p-5 shadow-sm print:hidden">
        <div>
          <label className="block text-xs font-semibold text-brand-muted">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-brand-muted">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="rounded-card bg-brand-card p-6 shadow-sm">
        <h2 className="text-base font-bold">
          Summary Preview ({rows.length} hazards)
        </h2>
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-brand-muted">
              <th className="py-2">Coords</th>
              <th className="py-2">Type</th>
              <th className="py-2">Status</th>
              <th className="py-2">Severity</th>
              <th className="py-2">Reports</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 50).map((h) => (
              <tr key={h.id} className="border-b border-slate-100">
                <td className="py-2 font-mono text-xs">
                  {h.lat.toFixed(4)}, {h.lon.toFixed(4)}
                </td>
                <td className="py-2 capitalize">{h.hazard_type.replace('_', ' ')}</td>
                <td className="py-2">{h.status}</td>
                <td className="py-2">{Math.round(h.severity * 100)}%</td>
                <td className="py-2">{h.report_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
