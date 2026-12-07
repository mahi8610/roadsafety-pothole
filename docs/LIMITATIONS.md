# Known Limitations & Mitigations

1. **GPS Horizontal Error (5–15 m):** Urban canyons and tree cover degrade GPS accuracy. Mitigation: inverse-variance weighting (`1 / accuracy^2`) pulls hazard pins toward the most accurate reports, and `accuracy > 25 m` reports are rejected.
2. **Phone Mounting & Position Effects:** Loose phones (pocket or seat) generate false positives. Mitigation: mandatory pre-journey safety checklist ("Phone is mounted securely") and orientation-independent 3D magnitude.
3. **Android Vendor Background Restrictions:** Xiaomi/MIUI, OnePlus, Realme, and Vivo throttle sensors when the screen is off. Mitigation: Mode B (`expo-keep-awake` + black dimmed overlay) and instructing users to disable battery optimization for RoadSafe.
4. **Small-Sample Crowd Validation:** Requiring 3 distinct reporters prevents false positives, but low-traffic side streets take longer to reach `confirmed`. Mitigation: `likely` (2 reporters) already triggers driver alerts.
5. **Privacy vs. Traceability Trade-off:** Because `hazard_reports` store `anon_id` instead of `user_id`, authorities cannot contact individual drivers for follow-up. This is intentional to protect driver location privacy.
