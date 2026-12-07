import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import type { HazardStatus } from '../types/hazard';

interface StatusBadgeProps {
  status: HazardStatus;
}

const META: Record<
  HazardStatus,
  { label: string; classes: string; icon: JSX.Element }
> = {
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: <Clock className="h-3.5 w-3.5 text-status-pending" />,
  },
  likely: {
    label: 'Likely',
    classes: 'bg-orange-50 text-orange-800 border-orange-300',
    icon: <AlertCircle className="h-3.5 w-3.5 text-status-likely" />,
  },
  confirmed: {
    label: 'Confirmed',
    classes: 'bg-red-50 text-red-800 border-red-300',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-status-danger" />,
  },
  possibly_repaired: {
    label: 'Possibly Repaired',
    classes: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: <HelpCircle className="h-3.5 w-3.5 text-status-pending" />,
  },
  repaired: {
    label: 'Repaired',
    classes: 'bg-green-50 text-green-800 border-green-300',
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-status-safe" />,
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: <XCircle className="h-3.5 w-3.5 text-brand-muted" />,
  },
};

// Always renders an icon and a text label (never colour alone).
export function StatusBadge({ status }: StatusBadgeProps) {
  const m = META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${m.classes}`}
    >
      {m.icon}
      <span>{m.label}</span>
    </span>
  );
}
