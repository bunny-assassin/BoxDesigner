# Speaker Enclosure Design Tool

A modern, browser-based speaker enclosure design and planning tool — an open-source
replacement for WinISD. Model drivers in sealed, vented, bandpass, and passive-radiator
enclosures, plan the box, and export build-ready cut sheets. No installation required.

Built with **Next.js**, **Recharts**, **Three.js**, **Zustand**, and **Firebase / Firestore**,
and designed to be hosted on **Firebase**. All acoustic math runs in pure JavaScript in the
browser — there is no Python backend.

## Features

- **Driver Library** — search, add, edit, and import drivers with full Thiele/Small
  parameters. Stored in Firestore (with an offline seed fallback).
- **Simulation** — SPL, max SPL, transfer-function magnitude & phase, group delay, max power,
  cone excursion, impedance magnitude & phase, amplifier VA, port velocity/gain, passive-radiator
  curves, and a cascadable EQ/filter chain (high/low-pass, Butterworth, Linkwitz-Riley, parametric,
  shelves, notch, Linkwitz transform). Overlay up to four configurations for comparison.
- **Port Calculator** — round, rectangular (slot), and best-fit solvers with end-correction
  handling, chuffing/velocity warnings, and a port-to-Sd sanity check.
- **Box Planner** — target-volume + space-constraint solver producing a full cut list, bracing
  suggestions, material estimate, and a live Three.js 3D preview.
- **Export** — PDF report, DXF & SVG cut sheets, frequency-response CSV, and portable project JSON.

## Tech stack

| Concern            | Original spec            | This implementation                     |
| ------------------ | ------------------------ | --------------------------------------- |
| Framework          | React 18 + Vite          | **Next.js 14 (App Router)**             |
| Plotting           | Plotly.js                | **Recharts**                            |
| 3D                 | Three.js                 | **Three.js via @react-three/fiber**     |
| Backend            | Python + FastAPI         | **Next.js API routes + pure-JS math**   |
| Acoustic math      | NumPy / SciPy            | **Custom JS complex-number library**    |
| Database           | SQLite / SQLAlchemy      | **Firestore**                           |
| DXF / PDF export   | ezdxf / WeasyPrint (py)  | **dxf-writer / jsPDF (client-side)**    |
| Hosting            | Docker / Compose         | **Firebase Hosting (web frameworks)**   |

## Getting started

```bash
npm install
cp .env.local.example .env.local   # fill in your Firebase web config (optional for local dev)
npm run dev                        # http://localhost:3000
```

Without Firebase configured (or with `NEXT_PUBLIC_USE_SEED_ONLY=true`), the app runs entirely
offline using a bundled seed driver set and an in-memory store for the session.

## Firebase setup

1. Create a Firebase project and a Web App; copy the config values into `.env.local`.
2. Enable **Firestore** (Native mode).
3. Deploy security rules and indexes:
   ```bash
   firebase deploy --only firestore
   ```
4. Seed the driver library either from the app ("Load starter drivers" button on the Driver
   Library page) or via the admin script:
   ```bash
   # requires serviceAccount.json in the project root, or GOOGLE_APPLICATION_CREDENTIALS
   npm run seed
   ```

## Deploying to Firebase

This project uses Firebase Hosting's web-framework support to deploy the Next.js app (SSR +
API routes) automatically:

```bash
npm install -g firebase-tools
firebase login
# set your project id in .firebaserc, then:
firebase experiments:enable webframeworks
firebase deploy
```

## Project structure

```
src/
├── app/                      # Next.js App Router pages + API routes
│   ├── drivers/              # Driver Library
│   ├── simulate/             # Simulation (Recharts)
│   ├── planner/              # Box Planner (Three.js)
│   ├── export/               # Export
│   └── api/                  # simulate / port / box compute endpoints
├── components/               # UI components (charts, 3D, forms, panels)
├── lib/
│   ├── acoustic/             # complex.js, engine.js, outputs.js, port.js, simulate.js
│   ├── box/                  # planner.js, cutsheet.js
│   ├── data/                 # seedDrivers.js
│   ├── firebase/             # client.js, drivers.js (Firestore access)
│   ├── export/               # exporters.js (PDF/DXF/SVG/CSV)
│   ├── api/                  # client.js (browser-facing API layer)
│   └── validation.js         # T/S parameter validation
├── store/                    # Zustand project store
scripts/seedFirestore.mjs     # optional admin seeder
```

## Notes

- All acoustic math is SI internally; conversions happen at the display/API boundary.
- The vented / bandpass / PR models are the simplified Thiele/Small alignments described in the
  spec — good for design work, not a substitute for measurement.
- T/S parameters are validated on entry: obviously unusual values (e.g. `Qts > 2.0`) warn rather
  than block.
- Project state is kept in memory during a session (Zustand); persistence is via explicit
  "Save project" to Firestore or project-JSON export.

## License

MIT.
