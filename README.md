# One Calendar

**One Calendar** is an offline-first, cross-platform multi-calendar mobile application built with React Native and Expo (`io.github.onecalendar.app`). It brings together **English (Gregorian)**, **Nepali (Bikram Sambat)**, **Indian (Saka Samvat & Hindu Panchang)**, and **Chinese (Lunisolar & 24 Solar Terms)** calendars in a clean, minimal interface covering **`1970–2100 BS` (`~1913–2043 CE`)**.

---

## Features

- **Four Switchable Calendar Tabs:**
  - **English (Gregorian)** — Slate/Blue accent (`#2563EB` / `#60A5FA`)
  - **Nepali (Bikram Sambat)** — Crimson/Terracotta accent (`#C2410C` / `#FB923C`)
  - **Indian (Saka Samvat & Hindu Panchang)** — Saffron/Gold accent (`#B45309` / `#FBBF24`)
  - **Chinese (Lunisolar & 24 Solar Terms)** — Jade/Vermilion accent (`#047857` / `#34D399`; Solar Terms `#DC2626`)
- **Uncluttered Month Grid:** Displays one active calendar system per tab with subtle dot indicators for festivals, personal events, and solar terms.
- **Unified Day-Detail Sheet:** Tap any day to view equivalent dates across all four calendars, full Hindu Panchang timings (Tithi, Paksha, Nakshatra, Yoga, Karana, sunrise/sunset), filtered festivals and solar terms, `"Projected"` indicators where applicable, and personal events.
- **4-Way Date Converter:** Convert dates across English (Gregorian), Nepali (BS), Indian (Saka Samvat and Hindu Tithi lookup), and Chinese (Lunisolar) with one-tap jump to the calendar view.
- **Offline Personal Events & Recurring Reminders:** Store events locally (`expo-sqlite` on native, `localStorage` on web) with recurring schedules anchored to **Gregorian**, **Bikram Sambat**, **Chinese Lunar**, or **Hindu Tithi** dates, plus local offline notifications (`expo-notifications`, rolling 90-day schedule).
- **JSON Backup (Export & Import):** Schema-validated (`schemaVersion: 1`) JSON backup with **Merge** and **Replace** import modes—no account, cloud sync, or backend required.
- **Themes & Script Customization:** Light, Dark, and System themes; Sunday or Monday week start; per-culture festival toggles; and an optional **Native Script** toggle (off by default for English/transliterated display; when enabled, shows English alongside Devanagari and Simplified Hanzi).
- **Expo Go–Compatible:** Pure JavaScript/Expo SDK modules with zero custom native home-screen widgets or proprietary native SDKs.

---

## Calendar Conventions & Data Credits

All calendar conversions pivot through a canonical civil Gregorian date (`YYYY-MM-DD`) so device timezone or daylight-saving shifts never corrupt date boundaries.

| System | Span / Scope | Library / Method | License | Conventions & Notes |
| --- | --- | --- | --- | --- |
| **Nepali (Bikram Sambat)** | `1970–2100 BS` (`1913-04-13` – `2044-04-12 CE`) | [`ad-bs-converter`](https://www.npmjs.com/package/ad-bs-converter) (`1975–2100 BS`) + [`bikram-sambat`](https://www.npmjs.com/package/bikram-sambat) (`1970–1974 BS`) | `ISC` / `Apache-2.0` | Cross-verified against official Nepal Panchanga Nirnayak Samiti anchors (including 32-day months and `2081–2083 BS`). |
| **Indian (Saka Samvat)** | `1835–1966 Saka` | Built-in 1957 Government of India Reformed Calendar engine | `MIT` | `Chaitra 1` falls on March 21 in Gregorian leap years and March 22 otherwise. |
| **Indian (Hindu Panchang)** | Full supported span | [`astronomy-engine`](https://www.npmjs.com/package/astronomy-engine) (zero dependencies) | `MIT` | **Lahiri (Chitrapaksha)** ayanamsa, **Udaya-tithi** at local sunrise, **Purnimanta** (default) and **Amanta** conventions, Adhik Maas handling, and reference city presets (New Delhi `+05:30` default, Kathmandu `+05:45`, Mumbai `+05:30`, Beijing `+08:00`, or custom coordinates). |
| **Chinese (Lunisolar)** | Full supported span | [`lunar-typescript`](https://www.npmjs.com/package/lunar-typescript) (zero dependencies) | `MIT` | Aligned to **Beijing Standard Time (`UTC+8`)**; provides lunar months/days, leap months, Sexagenary cycle (`GanZhi`), Zodiac, major festivals, and all **24 Solar Terms**. |
| **Bundled Fonts** | Devanagari & Simplified Hanzi subsets | `Noto Sans Devanagari` & `Noto Sans SC` subsets | `SIL OFL 1.1` | ~190 KB combined subsets (`assets/fonts/`) paired with OS system sans fallbacks for user-entered text. |

### Projected Bikram Sambat Range (`~2084–2100 BS`)

Years **`2084–2100 BS`** lie beyond officially published Nepal Panchanga Nirnayak Samiti calendar tables. Month lengths and exact New Year dates in this range are **provisional** and may change once future official tables are published. Both the calendar UI and converter explicitly mark dates in `2084–2100 BS` with a **`Projected`** badge.

### Permissive License Policy

One Calendar strictly enforces a permissive open-source dependency policy (`MIT`, `ISC`, `Apache-2.0`, `BSD`, `0BSD`, `CC0-1.0`, `Unlicense`, plus `SIL OFL 1.1` strictly for bundled fonts). Copyleft and weak-copyleft packages (`GPL`, `AGPL`, `LGPL`, `MPL`, `SSPL`) are prohibited. Run `node scripts/license-audit.mjs` to audit all dependencies, fonts, and anonymity checks and regenerate `THIRD_PARTY_NOTICES.md`.

---

## Local Development & Expo Go

### Prerequisites

- **Node.js 22 LTS** (or Node.js 20+) and `npm`
- **Expo Go** on Android or iOS (optional, for instant device testing)

### Setup & Run

```bash
git clone <repository-url>
cd one-calendar
npm install
npx expo start
```

- Scan the terminal QR code with **Expo Go** on your phone, or press `w` to launch **Expo Web**.
- Run verification checks anytime:

```bash
npm run typecheck
npm test
node scripts/license-audit.mjs
```

---

## Building the `arm64-v8a` Android APK Locally (Windows)

You can build a compact single-ABI (`arm64-v8a`) release APK locally on Windows using a **portable JDK 17** and **Android SDK Command-Line Tools**—no Android Studio IDE or Android emulator is required.

### 1. Install Portable JDK 17 & Android SDK (`D:\Android`)

1. Download **Eclipse Temurin JDK 17** (`.zip` archive for Windows x64) and extract it to `D:\Android\jdk-17`.
2. Download **Android Command-Line Tools** (`commandlinetools-win-*_latest.zip`) and extract `cmdline-tools` into `D:\Android\sdk\cmdline-tools\latest` (so `sdkmanager.bat` sits at `D:\Android\sdk\cmdline-tools\latest\bin\sdkmanager.bat`).
3. Set environment variables in PowerShell for your session (or User Environment Variables):

```powershell
$env:JAVA_HOME = "D:\Android\jdk-17"
$env:ANDROID_HOME = "D:\Android\sdk"
$env:ANDROID_SDK_ROOT = "D:\Android\sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"
```

4. Accept SDK licenses and install build components (without any emulator or system images):

```powershell
sdkmanager.bat --sdk_root=D:\Android\sdk --licenses
sdkmanager.bat --sdk_root=D:\Android\sdk "platform-tools" "platforms;android-36" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
```

### 2. Prebuild & Compile `arm64-v8a` Release APK

```powershell
$env:CI = "1"
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```

The compiled APK is written to:

```text
android\app\build\outputs\apk\release\app-release.apk
```

Verify the APK package metadata and signature with `aapt2` and `apksigner`:

```powershell
D:\Android\sdk\build-tools\36.0.0\aapt2.exe dump badging android\app\build\outputs\apk\release\app-release.apk | Select-String "package:"
D:\Android\sdk\build-tools\36.0.0\apksigner.bat verify --verbose android\app\build\outputs\apk\release\app-release.apk
```

---

## Release Keystore Signing & GitHub Actions

### Generating a Release Keystore

Keep release keystores and passwords **outside** the repository (`.gitignore` excludes `*.keystore`, `*.jks`, and `.env*`):

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore one-calendar-release.keystore \
  -alias one-calendar \
  -keyalg RSA -keysize 2048 -validity 10000
```

### Local Release Signing

`plugins/withAndroidReleaseSigning.js` automatically configures Gradle `signingConfigs.release` when all four environment variables below are present, and falls back to `signingConfigs.debug` when any are unset:

```powershell
$env:ANDROID_KEYSTORE_PATH = "D:\Secrets\one-calendar-release.keystore"
$env:ANDROID_KEYSTORE_PASSWORD = "<keystore-password>"
$env:ANDROID_KEY_ALIAS = "one-calendar"
$env:ANDROID_KEY_PASSWORD = "<key-password>"
```

### GitHub Actions Automated Releases

The workflow at `.github/workflows/release-android.yml` triggers on version tags (`v*`) and manual `workflow_dispatch`. It runs `npm run typecheck`, `npm test`, and `node scripts/license-audit.mjs`, prebuilds Android, builds the `arm64-v8a` APK, verifies it with `aapt2` and `apksigner`, generates a `.sha256` checksum, and attaches both assets to the GitHub Release.

Configure these repository Secrets in GitHub (`Settings -> Secrets and variables -> Actions`) for release-key signing:

| Secret | Description |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.keystore` file (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("one-calendar-release.keystore"))` or `base64 -w 0`) |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias inside the keystore |
| `ANDROID_KEY_PASSWORD` | Private key password |

> **Fork & Local Fallback:** If these secrets are not configured (for example, on community forks), the workflow cleanly logs a notice and falls back to debug signing so CI builds still succeed.

---

## Installing the APK on Android

### Option 1: Install via ADB (USB Debugging)

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

### Option 2: Sideload Directly on Device

1. Download `one-calendar-v*-arm64-v8a.apk` (and optionally `.apk.sha256` to verify integrity) or transfer `app-release.apk` to your phone.
2. Open the `.apk` file from your Android file manager and allow **"Install unknown apps"** for that file manager if prompted.
3. Confirm installation. One Calendar works completely offline with no sign-in or network permissions required.

---

## License

Copyright (c) 2026 One Calendar Contributors.  
Released under the **MIT License** — see [`LICENSE`](./LICENSE) for details and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for third-party attributions.
