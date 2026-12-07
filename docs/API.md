# RoadSafe API Reference

All protected endpoints require `Authorization: Bearer <supabase_access_token>`.
Errors follow `{ "error": { "code": "...", "message": "..." } }`.

---

## Health
### `GET /health`
Response `200`:
```json
{ "status": "ok", "time": "2026-11-30T10:00:00.000Z" }
```

---

## Reports & Passes (Authenticated Drivers)

### `POST /api/reports/batch`
Ingests up to 200 detected hazard events idempotently (deduplicated via `clientEventId`).
Request:
```json
{
  "events": [
    {
      "clientEventId": "uuid-v4",
      "lat": 11.0168,
      "lon": 76.9558,
      "accuracyM": 8.5,
      "speedKmh": 34.2,
      "magnitude": 1.15,
      "durationMs": 140,
      "hazardType": "pothole",
      "vehicleType": "car",
      "detectedAt": "2026-11-30T10:00:00.000Z"
    }
  ]
}
```
Response `200`:
```json
{
  "results": [
    { "clientEventId": "uuid-v4", "status": "accepted", "hazardId": "..." }
  ]
}
```

### `POST /api/passes/batch`
Records vehicle passes over known hazards (`detected: true | false`).
Request:
```json
{
  "passes": [
    {
      "clientEventId": "uuid-v4",
      "hazardId": "hazard-uuid",
      "speedKmh": 36.0,
      "detected": false,
      "passedAt": "2026-11-30T10:05:00.000Z"
    }
  ]
}
```

---

## Hazards

### `GET /api/hazards/nearby?lat=11.0168&lon=76.9558&radius_m=2000&status=likely,confirmed`
Returns hazards within `radius_m` meters sorted by distance.

### `GET /api/hazards/bbox?minLon=76.9&minLat=11.0&maxLon=77.0&maxLat=11.1&status=confirmed`
Returns hazards inside the bounding box.

### `GET /api/hazards/:id` *(Authority / Admin only)*
Returns hazard details and anonymised reports (`anon_id` only, never `user_id`).

### `PATCH /api/hazards/:id/status` *(Authority / Admin only)*
Body: `{ "status": "rejected" | "repaired" | "confirmed", "note": "optional audit note" }`.

---

## Journeys (Owner Only)

### `POST /api/journeys`
Body: `{ "vehicleType": "car" | "two_wheeler", "startedAt"?: "ISO8601" }`.

### `PATCH /api/journeys/:id`
Body: `{ "endedAt"?: "ISO8601", "distanceM"?: 4200, "eventCount"?: 3 }`.

---

## Maintenance *(Authority / Admin only)*
- `GET /api/maintenance`
- `POST /api/maintenance` `{ "hazardId", "assignedTo"?, "status"?, "dueDate"?, "notes"? }`
- `PATCH /api/maintenance/:id` `{ "assignedTo"?, "status"?, "dueDate"?, "notes"? }`

---

## Analytics *(Authority / Admin only)*
- `GET /api/analytics/summary` — counts by hazard status.
- `GET /api/analytics/trend?days=30` — daily detection counts.
- `GET /api/analytics/by-area` — top 20 ~1 km grid cells (`0.01°`) by hazard count and average severity (used when no external geocoder is configured).
- `GET /api/analytics/heatmap` — `{ lat, lon, weight }` points for active hazards.
- `GET /api/analytics/priority?limit=20` — hazards ranked by `severity * confidence * report_count`.
