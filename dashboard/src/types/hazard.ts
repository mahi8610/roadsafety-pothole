export type HazardStatus =
  | 'pending'
  | 'likely'
  | 'confirmed'
  | 'possibly_repaired'
  | 'repaired'
  | 'rejected';

export type HazardType = 'pothole' | 'speed_breaker' | 'rough_surface' | 'other';

export type MaintenanceStatus =
  | 'reported'
  | 'assigned'
  | 'in_progress'
  | 'repaired'
  | 'verified';

export interface HazardItem {
  id: string;
  lon: number;
  lat: number;
  status: HazardStatus;
  hazard_type: HazardType;
  severity: number;
  confidence: number;
  report_count: number;
  distinct_reporters: number;
  last_reported_at: string | null;
  last_detected_at: string | null;
}

export interface MaintenanceRecord {
  id: string;
  hazard_id: string;
  assigned_to: string | null;
  status: MaintenanceStatus;
  due_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface HazardFilterState {
  status: HazardStatus | 'all';
  hazardType: HazardType | 'all';
  minSeverity: number;
  search: string;
}
