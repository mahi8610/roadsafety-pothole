import type { HazardFilterState, HazardStatus, HazardType } from '../types/hazard';

interface HazardFiltersProps {
  value: HazardFilterState;
  onChange: (next: HazardFilterState) => void;
}

export function HazardFilters({ value, onChange }: HazardFiltersProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-brand-muted" htmlFor="filter-status">
          Status
        </label>
        <select
          id="filter-status"
          value={value.status}
          onChange={(e) =>
            onChange({ ...value, status: e.target.value as HazardStatus | 'all' })
          }
          className="mt-1 w-full rounded-lg border border-white/15 bg-brand-surface px-3 py-2 text-sm text-white [&>option]:bg-brand-card [&>option]:text-white"
        >
          <option value="all">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="likely">Likely</option>
          <option value="pending">Pending</option>
          <option value="possibly_repaired">Possibly Repaired</option>
          <option value="repaired">Repaired</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-brand-muted" htmlFor="filter-type">
          Hazard Type
        </label>
        <select
          id="filter-type"
          value={value.hazardType}
          onChange={(e) =>
            onChange({ ...value, hazardType: e.target.value as HazardType | 'all' })
          }
          className="mt-1 w-full rounded-lg border border-white/15 bg-brand-surface px-3 py-2 text-sm text-white [&>option]:bg-brand-card [&>option]:text-white"
        >
          <option value="all">All types</option>
          <option value="pothole">Pothole</option>
          <option value="speed_breaker">Speed Breaker</option>
          <option value="rough_surface">Rough Surface</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-brand-muted" htmlFor="filter-severity">
          Min Severity: {Math.round(value.minSeverity * 100)}%
        </label>
        <input
          id="filter-severity"
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={value.minSeverity}
          onChange={(e) => onChange({ ...value, minSeverity: Number(e.target.value) })}
          className="mt-1 w-full"
        />
      </div>
    </div>
  );
}
