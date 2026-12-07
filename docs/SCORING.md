# RoadSafe Hazard Scoring & Crowd Validation

## 1. Spatial Clustering & Weighted Location
- Incoming events are matched to the closest non-rejected hazard of the same `hazard_type` within `cluster_radius_m` (default `15 m`) using PostGIS `ST_DWithin`.
- Hazard coordinates are recomputed as the inverse-variance weighted centroid of all attached reports:

$$
w_i = \frac{1}{\max(\text{accuracy}_i, 1)^2}, \quad
\text{loc} = \frac{\sum w_i \cdot \text{loc}_i}{\sum w_i}
$$

This pulls the pin toward high-accuracy GPS fixes and reduces noisy outliers.

---

## 2. Crowd Validation & Repeat-Gap Rule
- Reporters are tracked by `anon_id` only.
- A repeat report from the same `anon_id` counts as an additional **reporter-instance** only if at least `repeat_gap_minutes` (`60` min) has passed since their previous counted report.
- Status transitions:
  - `pending`: `1` reporter-instance
  - `likely`: `>= 2` reporter-instances
  - `confirmed`: `>= 3` reporter-instances **AND** at least `2` unique `anon_id`s (a single user can never confirm a hazard alone).

---

## 3. Confidence Score (`0` to `1`)
Weighted blend of 5 signals (`SCORING_WEIGHTS.confidence` in `backend/src/services/hazardScoring.ts`):

| Signal | Weight | Formula |
|---|---|---|
| Independent reporters | `0.40` | $1 - e^{-0.7(\text{instances} - 1)}$ |
| Spatial consistency | `0.20` | $\frac{1}{1 + \text{meanDist}_m / 10}$ |
| Magnitude consistency | `0.15` | $\frac{1}{1 + \text{CV}}$ where $\text{CV} = \sigma / \mu$ |
| Recency | `0.15` | $e^{-\text{ageDays} / 21}$ |
| Repeats over time | `0.10` | $\min(1, \text{repeatInstances} / 3)$ |

---

## 4. Severity Score (`0` to `1`)
Combines speed-normalised impact magnitude (`magnitude / (0.35 + 0.005 * speed)`), report count (`log10` scaled), repeat instances, and hazard-type weight (`pothole = 1.0`, `rough_surface = 0.75`, `speed_breaker = 0.55`, `other = 0.50`).

---

## 5. Possibly Repaired & Restoration
- If a `confirmed` hazard receives `>= repaired_passes` (`5`) distinct vehicle passes with `detected = false` at `speed_kmh >= min_speed_kmh` (`15`) **after** `last_detected_at`, its status transitions to `possibly_repaired` and confidence is halved.
- A new valid detection on a `possibly_repaired` hazard restores its crowd-validated status.
