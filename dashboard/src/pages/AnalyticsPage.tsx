import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.heat';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../lib/api';
import { themeTokens } from '../theme/tokens';
import type { HazardItem } from '../types/hazard';

const DONUT_COLORS = [
  themeTokens.colors.status.danger,
  themeTokens.colors.status.likely,
  themeTokens.colors.status.pending,
  themeTokens.colors.primary,
];

export function AnalyticsPage() {
  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapObj = useRef<L.Map | null>(null);
  const heatLayer = useRef<L.Layer | null>(null);

  const heatQ = useQuery({
    queryKey: ['analytics', 'heatmap'],
    queryFn: () =>
      apiFetch<{ points: Array<{ lat: number; lon: number; weight: number }> }>(
        '/api/analytics/heatmap'
      ),
  });

  const areaQ = useQuery({
    queryKey: ['analytics', 'by-area'],
    queryFn: () =>
      apiFetch<{ areas: Array<{ area: string; count: number }> }>(
        '/api/analytics/by-area'
      ),
  });

  const trendQ = useQuery({
    queryKey: ['analytics', 'trend'],
    queryFn: () =>
      apiFetch<{ trend: Array<{ date: string; count: number }> }>(
        '/api/analytics/trend?days=30'
      ),
  });

  const summaryQ = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () =>
      apiFetch<{ summary: Record<string, number> }>('/api/analytics/summary'),
  });

  const hazardsQ = useQuery({
    queryKey: ['hazards', 'bbox'],
    queryFn: () =>
      apiFetch<{ hazards: HazardItem[] }>(
        '/api/hazards/bbox?minLon=-180&minLat=-90&maxLon=180&maxLat=90'
      ),
  });

  useEffect(() => {
    if (!mapEl.current || mapObj.current) return;
    const map = L.map(mapEl.current).setView([11.0168, 76.9558], 13);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri',
    }).addTo(map);
    setTimeout(() => map.invalidateSize(), 150);
    mapObj.current = map;
    return () => {
      map.remove();
      mapObj.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapObj.current;
    if (!map || !heatQ.data) return;
    if (heatLayer.current) {
      map.removeLayer(heatLayer.current);
    }
    const pts = heatQ.data.points.map(
      (p) => [p.lat, p.lon, Math.max(0.2, p.weight)] as [number, number, number]
    );
    const layer = (L as unknown as {
      heatLayer: (
        latlngs: [number, number, number][],
        opts: Record<string, unknown>
      ) => L.Layer;
    }).heatLayer(pts, {
      radius: 25,
      blur: 18,
      gradient: {
        0.2: '#22C55E',
        0.45: '#EAB308',
        0.7: '#F97316',
        1.0: '#EF4444',
      },
    });
    layer.addTo(map);
    heatLayer.current = layer;
  }, [heatQ.data]);

  const typeCounts = new Map<string, number>();
  for (const h of hazardsQ.data?.hazards ?? []) {
    typeCounts.set(h.hazard_type, (typeCounts.get(h.hazard_type) ?? 0) + 1);
  }
  const donutData = Array.from(typeCounts.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const s = summaryQ.data?.summary ?? {};

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-text">Analytics</h1>

      <div className="rounded-card bg-brand-card p-6 shadow-sm">
        <h2 className="text-base font-bold text-brand-text">Severity Heatmap</h2>
        <div ref={mapEl} className="mt-4 h-80 w-full overflow-hidden rounded-lg" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-card bg-brand-card p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-text">Monthly Detection Trend</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendQ.data?.trend ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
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
          <h2 className="text-base font-bold text-brand-text">Area Ranking</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(areaQ.data?.areas ?? []).slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="area" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill={themeTokens.colors.status.likely} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-card bg-brand-card p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-text">By Hazard Type</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                >
                  {donutData.map((_, i) => (
                    <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-card bg-brand-card p-6 shadow-sm">
          <h2 className="text-base font-bold text-brand-text">Before / After Repair Counts</h2>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="rounded-lg bg-red-50 p-4">
              <p className="text-xs font-semibold text-status-danger">Active Confirmed</p>
              <p className="mt-1 text-3xl font-bold text-status-danger">
                {s.confirmed ?? 0}
              </p>
            </div>
            <div className="rounded-lg bg-green-50 p-4">
              <p className="text-xs font-semibold text-status-safe">Repaired</p>
              <p className="mt-1 text-3xl font-bold text-status-safe">
                {s.repaired ?? 0}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
