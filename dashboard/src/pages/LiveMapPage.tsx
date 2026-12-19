import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { HazardDetailDrawer } from '../components/HazardDetailDrawer';
import { HazardFilters } from '../components/HazardFilters';
import { apiFetch } from '../lib/api';
import { supabase } from '../lib/supabase';
import { themeTokens } from '../theme/tokens';
import type { HazardFilterState, HazardItem, HazardStatus } from '../types/hazard';

function statusColor(status: HazardStatus): string {
  if (status === 'confirmed') return themeTokens.colors.status.danger;
  if (status === 'likely') return themeTokens.colors.status.likely;
  if (status === 'repaired') return themeTokens.colors.status.safe;
  return themeTokens.colors.status.pending;
}

export function LiveMapPage() {
  const queryClient = useQueryClient();
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selected, setSelected] = useState<HazardItem | null>(null);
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

  // Subscribe to Supabase Realtime so markers appear/update without page refresh.
  useEffect(() => {
    const channel = supabase
      .channel('dashboard-hazards-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hazards' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['hazards'] });
          void queryClient.invalidateQueries({ queryKey: ['analytics'] });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView([11.0168, 76.9558], 13);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri',
    }).addTo(map);
    setTimeout(() => map.invalidateSize(), 150);
    const cluster = L.markerClusterGroup();
    map.addLayer(cluster);
    mapRef.current = map;
    clusterRef.current = cluster;

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
    };
  }, []);

  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    cluster.clearLayers();

    const items = (hazardsQ.data?.hazards ?? []).filter((h) => {
      if (filters.status !== 'all' && h.status !== filters.status) return false;
      if (filters.hazardType !== 'all' && h.hazard_type !== filters.hazardType) return false;
      if (h.severity < filters.minSeverity) return false;
      return true;
    });

    for (const h of items) {
      const color = statusColor(h.status);
      const marker = L.circleMarker([h.lat, h.lon], {
        radius: 9,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.9,
      });
      marker.on('click', () => setSelected(h));
      cluster.addLayer(marker);
    }
  }, [hazardsQ.data, filters]);

  return (
    <div className="flex h-[calc(100vh-140px)] gap-6">
      <div className="w-64 shrink-0 space-y-6 rounded-card bg-brand-card p-5 shadow-sm">
        <h2 className="text-base font-bold text-brand-text">Map Filters</h2>
        <HazardFilters value={filters} onChange={setFilters} />

        <div className="border-t border-slate-100 pt-4 text-xs">
          <p className="font-semibold text-brand-muted">Legend</p>
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-status-danger" />
              <span>Confirmed</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-status-likely" />
              <span>Likely</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-status-pending" />
              <span>Pending / Possibly Repaired</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-status-safe" />
              <span>Repaired</span>
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-card bg-brand-card shadow-sm">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      <HazardDetailDrawer hazard={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
