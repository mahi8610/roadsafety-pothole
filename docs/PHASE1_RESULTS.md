# Phase 1: Mobile Sensor Spike — Results & Data Collection Protocol

## 1. Screen-Off Reality Check (Mode A vs. Mode B)

Android vendors (especially Xiaomi/MIUI, OnePlus/OxygenOS, Samsung OneUI, Vivo/Realme) aggressively throttle or pause `Accelerometer`/`Gyroscope` callbacks when the screen turns off, even when a foreground location service is active.

To handle this honestly and reliably, the Sensor Lab implements two modes:
- **Mode A (Default / Screen-Off):** Relies solely on the Android foreground service (`expo-location` + `expo-task-manager`). GPS updates continue while locked, but accelerometer/gyroscope callbacks may drop from 50 Hz to 0–5 Hz depending on the phone vendor.
- **Mode B (Keep-Awake + Dimmed Overlay Fallback):** Uses `expo-keep-awake` (`activateKeepAwakeAsync`) combined with a full-screen black dimmed overlay (`Dim Screen` button). Because the screen stays logically awake, Android delivers the full ~50 Hz sensor stream continuously with minimal OLED/backlight power draw.

**Recommendation:** Test Mode A first for 10 minutes with the power button pressed. If the exported CSV shows fewer than ~35–40 rows/sec while locked, use **Mode B (Keep Screen On + Dimmed Overlay)** during drives and disable battery optimization for **RoadSafe** in Android Settings -> Apps -> RoadSafe -> Battery -> Unrestricted.

---

## 2. Physical Device Test Results (Fill In After Testing)

| Field | Test 1 (Mode A: Screen Locked) | Test 2 (Mode B: Keep Awake + Dimmed) |
|---|---|---|
| **Phone Model** | _e.g. Redmi Note 12 / Pixel 7_ | |
| **Android Version** | _e.g. Android 14_ | |
| **Vehicle Type** | _Car / Two-wheeler_ | |
| **Mounting Method** | _Dashboard / Windshield / Handlebar mount_ | |
| **Screen-Off / Dimmed Sensor Hz** | _rows/sec from CSV_ | _rows/sec from CSV_ |
| **GPS Update Interval (ms)** | _avg delta between GPS changes_ | |
| **Survived 10 min locked? (Y/N)** | | |
| **Survived 20 min drive? (Y/N)** | | |
| **Battery Drop (%)** | _start % -> end %_ | _start % -> end %_ |
| **Notes / Vendor Quirks** | | |

---

## 3. Data Collection Protocol (For Phase 2 Tuning)

Record **3 drives** with the phone **firmly mounted** on a holder (never loose on a seat or in a pocket). If possible, repeat for both **Car** and **Two-wheeler** (select the matching vehicle toggle in Sensor Lab before recording).

### Drive 1: Smooth Road Baseline (10 minutes)
- **Goal:** Measure normal road vibration noise across speeds so Phase 2 sets thresholds with `< 1` false positive per 5 km.
- **Steps:**
  1. Start monitoring, enable **Record data**, and enable **Keep screen on** (+ Dim if needed).
  2. Drive on a relatively smooth stretch (e.g. Avinashi Road) for ~10 minutes, varying speed between 20–60 km/h.
  3. Avoid tapping `MARK` unless you hit an unexpected pothole.
  4. Stop monitoring and **Export CSV** (name it `drive1_smooth_car.csv` or `drive1_smooth_2w.csv`).

### Drive 2: Known Potholes & Speed Breakers (10–15 minutes)
- **Goal:** Collect labelled ground-truth events for Phase 2 recall/precision evaluation.
- **Steps:**
  1. Have a **passenger** hold/tap the large **`MARK POTHOLE`** button (for safety, the driver must NOT touch the phone).
  2. Tap `MARK POTHOLE` right as the vehicle hits each pothole or speed breaker (within ±1–2 seconds).
  3. Stop monitoring and **Export CSV** (name it `drive2_hazards_car.csv` or `drive2_hazards_2w.csv`).

### Drive 3: Braking & Turning Test (5 minutes)
- **Goal:** Capture hard-braking and sharp-cornering signatures so Phase 2 rejection filters do not misclassify them as potholes.
- **Steps:**
  1. On an empty, safe stretch, perform 3–5 firm brakes (from ~40 km/h down to ~15 km/h) and 3–5 sharp left/right turns at 20–30 km/h.
  2. Do **not** tap `MARK` during these manoeuvres.
  3. Stop monitoring and **Export CSV** (name it `drive3_braking_turning.csv`).
