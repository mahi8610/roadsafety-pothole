import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HazardItem } from '../types/hazard';
import { StatusBadge } from './StatusBadge';

interface HazardDetailDrawerProps {
  hazard: HazardItem | null;
  onClose: () => void;
}

interface AnonymisedReport {
  id: string;
  anon_id: string;
  accuracy_m: number;
  speed_kmh: number;
  magnitude: number;
  vehicle_type: string;
  detected_at: string;
}

export function HazardDetailDrawer({ hazard, onClose }: HazardDetailDrawerProps) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [team, setTeam] = useState('Road Crew A');

  const detailQuery = useQuery({
    queryKey: ['hazard-detail', hazard?.id],
    queryFn: () =>
      apiFetch<{ hazard: HazardItem; reports: AnonymisedReport[] }>(
        `/api/hazards/${hazard!.id}`
      ),
    enabled: Boolean(hazard),
  });

  if (!hazard) return null;

  async function updateStatus(status: 'repaired' | 'rejected', note?: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/hazards/${hazard!.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      });
      await queryClient.invalidateQueries({ queryKey: ['hazards'] });
      await queryClient.invalidateQueries({ queryKey: ['analytics'] });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function assignRepair() {
    setBusy(true);
    try {
      await apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          hazardId: hazard!.id,
          assignedTo: team,
          status: 'assigned',
          notes: 'Assigned from hazard detail drawer',
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const reports = detailQuery.data?.reports ?? [];

  return (
    <aside className="fixed inset-y-0 right-0 z-50 w-96 overflow-y-auto bg-brand-card p-6 shadow-xl">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold capitalize text-brand-text">
            {hazard.hazard_type.replace('_', ' ')}
          </h2>
          <p className="text-xs text-brand-muted">
            {hazard.lat.toFixed(5)}, {hazard.lon.toFixed(5)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-brand-muted hover:bg-slate-100"
          aria-label="Close detail"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <StatusBadge status={hazard.status} />
        {hazard.status === 'possibly_repaired' && (
          <span className="text-xs font-medium text-status-pending">
            5+ clean passes recorded
          </span>
        )}
      </div>

      <div className="mt-5 space-y-3 rounded-lg bg-brand-bg p-4">
        <div>
          <div className="flex justify-between text-xs font-semibold text-brand-muted">
            <span>Confidence</span>
            <span>{Math.round(hazard.confidence * 100)}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-brand-primary"
              style={{ width: `${Math.round(hazard.confidence * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-brand-muted">Severity Score</span>
          <span className="font-semibold">{Math.round(hazard.severity * 100)}%</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-brand-muted">Independent Reporters</span>
          <span className="font-semibold">{hazard.distinct_reporters}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-brand-muted">Total Reports</span>
          <span className="font-semibold">{hazard.report_count}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            placeholder="Assign team"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void assignRepair()}
            className="rounded-lg bg-brand-primary px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            Assign
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void updateStatus('repaired', 'Marked repaired by authority')}
          className="w-full rounded-lg bg-status-safe px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Mark Repaired
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            placeholder="Reason to reject..."
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void updateStatus('rejected', rejectReason || 'False positive')}
            className="rounded-lg bg-status-danger px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      </div>

      {/* Anonymised report timeline */}
      <div className="mt-6">
        <h3 className="text-sm font-bold text-brand-text">
          Anonymised Report Timeline
        </h3>
        {detailQuery.isLoading ? (
          <p className="mt-2 text-xs text-brand-muted">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="mt-2 text-xs text-brand-muted">No individual reports found.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {reports.map((r) => (
              <li key={r.id} className="rounded-lg border border-slate-100 p-2.5 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{r.vehicle_type}</span>
                  <span>{Number(r.speed_kmh).toFixed(0)} km/h</span>
                </div>
                <div className="mt-1 text-brand-muted">
                  Mag: {Number(r.magnitude).toFixed(2)} g • Acc: {Number(r.accuracy_m).toFixed(0)} m
                </div>
                <div className="mt-0.5 text-brand-muted">
                  {new Date(r.detected_at).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
