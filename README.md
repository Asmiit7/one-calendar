# One Calendar

Offline-first, cross-platform multi-calendar app built with **React Native (Expo)** (`io.github.onecalendar.app`). Unites **English (Gregorian)**, **Nepali (Bikram Sambat)**, **Indian (Saka Samvat & Hindu Panchang)**, and **Chinese (Lunisolar)** calendars across **`1970–2100 BS` (`~1913–2043 CE`)**.

---

## What It Does

- **One clean calendar at a time:** Compact switcher (`English ▾`) flips between English, Nepali, Indian, and Chinese without cramming four dates into every cell.
- **Unmistakable Today + fast navigation:** Inline `Today` bar in the active calendar, direct Month/Year jumper (`Dec 2026 ▾`), and keyboard shortcuts on web (`←`/`→`, `T`, `Esc`).
- **Desktop & mobile layouts:** Wide screens show readable festival/event labels inside a hairline grid with a live side-by-side day inspector; phones get a compact dot grid and safe-area bottom tab bar.
- **Unified Day Details:** Equivalent dates across all four calendars, full Hindu Panchang (Tithi, Paksha, Nakshatra, Yoga, Karana, sunrise/sunset), festivals, and solar terms.
- **4-Way Date Converter:** Convert between English, Nepali BS, Indian Saka / Hindu Tithi, and Chinese Lunisolar with one-tap jump to the calendar.
- **Offline Events, Reminders & Backup:** Store recurring events anchored to **any** of the four calendars (`expo-sqlite` / `localStorage`), rolling 90-day local notifications (`expo-notifications`), and schema-validated JSON export/import.
- **Global & Cultural Holidays:** Computes Nepali, Indian, Hindu astronomical (`Ekadashi`, `Purnima`, `Amavasya`, `Sankranti`), Chinese + 24 Solar Terms, and 25 Global/English holidays (incl. Easter, Good Friday, Mother's/Father's Day, World Water Day, Christmas, Boxing Day) — each toggleable in Settings.
- **Native Script Toggle & Themes:** Light, Dark, and System themes, Sunday/Monday week start, and optional Devanagari + Simplified Hanzi labels using tiny subsetted `SIL OFL 1.1` fonts (`~156 KB` total).

---

## Calendar Engines & Accuracy

| Calendar | Range | Engine / License | Notes |
| --- | --- | --- | --- |
| **Nepali (BS)** | `1970–2100 BS` | `ad-bs-converter` (`ISC`) + `bikram-sambat` (`Apache-2.0`) | Cross-checked against Nepal Panchanga anchors. **`2084–2100 BS` are marked `Projected`** beyond officially published tables. |
| **Indian (Saka)** | `1835–1966 Saka` | Built-in GoI 1957 algorithm (`MIT`) | `Chaitra 1` = Mar 21 (leap) / Mar 22 (common). |
| **Hindu Panchang** | Full span | `astronomy-engine` (`MIT`, zero deps) | Lahiri ayanamsa, Udaya-tithi at sunrise, Purnimanta (default) & Amanta, Adhik Maas, city presets + custom coordinates. |
| **Chinese (Lunisolar)** | Full span | `lunar-typescript` (`MIT`, zero deps) | Beijing `UTC+8`, leap months, GanZhi, Zodiac, and all 24 Solar Terms. |

All third-party dependencies are audited for permissive licenses only (`MIT`/`ISC`/`Apache-2.0`/`BSD`, plus `SIL OFL 1.1` for bundled fonts). See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).

---

## Quick Start

```bash
npm install
npx expo start        # Expo Go on phone (or press 'w' for web)
```

### Verify Locally

```bash
npm run typecheck     # TypeScript strict check
npm test              # Unit & UI tests (5 suites, 38 tests)
node scripts/license-audit.mjs
```

---

## Cloud Android APK Builds (GitHub Actions)

No Android Studio or local Gradle compile needed. Push a version tag (or run manually from **Actions → Build and Release Android APK**):

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
git tag v1.0.0
git push origin v1.0.0
```

[`.github/workflows/release-android.yml`](./.github/workflows/release-android.yml) automatically tests, audits, builds, verifies (`aapt2` + `apksigner`), and attaches **both** APKs (plus `.sha256` checksums) to **GitHub Releases**:

- `one-calendar-v1.0.0-arm64-v8a.apk` — compact build for modern Android phones
- `one-calendar-v1.0.0-universal.apk` — works on all Android architectures

> **Signing:** Add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` as GitHub Secrets for release signing. Without them, CI falls back cleanly to debug signing so forks build out of the box.

---

## License

MIT License — Copyright (c) 2026 One Calendar Contributors. See [`LICENSE`](./LICENSE).
