# Real-World Test Plan (Coimbatore Pilot)

## 1. Routes & Vehicles
- **Routes**: Avinashi Road (Peelamedu -> Lakshmi Mills), Trichy Road, Gandhipuram Cross Cut Road, RS Puram DB Road, Ukkadam.
- **Vehicles**: 1 Car (hatchback/sedan) + 1 Two-wheeler (scooter/motorcycle).
- **Phone Positions**: Car dashboard/windshield mount; Two-wheeler handlebar mount.
- **Passes**: At least 3 passes per route by different accounts (plus 5 clean passes for repair verification).

## 2. Ground Truth Recording
- Use Phase 1 **Sensor Lab** with a passenger tapping **`MARK POTHOLE`** within ±1–2 seconds of each pothole or unmarked speed breaker.
- Record GPS coordinates into `/tools/ground_truth.json` for `npm run metrics`.

## 3. Test Matrix

| Test Case | How to Execute | Expected Result |
|---|---|---|
| Smooth road baseline | 10 min drive at 20–60 km/h on smooth asphalt | `< 1` false positive per 5 km |
| Potholes & speed breakers | Drive over known hazards in car & two-wheeler | Recall `>= 80%`, Precision `>= 85%` |
| Uneven / rough surface | Drive over patched/broken tarmac | Classified as `rough_surface` |
| Sudden braking & sharp turns | 5 hard brakes (40 -> 15 km/h) + 5 sharp turns | Rejected by `RejectionTracker` (0 events) |
| GPS accuracy filter | Tunnel / heavy tree cover (`accuracy > 25 m`) | Rejected both on-device and on backend |
| Background / locked screen | 10 min locked (Mode A) vs dimmed (Mode B) | Foreground notification stays; Mode B keeps ~50 Hz |
| Battery drain | 1 hour continuous monitoring | Battery drop `< 10%` per hour |
| Offline sync | Enable Airplane Mode, hit bump, reconnect | Event queues in SQLite and uploads on reconnect |
| Alert distance | Approach Confirmed hazard at 35 km/h | Voice + red banner fires 100–150 m ahead, once |
