import { supabaseAdmin } from '../lib/supabase';

export interface AppConfig {
  cluster_radius_m: number;
  min_speed_kmh: number;
  max_gps_accuracy_m: number;
  likely_reporters: number;
  confirmed_reporters: number;
  repeat_gap_minutes: number;
  repaired_passes: number;
  pass_radius_m: number;
  alert_distance_default_m: number;
  alert_heading_tolerance_deg: number;
  event_cooldown_ms: number;
  upload_interval_seconds: number;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  cluster_radius_m: 15,
  min_speed_kmh: 15,
  max_gps_accuracy_m: 25,
  likely_reporters: 2,
  confirmed_reporters: 3,
  repeat_gap_minutes: 60,
  repaired_passes: 5,
  pass_radius_m: 20,
  alert_distance_default_m: 150,
  alert_heading_tolerance_deg: 45,
  event_cooldown_ms: 3000,
  upload_interval_seconds: 120,
};

let cachedConfig: AppConfig | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 30_000;

export async function getAppConfig(): Promise<AppConfig> {
  const now = Date.now();
  if (cachedConfig && now < cacheExpiresAt) {
    return cachedConfig;
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('app_config')
      .select('key, value');

    if (error || !data) {
      return DEFAULT_APP_CONFIG;
    }

    const merged: AppConfig = { ...DEFAULT_APP_CONFIG };
    for (const row of data) {
      const key = row.key as keyof AppConfig;
      if (key in merged && typeof row.value === 'number') {
        merged[key] = row.value;
      }
    }

    cachedConfig = merged;
    cacheExpiresAt = now + CACHE_TTL_MS;
    return merged;
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

export function clearConfigCache(): void {
  cachedConfig = null;
  cacheExpiresAt = 0;
}
