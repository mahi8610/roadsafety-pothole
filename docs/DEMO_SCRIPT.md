# RoadSafe 3-Minute Demo Script

1. **[0:00–0:30] Setup & Live Map**: Open the Authority Dashboard (`/map`) on the laptop. Point out existing Coimbatore hazards and explain that authorities never see driver identities or journeys.
2. **[0:30–1:15] Driver Mobile App (Demo Mode or Live)**: Open RoadSafe on the Android phone -> Home -> tap **Start Journey** -> confirm **Safety Checklist** -> watch **Monitoring active** detect a bump and upload it.
3. **[1:15–2:00] Crowd Validation Live**: Run `npm run simulate -- --scenario crowd` in `tools/`. Watch the marker on the Dashboard Live Map transition **live** (without refreshing) from **Pending (amber)** -> **Likely (orange)** -> **Confirmed (red)**.
4. **[2:00–2:30] Driver Voice Alert**: Approach the confirmed hazard with a second account (or Demo Mode with cached hazard) and let the audience hear the voice alert: *"Caution! Pothole ahead. Reduce speed."*
5. **[2:30–3:00] Municipal Repair Workflow**: Click the confirmed hazard on the Dashboard -> **Assign** to Road Crew A -> open **Maintenance Kanban** -> drag card to **Repaired** -> show it turn green on the map.
