import { randomInt } from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';

interface SharedTrip {
  token: string;
  destination: string;
  destLat: number | null;
  destLon: number | null;
  lat: number;
  lon: number;
  headingDeg: number | null;
  etaMinutes: number | null;
  remainingKm: number | null;
  speedKmh: number;
  active: boolean;
  createdAtMs: number;
  updatedAt: string;
}

const TRIP_TTL_MS = 6 * 60 * 60 * 1000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const sharedTrips = new Map<string, SharedTrip>();
const streamClients = new Map<string, Set<Response>>();

function generateShortCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

function broadcastTripUpdate(token: string, trip: SharedTrip): void {
  const clients = streamClients.get(token);
  if (!clients || clients.size === 0) return;
  const payload = `data: ${JSON.stringify({ trip })}\n\n`;
  for (const res of clients) {
    res.write(payload);
  }
}

function pruneExpiredTrips(): void {
  const cutoff = Date.now() - TRIP_TTL_MS;
  for (const [k, v] of sharedTrips.entries()) {
    if (v.createdAtMs < cutoff) {
      sharedTrips.delete(k);
      streamClients.delete(k);
    }
  }
}

const createShareSchema = z.object({
  destination: z.string().min(1).max(200),
  destLat: z.number().min(-90).max(90).nullable().optional(),
  destLon: z.number().min(-180).max(180).nullable().optional(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  headingDeg: z.number().nullable().optional(),
  etaMinutes: z.number().nonnegative().nullable().optional(),
  remainingKm: z.number().nonnegative().nullable().optional(),
  speedKmh: z.number().min(0).default(0),
});

const updateShareSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  headingDeg: z.number().nullable().optional(),
  etaMinutes: z.number().nonnegative().nullable().optional(),
  remainingKm: z.number().nonnegative().nullable().optional(),
  speedKmh: z.number().min(0).optional(),
  active: z.boolean().optional(),
});

export const tripsRouter = Router();

tripsRouter.post(
  '/api/trips/share',
  validate({ body: createShareSchema }),
  (req, res) => {
    pruneExpiredTrips();
    let token = generateShortCode(6);
    while (sharedTrips.has(token)) {
      token = generateShortCode(6);
    }
    const body = req.body as z.infer<typeof createShareSchema>;
    const trip: SharedTrip = {
      token,
      destination: body.destination,
      destLat: body.destLat ?? null,
      destLon: body.destLon ?? null,
      lat: body.lat,
      lon: body.lon,
      headingDeg: body.headingDeg ?? null,
      etaMinutes: body.etaMinutes ?? null,
      remainingKm: body.remainingKm ?? null,
      speedKmh: body.speedKmh ?? 0,
      active: true,
      createdAtMs: Date.now(),
      updatedAt: new Date().toISOString(),
    };
    sharedTrips.set(token, trip);
    res.status(201).json({
      token,
      trackPath: `/track/${token}`,
      trip,
    });
  }
);

tripsRouter.patch(
  '/api/trips/share/:token',
  validate({ body: updateShareSchema }),
  (req, res, next) => {
    const token = String(req.params.token).toUpperCase();
    const existing = sharedTrips.get(token);
    if (!existing) {
      next(new AppError(404, 'TRIP_NOT_FOUND', 'Shared trip not found or expired'));
      return;
    }
    const body = req.body as z.infer<typeof updateShareSchema>;
    const updated: SharedTrip = {
      ...existing,
      lat: body.lat ?? existing.lat,
      lon: body.lon ?? existing.lon,
      headingDeg: body.headingDeg !== undefined ? body.headingDeg : existing.headingDeg,
      etaMinutes: body.etaMinutes !== undefined ? body.etaMinutes : existing.etaMinutes,
      remainingKm: body.remainingKm !== undefined ? body.remainingKm : existing.remainingKm,
      speedKmh: body.speedKmh ?? existing.speedKmh,
      active: body.active ?? existing.active,
      updatedAt: new Date().toISOString(),
    };
    sharedTrips.set(token, updated);
    broadcastTripUpdate(token, updated);
    res.status(200).json({ trip: updated });
  }
);

tripsRouter.get('/api/trips/share/:token', (req, res, next) => {
  const token = String(req.params.token).toUpperCase();
  const trip = sharedTrips.get(token);
  if (!trip) {
    next(new AppError(404, 'TRIP_NOT_FOUND', 'Shared trip not found or expired'));
    return;
  }
  res.status(200).json({ trip });
});

tripsRouter.get('/api/trips/stream/:token', (req, res, next) => {
  const token = String(req.params.token).toUpperCase();
  const trip = sharedTrips.get(token);
  if (!trip) {
    next(new AppError(404, 'TRIP_NOT_FOUND', 'Shared trip not found or expired'));
    return;
  }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ trip })}\n\n`);

  let set = streamClients.get(token);
  if (!set) {
    set = new Set();
    streamClients.set(token, set);
  }
  set.add(res);

  req.on('close', () => {
    set?.delete(res);
  });
});

tripsRouter.get('/track/:token', (req, res) => {
  const token = String(req.params.token).replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>RoadSafe Live Trip</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body { margin: 0; padding: 0; height: 100%; font-family: system-ui, sans-serif; background: #0b0814; color: #f8fafc; }
    #map { width: 100%; height: 100%; }
    .card {
      position: fixed; left: 12px; right: 12px; bottom: 14px; z-index: 999;
      background: rgba(20, 15, 35, 0.94); border: 1px solid rgba(255,255,255,0.14);
      border-radius: 16px; padding: 14px 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.45);
    }
    .title { font-size: 16px; font-weight: 700; margin: 0 0 4px; }
    .meta { font-size: 13px; color: #cbd5e1; margin: 0; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; margin-bottom: 6px; background: #10b981; color: #052e16; }
    .ended { background: #64748b; color: #f8fafc; }
    .gmaps { display: inline-block; margin-top: 10px; padding: 8px 14px; border-radius: 999px; background: #ffffff; color: #0b0814; font-size: 12px; font-weight: 700; text-decoration: none; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="card">
    <span id="status" class="badge">LIVE</span>
    <p id="dest" class="title">Loading live trip...</p>
    <p id="meta" class="meta">Connecting live stream...</p>
    <a id="gmaps" class="gmaps" href="#" target="_blank" rel="noopener">Open in Google Maps</a>
  </div>
  <script>
    const token = ${JSON.stringify(token)};
    const map = L.map('map', { zoomControl: false }).setView([11.0168, 76.9558], 15);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: '&copy; Esri'
    }).addTo(map);
    let driverMarker = null;
    let destMarker = null;
    function applyTrip(trip) {
      const badge = document.getElementById('status');
      badge.textContent = trip.active ? 'LIVE' : 'ARRIVED / ENDED';
      badge.className = trip.active ? 'badge' : 'badge ended';
      document.getElementById('dest').textContent = 'Heading to ' + trip.destination;
      const eta = trip.etaMinutes != null ? trip.etaMinutes + ' min' : '--';
      const km = trip.remainingKm != null ? trip.remainingKm + ' km left' : '';
      document.getElementById('meta').textContent = eta + (km ? ' • ' + km : '') + ' • ' + Math.round(trip.speedKmh) + ' km/h';
      document.getElementById('gmaps').href = 'https://maps.google.com/?q=' + trip.lat + ',' + trip.lon;
      if (!driverMarker) {
        driverMarker = L.circleMarker([trip.lat, trip.lon], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(map);
        map.setView([trip.lat, trip.lon], 16);
      } else {
        driverMarker.setLatLng([trip.lat, trip.lon]);
        map.panTo([trip.lat, trip.lon], { animate: true });
      }
      if (trip.destLat != null && trip.destLon != null && !destMarker) {
        destMarker = L.marker([trip.destLat, trip.destLon]).addTo(map);
      }
    }
    const es = new EventSource('/api/trips/stream/' + token);
    es.onmessage = function(ev) {
      try {
        const data = JSON.parse(ev.data);
        if (data.trip) applyTrip(data.trip);
      } catch {}
    };
    es.onerror = function() {
      fetch('/api/trips/share/' + token).then(r => r.ok ? r.json() : null).then(d => { if (d && d.trip) applyTrip(d.trip); }).catch(() => {});
    };
  </script>
</body>
</html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(html);
});
