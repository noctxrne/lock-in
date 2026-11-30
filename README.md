# Lock-In ⏱️

> **The Autonomous, Offline-First Work Hour, Attendance, and Overtime Companion.**

Lock-In is a purpose-built React Native / Expo application engineered for professionals who want complete ownership and uncompromising mathematical accuracy over their work hours, breaks, leaves, and overtime.

Built on an **offline-first SQLite architecture**, Lock-In guarantees that all time tracking, attendance logs, notes, and audit records remain 100% private and stored locally on your device — free from third-party cloud trackers, telemetry, or remote dependencies.

---

## Table of Contents
- [Intentions & Design Philosophy](#intentions--design-philosophy)
- [Key Features](#key-features)
- [Architecture & Module Breakdown](#architecture--module-breakdown)
- [Deep Dive: Business Logic & Calculation Rules](#deep-dive-business-logic--calculation-rules)
  - [Primary Session Protocol](#1-primary-session-protocol)
  - [Morning & Afternoon Half-Day Leaves](#2-morning--afternoon-half-day-leaves)
  - [Late Arrival & Break Buffer Integration](#3-late-arrival--break-buffer-integration)
  - [Overtime Banking & Shortfall Offsetting](#4-overtime-banking--shortfall-offsetting)
  - [Work From Home (WFH) Credits](#5-work-from-home-wfh-credits)
  - [Leave Quotas, Usage, & Carry-Over](#6-leave-quotas-usage--carry-over)
- [Secret Features & Hidden Gestures](#secret-features--hidden-gestures)
- [Technology Stack](#technology-stack)
- [Getting Started & Local Setup](#getting-started--local-setup)
- [Building & Deployment (EAS)](#building--deployment-eas)
- [Verification & Quality Assurance](#verification--quality-assurance)

---

## Intentions & Design Philosophy

Workplace attendance software often prioritizes employer oversight while remaining opaque to employees. Timesheet discrepancies, ambiguous break penalties, and undocumented overtime calculations frequently create friction.

Lock-In was conceived with three foundational principles:
1. **Absolute User Privacy:** No external APIs, no remote database synchronization, and no analytics SDKs. All data resides in an encrypted, local SQLite database on your device.
2. **Immutable Auditability:** Every punch, break, edit, deletion, or manual override automatically appends an event record to an immutable audit trail, tracking previous values, new values, descriptions, and exact timestamps.
3. **Rigorous Mathematical Precision:** Work sessions, late arrivals, break thresholds, fractional leaves, and overtime banking follow deterministic formulas that eliminate guesswork.

---

## Key Features

- **Live Punch & Break Dashboard:** One-tap punch-in/punch-out and instant break toggling with real-time second-by-second updates.
- **Dynamic Break Buffer Visualization:** Visual segment bar showing late arrival penalties, break time consumed, remaining buffer, and overages at a glance.
- **Smart Target Punch-Out Estimator:** Toggleable countdown revealing the exact minute you can leave while meeting your daily required work quota (accounting for breaks).
- **Split Half-Day Leave Engine:** Dedicated support for **Morning Off** (expected start shifted to afternoon with late penalties recalibrated) and **Afternoon Off** (normal arrival, half-day duration).
- **Overtime Bank & Shortfall Offsetting:** Automatically accumulate positive overtime hours into a multi-year bank and use them to offset daily shortfalls.
- **Primary Session Selector:** Prevents double-counting when multiple sessions are logged on a single day.
- **Work From Home (WFH) Auto-Credit:** Credits full standard work hours for remote days when no physical punches are logged, while honoring actual punches when present.
- **Interactive Calendar & Comprehensive Reports:** Month-by-month and year-at-a-glance visualizations with present-day running totals, net balances, and leave breakdown cards.
- **Secret Data Backup Portal:** Full JSON export and two-way import (Merge or Replace modes) hidden behind a stealth interaction.
- **Adaptive Dark / Light Theming:** Clean, high-contrast user interface adhering to system or user-toggled theme tokens.

---

## Architecture & Module Breakdown

```
lock-in/
├── assets/                     # App icons, splash screens, and navigation tab icons
├── docs/                       # Logic regression matrix and design checklists
├── src/
│   ├── components/             # Reusable UI primitives (Buttons, Modals, Cards, Grids)
│   ├── context/                # AppContext & State Provider (global store & actions)
│   ├── db/                     # SQLite client, transactional schema, migrations & queries
│   ├── history-subviews/       # Calendar, Monthly List, and Annual Reports subviews
│   ├── hooks/                  # Custom React hooks (stats, settings, overtime bank)
│   ├── modals/                 # Overlay dialogs (create/edit session, notes, data transfer)
│   ├── screens/                # Root screens (Punch, History/Timeline, Audit, Settings)
│   ├── theme/                  # Design tokens (colors, typography, spacing, motion)
│   ├── types.ts                # Strict TypeScript domain definitions
│   └── utils/                  # Deterministic calculation engines, formatters, validators
├── app.json                    # Expo project configuration
├── eas.json                    # EAS Build profiles (preview, production)
└── tsconfig.json               # TypeScript compiler options
```

### Module Roles & Rationale:

* **`src/db/` (Persistence Layer):**
  Uses `expo-sqlite` with a custom `withTransaction` wrapper to guarantee ACID compliance. Split into domain modules:
  * `client.ts`: Connection pool, schema initialization, and transactional execution.
  * `schema.ts`: DDL definitions for sessions, breaks, audit logs, day notes, overtime offsets, and paid leave.
  * `sessions.ts`: Session metric computations, day summaries, and annual report aggregation.
  * `appData.ts`: Full backup serialization and deserialization engine.
  * `audit.ts`: Append-only audit logger.
* **`src/context/AppContext.tsx` (Reactive State Management):**
  A centralized React Context reducer that coordinates all asynchronous database operations, exposes action dispatchers, manages notification permissions, and coordinates live UI refreshes.
* **`src/utils/timeCalculations.ts` (Deterministic Calculation Engine):**
  Pure functions for computing gross work hours, break durations, late arrivals, shortfall, overtime, and required punch-out timestamps. Free from side-effects for effortless testability.
* **`src/utils/leaveUtils.ts` (Leave Accounting):**
  Centralizes leave categorization, visual badges, theme tints, and fractional quota deductions (e.g., `0.5` CL for half-days).
* **`src/utils/notifications.ts` (Local Notification Reminders):**
  Uses `expo-notifications` to schedule non-intrusive reminders before break buffers expire and to alert users when a session is auto-closed at the end of the workday.

---

## Deep Dive: Business Logic & Calculation Rules

### 1. Primary Session Protocol
When multiple sessions exist on a single date (e.g., morning work followed by an evening session):
* Exactly one session must be designated as **Primary** (`is_primary = 1`).
* **Only the Primary Session** contributes to daily shortfall, overtime, and monthly net balance.
* If multiple sessions exist without a primary, the date is marked as **`No Primary`**, triggering warning banners in the calendar and monthly summary until resolved.

### 2. Morning & Afternoon Half-Day Leaves
Lock-In explicitly separates half-day types to mirror real-world corporate policies:
* **Morning Off (`half_day_morning`):**
  * Expected arrival is shifted to the afternoon:
    $$\text{Expected Arrival} = \text{Work Start Time} + \frac{\text{Required Work Hours}}{2} + \frac{\text{Break Allowance}}{2}$$
  * Late arrival penalties only accrue if punching in *after* this shifted afternoon timestamp.
* **Afternoon Off (`half_day_afternoon`):**
  * Expected arrival remains normal morning start time (e.g., `09:00`).
  * Required punch-out estimator targets 4 hours of work + break time.
* **Shared Half-Day Rules:**
  * Required work hours are halved ($\text{Required Hours} / 2$).
  * Break allowance is halved ($\text{Break Allowance} / 2$).
  * Deducts exactly `0.5` from the annual Casual Leave quota.
  * Allows punching in (unlike full-day leaves, which block punch-in until cleared).

### 3. Late Arrival & Break Buffer Integration
Rather than penalizing late arrivals in isolation, Lock-In integrates late arrival directly into your daily break buffer:
1. **Late Arrival First:** Arriving 15 minutes late deducts 15 minutes from your allowed break pool for the day.
2. **Breaks Second:** Subsequent breaks draw from whatever remains of the break allowance.
3. **Over-Allowance Alert:** If cumulative late arrival + break duration exceeds total allowance, the progress bar turns red and displays the exact duration exceeded.

### 4. Overtime Banking & Shortfall Offsetting
* Every minute worked beyond standard daily hours in a primary session accumulates into an annual **Overtime Bank**.
* If a day suffers a shortfall (e.g., leaving early or arriving excessively late), users can open the **Apply Overtime** modal to offset the shortfall using accumulated overtime credits.
* Offsets are tracked in `overtime_offsets` with source year, target date, and seconds applied, automatically adjusting monthly net balances.

### 5. Work From Home (WFH) Credits
* Days marked as **WFH** receive full required work hour credit (e.g., 8 hours) with zero shortfall if no physical punch exists.
* If a session is punched on a WFH day, the WFH label is preserved, but the **actual logged session timings** govern calculations.

### 6. Leave Quotas, Usage, & Carry-Over
* Annual allowances for **Casual Leave (CL)** and **Sick Leave (SL)** are defined in Settings.
* The monthly leave indicator dynamically shows **Taken** (for past months) and **Remaining** (for current/future months).
* **Carry-Over Toggle:** When enabled, unused monthly leaves roll over into subsequent months within the same calendar year.
* **Conflict Warning:** If settings are reduced below the amount of leave already consumed, a warning banner alerts the user.

---

## Secret Features & Hidden Gestures

Lock-In contains subtle power-user utilities and gestures:

1. 🤫 **Hidden Data Transfer / Backup Portal:**
   * Navigate to **Settings** $\rightarrow$ scroll to the **Info** section.
   * **Tap the `(i)` info icon 5 times in rapid succession.**
   * A secret **Data Transfer Modal** appears, allowing you to:
     * **Export JSON:** Generates a standalone `lock-in-backup.json` file via the system share sheet.
     * **Import JSON:** Restore any backup file with your choice of **Merge** (non-destructive) or **Replace** (complete database overwrite).
2. ⚡ **Fast Month-Jump Picker:**
   * Instead of tapping previous/next arrows multiple times, **tap directly on the Month/Year header** in Timeline/History to open a full modal month selector.
3. 👆 **Gesture-Safe Horizontal Swipe Paging:**
   * In History view, swipe horizontally across empty areas to glide smoothly between **Calendar** and **Report** views.
   * *Safety Lock:* Swipe gestures are automatically suppressed when any bottom sheet, date picker, or modal is active to prevent accidental view switching.
4. 🕒 **One-Tap Required Punch-Out Reveal:**
   * On the Punch screen, tap *"Show required punch-out"* to view the precise dynamic target time when you have completed your day's quota.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Framework** | [React Native](https://reactnative.dev/) with [Expo](https://expo.dev/) (SDK 54) |
| **Language** | [TypeScript](https://www.typescriptlang.org/) (Strict mode) |
| **Storage & Persistence** | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) (Local SQLite with ACID transactions) |
| **Navigation** | [@react-navigation/bottom-tabs](https://reactnavigation.org/) |
| **Icons & Design** | [@expo/vector-icons](https://icons.expo.fyi/) (Feather), Custom Tab Art, Tokenized Color/Typography System |
| **Notifications** | [expo-notifications](https://docs.expo.dev/versions/latest/sdk/notifications/) |
| **Files & Sharing** | [expo-file-system](https://docs.expo.dev/versions/latest/sdk/filesystem/), [expo-sharing](https://docs.expo.dev/versions/latest/sdk/sharing/), [expo-document-picker](https://docs.expo.dev/versions/latest/sdk/document-picker/) |
| **Build & Tooling** | [EAS (Expo Application Services)](https://expo.dev/eas), [ESLint](https://eslint.org/) |

---

## Getting Started & Local Setup

### Prerequisites
* **Node.js:** v18 or v20+ (LTS recommended)
* **npm:** v9+
* **Expo Go App** (on physical device) OR **Android Studio / Xcode** (for native emulator execution)

### 1. Clone the Repository
```bash
git clone https://github.com/noctxrne/lock-in.git
cd lock-in
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Start the Development Server
```bash
npm start
```
* Press **`a`** to open in Android Emulator.
* Press **`i`** to open in iOS Simulator.
* Scan the displayed QR code using the **Expo Go** app on your physical mobile device.

---

## Building & Deployment (EAS)

Lock-In is configured for **EAS Build** (Expo Application Services).

### Build Android APK (Preview Profile)
To generate an installable standalone Android `.apk` file for testing:
```bash
npx eas build -p android --profile preview
```

### Build Android App Bundle (Production Profile)
To build an `.aab` for Google Play Store release:
```bash
npx eas build -p android --profile production
```

Configuration details and release channels are maintained in [eas.json](eas.json).

---

## Verification & Quality Assurance

To ensure code quality and prevent runtime regressions:

* **Typecheck:**
  ```bash
  npm run typecheck
  ```
* **Linting:**
  ```bash
  npm run lint
  ```
* **Logic Regression Checklist:**
  Before releasing or refactoring core calculations, refer to the regression verification checklist in [docs/logic-regression-matrix.md](docs/logic-regression-matrix.md).

---

## License

Private and proprietary. Designed and maintained by [Saketh Santhosh](https://github.com/noctxrne).
