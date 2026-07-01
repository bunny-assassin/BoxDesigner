# Speaker Enclosure Design Tool — Full Specification

## Project Overview

A web-based speaker enclosure design and planning tool. The primary goal is to fill a real gap in the Linux/open-source audio ecosystem: a modern, full-featured replacement for WinISD that runs in any browser, requires no installation, and can be self-hosted or deployed publicly.

**Target users:** DIY audio builders, hobbyists, speaker designers, makerspaces, audio education.

**Deployment model:** Self-hosted via Docker, or deployed to a cloud provider (Railway, Fly.io, Render, VPS). Single-URL access for all users.

---

## Tech Stack

### Frontend
- **Framework:** React 18 + Vite
- **Styling:** Tailwind CSS
- **Plotting:** Plotly.js (interactive frequency response, excursion, impedance curves)
- **3D Visualization:** Three.js (r158+) — real-time 3D box preview with orbit controls
- **Cut sheet diagrams:** SVG (generated server-side or client-side)
- **DXF export:** `dxf-writer` npm package (client-side)
- **PDF export:** `jsPDF` + `html2canvas`
- **State management:** Zustand (lightweight, no boilerplate)
- **Routing:** React Router v6

### Backend
- **Runtime:** Python 3.11+
- **Framework:** FastAPI
- **Database:** SQLite (via SQLAlchemy + Alembic for migrations) — upgradeable to PostgreSQL
- **Acoustic math:** NumPy + SciPy
- **DXF generation (server-side):** `ezdxf`
- **PDF generation:** `WeasyPrint` or `reportlab`
- **CORS:** FastAPI middleware
- **Auth (optional, Phase 2):** FastAPI-Users or simple JWT for saved projects

### DevOps
- **Containerization:** Docker + Docker Compose (frontend + backend + optional Caddy reverse proxy)
- **CI/CD:** GitHub Actions (lint, test, build image, push to registry)
- **Environment config:** `.env` files, Pydantic Settings

---

## Repository Structure

```
speaker-tool/
├── backend/
│   ├── main.py                  # FastAPI app entry point
│   ├── routers/
│   │   ├── drivers.py           # Driver CRUD endpoints
│   │   ├── simulation.py        # Acoustic modeling endpoints
│   │   ├── enclosure.py         # Box planning endpoints
│   │   └── export.py            # DXF / PDF / CSV export endpoints
│   ├── models/
│   │   ├── driver.py            # SQLAlchemy ORM model
│   │   ├── project.py           # Saved project model
│   │   └── schemas.py           # Pydantic request/response schemas
│   ├── acoustic/
│   │   ├── engine.py            # Core T/S math (sealed, vented, bandpass, PR)
│   │   ├── port.py              # Port length/velocity calculations
│   │   └── utils.py             # SPL, excursion, impedance helpers
│   ├── box/
│   │   ├── planner.py           # Space-constraint → panel dimension logic
│   │   ├── cutsheet.py          # SVG + DXF cut sheet generator
│   │   └── bracing.py           # Brace placement suggestions
│   ├── data/
│   │   └── seed_drivers.json    # Seed dataset of ~200 common drivers
│   ├── database.py              # SQLAlchemy setup
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── pages/
│   │   │   ├── DriverLibrary.jsx
│   │   │   ├── Simulation.jsx
│   │   │   ├── BoxPlanner.jsx
│   │   │   └── Export.jsx
│   │   ├── components/
│   │   │   ├── DriverForm.jsx
│   │   │   ├── DriverSearch.jsx
│   │   │   ├── EnclosureSelector.jsx
│   │   │   ├── PlotPanel.jsx
│   │   │   ├── PortCalc.jsx
│   │   │   ├── BoxPlanner3D.jsx      # Three.js component
│   │   │   ├── CutSheetViewer.jsx
│   │   │   └── ExportPanel.jsx
│   │   ├── store/
│   │   │   └── useProjectStore.js    # Zustand store
│   │   ├── api/
│   │   │   └── client.js             # Axios API wrappers
│   │   └── utils/
│   │       └── acousticHelpers.js    # Client-side unit conversions, formatting
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Database Schema

### `drivers` table
```sql
CREATE TABLE drivers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    manufacturer TEXT,
    size_inches REAL,           -- nominal diameter (6.5, 8, 10, 12, 15, 18)
    type        TEXT,           -- woofer | subwoofer | midwoofer | fullrange
    fs          REAL NOT NULL,  -- resonant frequency (Hz)
    qts         REAL NOT NULL,  -- total Q
    qes         REAL NOT NULL,  -- electrical Q
    qms         REAL NOT NULL,  -- mechanical Q
    vas         REAL NOT NULL,  -- equivalent air volume (liters)
    xmax        REAL NOT NULL,  -- max linear excursion (mm, one-way)
    re          REAL NOT NULL,  -- DC resistance (ohms)
    le          REAL,           -- voice coil inductance (mH)
    sd          REAL,           -- effective cone area (cm²)
    bl          REAL,           -- force factor (Tm)
    mms         REAL,           -- moving mass (grams)
    cms         REAL,           -- mechanical compliance (mm/N)
    rms         REAL,           -- mechanical resistance (Ns/m)
    pe          REAL,           -- rated power handling (watts)
    sensitivity REAL,           -- 1W/1m sensitivity (dB)
    impedance   REAL,           -- nominal impedance (ohms)
    notes       TEXT,
    source      TEXT,           -- manufacturer | user | community
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### `projects` table
```sql
CREATE TABLE projects (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    driver_id       INTEGER REFERENCES drivers(id),
    enclosure_type  TEXT,       -- sealed | vented | bandpass4 | bandpass6 | pr
    box_volume_net  REAL,       -- net internal volume (liters)
    port_diameter   REAL,       -- mm
    port_length     REAL,       -- mm
    port_count      INTEGER DEFAULT 1,
    fb              REAL,       -- tuning frequency (Hz)
    ext_width       REAL,       -- external dimensions (mm)
    ext_height      REAL,
    ext_depth       REAL,
    material_thickness REAL DEFAULT 18.0,  -- mm
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    config_json     TEXT        -- full JSON blob for all settings
);
```

---

## Acoustic Modeling Engine

### Thiele/Small Parameter Derivations

All calculations use SI units internally, converted to display units at the API boundary.

```python
# backend/acoustic/engine.py

import numpy as np
from scipy import signal

def compute_response(driver: dict, enclosure: dict, freq_range=(10, 1000), n_points=500):
    """
    Compute SPL, excursion, and impedance curves.
    Returns dict with arrays: freq, spl, excursion_mm, impedance
    """
    freqs = np.logspace(np.log10(freq_range[0]), np.log10(freq_range[1]), n_points)
    
    if enclosure["type"] == "sealed":
        return _sealed(driver, enclosure, freqs)
    elif enclosure["type"] == "vented":
        return _vented(driver, enclosure, freqs)
    elif enclosure["type"] == "bandpass4":
        return _bandpass_4th(driver, enclosure, freqs)
    elif enclosure["type"] == "bandpass6":
        return _bandpass_6th(driver, enclosure, freqs)
    elif enclosure["type"] == "pr":
        return _passive_radiator(driver, enclosure, freqs)
```

### Sealed Box Transfer Function

```python
def _sealed(driver, enc, freqs):
    """
    Second-order high-pass system.
    Qtc = total system Q in closed box
    Fc  = system resonance frequency
    """
    fs   = driver["fs"]
    qts  = driver["qts"]
    vas  = driver["vas"]   # liters
    sd   = driver["sd"]    # cm² → convert to m²
    bl   = driver["bl"]
    re   = driver["re"]
    mms  = driver["mms"]   # grams → kg
    xmax = driver["xmax"]  # mm → m
    pe   = enc.get("power_watts", 1.0)

    vb   = enc["volume_liters"]

    # alpha = Vas / Vb
    alpha = vas / vb
    # Qtc and Fc
    qtc = qts * np.sqrt(1 + alpha)
    fc  = fs  * np.sqrt(1 + alpha)

    # Normalized frequency
    s = 1j * freqs / fc
    # Transfer function H(s) = s² / (s² + s/Qtc + 1)
    H = s**2 / (s**2 + s / qtc + 1)
    
    # Reference SPL at 1W/1m
    spl_ref = driver.get("sensitivity", 85.0)
    spl = spl_ref + 20 * np.log10(np.abs(H) + 1e-12) + 10 * np.log10(pe)

    # Cone excursion (mm)
    sd_m2 = sd * 1e-4
    mms_kg = mms * 1e-3
    omega = 2 * np.pi * freqs
    # Displacement = F / (Mms * omega^2 * |H_disp|)
    force = bl * np.sqrt(pe / re)
    displacement = (force / (mms_kg * omega**2)) * np.abs(H) * 1000  # mm

    # Impedance (simplified)
    impedance = np.abs(re / (1 - H))

    return {
        "freq": freqs.tolist(),
        "spl": spl.tolist(),
        "excursion_mm": displacement.tolist(),
        "impedance": impedance.tolist(),
        "fc": fc,
        "qtc": qtc,
        "f3": _find_f3(freqs, spl),
    }
```

### Vented Box (Bass Reflex) Transfer Function

```python
def _vented(driver, enc, freqs):
    """
    Fourth-order vented alignment.
    Uses standard Thiele/Small vented box equations.
    fb = box tuning frequency
    """
    fs  = driver["fs"]
    qts = driver["qts"]
    qes = driver["qes"]
    vas = driver["vas"]
    vb  = enc["volume_liters"]
    fb  = enc["fb_hz"]  # tuning frequency
    pe  = enc.get("power_watts", 1.0)

    # Normalized frequencies
    h   = fb / fs
    alpha = vas / vb

    omega = 2 * np.pi * freqs
    s = 1j * freqs / fs

    # Fourth-order high-pass transfer function (simplified Thiele alignment)
    A = (1 / qts)
    B = (1 + alpha + h**2)
    C = (h**2 / qts) + (alpha * h**2 / (qts))  # simplification
    D = h**2

    denom = s**4 + A*s**3 + B*s**2 + C*s + D
    numer = s**4

    H = numer / denom
    spl_ref = driver.get("sensitivity", 85.0)
    spl = spl_ref + 20 * np.log10(np.abs(H) + 1e-12) + 10 * np.log10(pe)

    bl   = driver["bl"]
    re   = driver["re"]
    mms  = driver["mms"] * 1e-3
    sd   = driver["sd"]  * 1e-4
    force = bl * np.sqrt(pe / re)
    displacement = (force / (mms * (omega**2 + 1e-12))) * np.abs(H) * 1000

    return {
        "freq": freqs.tolist(),
        "spl": spl.tolist(),
        "excursion_mm": displacement.tolist(),
        "impedance": [driver["re"]] * len(freqs),  # placeholder
        "fb": fb,
        "f3": _find_f3(freqs, spl),
    }

def _find_f3(freqs, spl):
    """Find -3dB point relative to passband average."""
    spl_arr = np.array(spl)
    passband_ref = np.max(spl_arr)
    target = passband_ref - 3.0
    for i in range(len(freqs)):
        if spl_arr[i] >= target:
            return float(freqs[i])
    return None
```

---

### Complete Output Functions — Full WinISD Parity

Every curve the engine computes is derived from the same complex transfer function `H(jω)`. Phase, group delay, power limits, impedance, and port gain curves are all natural byproducts of the same math — they just require extracting different properties of the complex result. This section specifies every output function needed to reach full WinISD feature parity.

#### Organizing principle

The engine always computes a complex-valued `H` array (one value per frequency point). All output curves derive from this:

| Output | Derivation |
|--------|-----------|
| Transfer function magnitude | `20 * log10(abs(H))` |
| Transfer function phase | `degrees(angle(H))` — unwrapped |
| Group delay | `-d(unwrapped_phase_rad) / dω` |
| SPL | magnitude + sensitivity + 10·log10(power) |
| Maximum SPL | SPL computed at Xmax-limited power |
| Maximum power | Power at which excursion reaches Xmax, vs frequency |
| Cone excursion | displacement from force / (Mms · ω²) · |H| |
| Impedance magnitude | `abs(Z(jω))` |
| Impedance phase | `degrees(angle(Z(jω)))` — unwrapped |
| Amplifier apparent load (VA) | `V_rms² / conj(Z)` → `abs(VA)` |
| Port air velocity (curve) | `Sd · Xmax · ω · |H_port(jω)| / Ap` at each frequency |
| Port gain (curve) | `20 * log10(abs(H_port / H_cone))` |
| PR excursion | separate transfer function for passive radiator displacement |
| EQ/filter curves | cascade filter H with enclosure H before extracting outputs |

```python
# backend/acoustic/outputs.py
#
# All functions take:
#   freqs  : np.ndarray of frequency points (Hz)
#   H      : np.ndarray of complex transfer function values (same length)
#   driver : dict of T/S parameters
#   enc    : dict of enclosure parameters
# and return np.ndarray (same length as freqs) unless noted.

import numpy as np


# ---------------------------------------------------------------------------
# Phase and group delay
# ---------------------------------------------------------------------------

def transfer_function_phase_deg(H: np.ndarray) -> np.ndarray:
    """
    Unwrapped phase of the transfer function in degrees.
    np.unwrap operates on radians, then convert.
    Unwrapping prevents discontinuous ±180° jumps across the plot.
    """
    phase_rad = np.unwrap(np.angle(H))
    return np.degrees(phase_rad)


def group_delay_ms(freqs: np.ndarray, H: np.ndarray) -> np.ndarray:
    """
    Group delay = -dφ/dω  (seconds), converted to milliseconds.
    Computed via numerical differentiation of the unwrapped phase.
    Uses np.gradient for central differences (more accurate than forward diff).
    """
    omega = 2 * np.pi * freqs
    phase_rad = np.unwrap(np.angle(H))
    gd_s = -np.gradient(phase_rad, omega)
    return gd_s * 1000  # ms


# ---------------------------------------------------------------------------
# Power and SPL limits
# ---------------------------------------------------------------------------

def spl_curve(freqs: np.ndarray, H: np.ndarray, driver: dict,
              power_watts: float) -> np.ndarray:
    """
    SPL at given input power. Reference: driver sensitivity at 1W/1m.
    """
    spl_ref = driver.get("sensitivity", 85.0)
    return spl_ref + 20 * np.log10(np.abs(H) + 1e-12) + 10 * np.log10(max(power_watts, 1e-6))


def xmax_limited_power(freqs: np.ndarray, H: np.ndarray, driver: dict) -> np.ndarray:
    """
    Maximum Power curve: the input power (watts) at which cone excursion
    reaches Xmax at each frequency. This is the instantaneous mechanical
    power limit — the amplifier must not exceed this at any given frequency.

    Derivation:
      excursion(f) = (Bl / Re) * sqrt(P) / (Mms * ω²) * |H(jω)| * Sd  [simplification]
      Solving for P when excursion = Xmax:
      P_max(f) = (Xmax * Mms * ω² / (Bl/sqrt(Re) * |H| * Sd))²

    Units: P_max in watts.
    """
    bl   = driver["bl"]
    re   = driver["re"]
    mms  = driver["mms"]  * 1e-3   # kg
    sd   = driver["sd"]   * 1e-4   # m²
    xmax = driver["xmax"] * 1e-3   # m

    omega = 2 * np.pi * freqs
    absH  = np.abs(H) + 1e-12

    # Force constant normalized by sqrt(Re)
    k = bl / np.sqrt(re)

    p_max = (xmax * mms * omega**2 / (k * absH)) ** 2
    # Also cap at rated Pe
    pe = driver.get("pe", 1000.0)
    return np.minimum(p_max, pe)


def maximum_spl(freqs: np.ndarray, H: np.ndarray, driver: dict) -> np.ndarray:
    """
    Maximum SPL curve: SPL when driven at the Xmax-limited power at each frequency.
    This is the highest acoustically linear SPL the system can produce.
    """
    p_max = xmax_limited_power(freqs, H, driver)
    spl_ref = driver.get("sensitivity", 85.0)
    return spl_ref + 20 * np.log10(np.abs(H) + 1e-12) + 10 * np.log10(p_max + 1e-12)


# ---------------------------------------------------------------------------
# Impedance
# ---------------------------------------------------------------------------

def impedance_curve(freqs: np.ndarray, driver: dict, enc: dict) -> np.ndarray:
    """
    Full impedance magnitude |Z(jω)| in ohms.

    For a vented box the impedance shows the classic double-hump around fb.
    Model: driver electrical impedance in series with motional impedance,
    modified by the enclosure back-pressure.

    Z(jω) = Re + jωLe + Zmot(jω)

    Zmot (motional impedance) = (Bl²) / (Rms + jωMms + 1/(jωCms) + Zrad + Zenc)

    For the enclosure back-pressure term (Zenc), a simplified model is used:
      Zenc = Bl² * α / (jω * Mms * (1 + α))   for sealed
           = (more complex for vented — see below)

    This is the standard small-signal model; it does not include voice coil
    thermal effects or large-signal nonlinearities.
    """
    re  = driver["re"]
    le  = driver.get("le", 0.5) * 1e-3   # H
    bl  = driver["bl"]
    mms = driver["mms"] * 1e-3            # kg
    cms = driver["cms"] * 1e-3            # m/N  (spec is in mm/N)
    rms = driver.get("rms", 1.0)          # Ns/m
    sd  = driver["sd"]  * 1e-4            # m²

    omega = 2 * np.pi * freqs
    s     = 1j * omega

    # Mechanical impedance of driver
    Zmech = rms + s * mms + 1 / (s * cms)

    # Enclosure stiffness adds to mechanical impedance
    if enc["type"] == "sealed":
        vb    = enc["volume_liters"] / 1000
        rho   = 1.18    # kg/m³
        c     = 343.0
        # Air spring stiffness: Kenc = rho * c² * Sd² / Vb
        k_enc = rho * c**2 * sd**2 / vb
        Zmech = Zmech + k_enc / (s + 1e-12)

    elif enc["type"] == "vented":
        # For vented, enclosure compliance and port mass interact.
        # Simplified: at fb the back-pressure is near zero (port unloads the driver).
        # Full model requires coupled equations — approximated here as a parallel
        # Helmholtz resonator modifying the effective back-pressure.
        vb = enc["volume_liters"] / 1000
        fb = enc.get("fb_hz", 35.0)
        wb = 2 * np.pi * fb
        rho = 1.18
        c   = 343.0
        k_enc = rho * c**2 * sd**2 / vb
        # The port provides a bypass path near wb; modeled as reducing k_enc near fb
        port_bypass = wb**2 / (s**2 + wb**2 + 1e-12)
        Zmech = Zmech + (k_enc / (s + 1e-12)) * (1 - port_bypass)

    # Motional impedance reflected to electrical side
    Zmot = bl**2 / Zmech

    # Total electrical impedance
    Z = re + s * le + Zmot

    return np.abs(Z)


def impedance_phase_deg(freqs: np.ndarray, driver: dict, enc: dict) -> np.ndarray:
    """
    Impedance phase in degrees (unwrapped).
    Uses the same model as impedance_curve() but returns angle(Z).
    """
    re  = driver["re"]
    le  = driver.get("le", 0.5) * 1e-3
    bl  = driver["bl"]
    mms = driver["mms"] * 1e-3
    cms = driver["cms"] * 1e-3
    rms = driver.get("rms", 1.0)
    sd  = driver["sd"]  * 1e-4

    omega = 2 * np.pi * freqs
    s     = 1j * omega

    Zmech = rms + s * mms + 1 / (s * cms)

    if enc["type"] == "sealed":
        vb    = enc["volume_liters"] / 1000
        k_enc = 1.18 * 343.0**2 * sd**2 / vb
        Zmech = Zmech + k_enc / (s + 1e-12)
    elif enc["type"] == "vented":
        vb    = enc["volume_liters"] / 1000
        fb    = enc.get("fb_hz", 35.0)
        wb    = 2 * np.pi * fb
        k_enc = 1.18 * 343.0**2 * sd**2 / vb
        port_bypass = wb**2 / (s**2 + wb**2 + 1e-12)
        Zmech = Zmech + (k_enc / (s + 1e-12)) * (1 - port_bypass)

    Zmot = bl**2 / Zmech
    Z    = re + s * le + Zmot
    return np.degrees(np.unwrap(np.angle(Z)))


# ---------------------------------------------------------------------------
# Amplifier apparent load power (VA)
# ---------------------------------------------------------------------------

def amplifier_va_curve(freqs: np.ndarray, driver: dict, enc: dict,
                        power_watts: float) -> np.ndarray:
    """
    Amplifier Apparent Load Power (VA) curve.

    A reactive (non-resistive) load draws more apparent power from the amplifier
    than the real power delivered. This matters for amplifier headroom and
    protection circuit design.

    VA(f) = |V(f)|² / |Z(f)|   where V is the voltage across the load.

    Given real input power P and impedance Z:
      V_rms = sqrt(P * |Z|)
      VA    = V_rms² / |Z| * |Z| / Re_part   (apparent vs real)

    Simplified: VA(f) = P * |Z(f)| / Re(f)
    where Re(f) is the real part of Z (resistive component).

    For most DIY purposes, VA ≈ P * |Z| / Re_dc gives a useful upper bound.
    """
    re_dc = driver["re"]
    Z_mag = impedance_curve(freqs, driver, enc)
    return power_watts * Z_mag / re_dc


# ---------------------------------------------------------------------------
# Port velocity and gain curves (vs frequency)
# ---------------------------------------------------------------------------

def port_velocity_curve(freqs: np.ndarray, H: np.ndarray, driver: dict,
                         enc: dict, port: dict, location: str = "rear") -> np.ndarray:
    """
    Port air velocity as a function of frequency (m/s).

    For a vented box, the port velocity is proportional to the volume velocity
    through the port. The port and driver share the same enclosure pressure, so:

      U_port(jω) = U_cone(jω) * H_port(jω)

    where H_port is the port's high-pass response relative to the cone.
    Near fb, most of the acoustic output comes from the port; below fb the port
    unloads and excursion rises sharply.

    v_port(f) = U_port(f) / Ap
              = Sd * Xmax_equiv(f) * ω * |H(jω)| / Ap

    location: "rear" | "front" | "intrachamber"
      - rear/front: standard external port velocity
      - intrachamber: port between chambers in a 6th-order bandpass
    """
    sd   = driver["sd"]   * 1e-4   # m²
    bl   = driver["bl"]
    re   = driver["re"]
    mms  = driver["mms"]  * 1e-3
    pe   = enc.get("power_watts", 1.0)

    shape = port.get("shape", "round")
    if shape == "round":
        from acoustic.port import _round_area_m2
        ap = _round_area_m2(port["diameter_mm"]) * port.get("num_ports", 1)
    else:
        from acoustic.port import _rect_area_m2
        ap = _rect_area_m2(port["width_mm"], port["height_mm"]) * port.get("num_ports", 1)

    omega = 2 * np.pi * freqs
    force = bl * np.sqrt(pe / re)
    # Cone displacement amplitude at each frequency
    x_cone = (force / (mms * omega**2 + 1e-12)) * np.abs(H)
    # Volume velocity through cone
    u_cone = x_cone * omega * sd
    # Port sees the same pressure; near fb port takes most of the flow
    # Port velocity = volume velocity / port area
    v_port = u_cone / ap
    return v_port


def port_gain_curve(freqs: np.ndarray, H: np.ndarray,
                    H_port: np.ndarray) -> np.ndarray:
    """
    Port gain vs frequency (dB): how much SPL the port contributes
    relative to the cone output at each frequency.

    Port gain = 20 * log10(|H_port| / |H_cone|)

    At fb, port gain ≈ 0 dB (port and cone contribute equally).
    Above fb, port gain rolls off (cone dominates).
    Below fb, port gain drops sharply as port unloads.

    H_port is the port's transfer function — for a simple vented box:
      H_port(jω) = (ω/ωb)² / H(jω)   (Helmholtz resonator bandpass)
    which can be approximated as:
      H_port ≈ s²/(s² + s/Qb + 1)  evaluated at the port tuning
    """
    return 20 * np.log10(np.abs(H_port) / (np.abs(H) + 1e-12) + 1e-12)


def compute_port_transfer_function(freqs: np.ndarray, enc: dict) -> np.ndarray:
    """
    Port-specific transfer function H_port(jω) for a vented enclosure.
    The port radiates as a bandpass centered at fb.

    H_port = s² / (s² + s*(ωb/Qb) + ωb²)   [simplified bandpass]

    where:
      ωb = 2π * fb   (tuning frequency)
      Qb = port Q ≈ 0.7 for typical alignments (or derived from geometry)
    """
    fb = enc.get("fb_hz", 35.0)
    qb = enc.get("port_q", 0.7)
    wb = 2 * np.pi * fb
    s  = 1j * 2 * np.pi * freqs
    return s**2 / (s**2 + s * (wb / qb) + wb**2)


# ---------------------------------------------------------------------------
# Passive Radiator (PR) outputs
# ---------------------------------------------------------------------------

def pr_transfer_function(freqs: np.ndarray, driver: dict, enc: dict) -> np.ndarray:
    """
    Transfer function of the passive radiator itself H_pr(jω).

    A passive radiator is mechanically analogous to a port but with a moving
    mass (Mmp) and compliance (Cmp) instead of an air column. It presents a
    bandpass response centered near the PR resonance frequency fp.

    The PR modifies the system transfer function in two ways:
      1. It loads the enclosure differently from a port (adds Mmp, Cmp, Rmp)
      2. Its own cone radiates acoustic output (add to total SPL)

    PR resonance: fp = 1 / (2π * sqrt(Mmp * Cmp))

    For the enclosure system, H_pr is the normalized displacement of the PR
    relative to the driver cone:

      H_pr(jω) = ωp² / (s² + s*(ωp/Qp) + ωp²)

    where ωp = 2π * fp and Qp is the PR mechanical Q.
    """
    mmp = enc.get("pr_mass_kg",   0.1)     # PR moving mass (kg)
    cmp = enc.get("pr_cms",       1e-3)    # PR compliance (m/N)
    rmp = enc.get("pr_rms",       1.0)     # PR mechanical resistance (Ns/m)

    fp  = 1 / (2 * np.pi * np.sqrt(mmp * cmp))
    qp  = (1 / rmp) * np.sqrt(mmp / cmp)
    wp  = 2 * np.pi * fp

    s = 1j * 2 * np.pi * freqs
    H_pr = wp**2 / (s**2 + s * (wp / qp) + wp**2)
    return H_pr


def pr_transfer_function_magnitude(freqs: np.ndarray, driver: dict, enc: dict) -> np.ndarray:
    """Transfer function magnitude of the PR (dB)."""
    H_pr = pr_transfer_function(freqs, driver, enc)
    return 20 * np.log10(np.abs(H_pr) + 1e-12)


def pr_transfer_function_phase(freqs: np.ndarray, driver: dict, enc: dict) -> np.ndarray:
    """Transfer function phase of the PR (degrees, unwrapped)."""
    H_pr = pr_transfer_function(freqs, driver, enc)
    return np.degrees(np.unwrap(np.angle(H_pr)))


def pr_cone_excursion(freqs: np.ndarray, H: np.ndarray, driver: dict,
                       enc: dict) -> np.ndarray:
    """
    Passive radiator cone excursion vs frequency (mm).

    PR displacement = driver cone displacement * |H_pr(jω)|
    Since the PR is driven by enclosure pressure, its excursion is proportional
    to the driver's volume velocity divided by the PR's mechanical impedance.

    Approximation: x_pr(f) ≈ x_cone(f) * |H_pr(jω)| * (Sd / Sp)

    where Sp is the PR effective radiating area (defaults to driver Sd if not specified).
    """
    H_pr = pr_transfer_function(freqs, driver, enc)
    sd   = driver["sd"]   * 1e-4
    sp   = enc.get("pr_sd_cm2", driver["sd"]) * 1e-4
    bl   = driver["bl"]
    re   = driver["re"]
    mms  = driver["mms"]  * 1e-3
    pe   = enc.get("power_watts", 1.0)

    omega = 2 * np.pi * freqs
    force = bl * np.sqrt(pe / re)
    x_cone = (force / (mms * omega**2 + 1e-12)) * np.abs(H)
    x_pr   = x_cone * np.abs(H_pr) * (sd / sp)
    return x_pr * 1000  # mm


# ---------------------------------------------------------------------------
# EQ / Filter modeling
# ---------------------------------------------------------------------------

"""
EQ and filter modeling allows the user to define one or more signal-chain
filters that are applied before the enclosure transfer function. This is
useful for modeling:
  - Subsonic (high-pass) filters to protect drivers below port tuning
  - Linkwitz transform (sealed box → extended low frequency)
  - Shelving EQ for baffle step compensation
  - Parametric EQ for response shaping
  - Crossover filters (Butterworth, Linkwitz-Riley, Bessel)

All filters are defined in the standard biquad (second-order IIR) form and
cascaded. The combined filter chain H_eq is then multiplied by the enclosure
H before deriving all output curves.

H_total(jω) = H_eq(jω) * H_enclosure(jω)
"""

from scipy import signal as scipy_signal

def biquad_response(freqs: np.ndarray, b: list, a: list) -> np.ndarray:
    """
    Evaluate a biquad filter (b, a coefficients) at given frequencies.
    Returns complex H(jω).
    """
    w = 2 * np.pi * freqs
    _, h = scipy_signal.freqs(b, a, worN=w)
    return h


def filter_chain_response(freqs: np.ndarray, filters: list) -> np.ndarray:
    """
    Cascade multiple filters and return combined complex H_eq(jω).

    filters: list of dicts, each with keys:
      type: "highpass" | "lowpass" | "peaking" | "highshelf" | "lowshelf" |
            "notch" | "linkwitz_transform" | "butterworth_hp" | "lr_hp"
      fc:   corner/center frequency (Hz)
      q:    Q factor (for peaking, notch, HP/LP)
      gain_db: boost/cut in dB (for peaking and shelf only)
      order: filter order (for Butterworth, LR)
      ... additional params for Linkwitz transform (f0, q0, fp, qp)

    Returns complex ndarray.
    """
    H_total = np.ones(len(freqs), dtype=complex)

    for filt in filters:
        ftype = filt["type"]
        fc    = filt.get("fc", 80.0)
        q     = filt.get("q", 0.707)
        gain  = filt.get("gain_db", 0.0)
        order = filt.get("order", 2)

        if ftype == "highpass":
            wc = 2 * np.pi * fc
            s  = 1j * 2 * np.pi * freqs
            H  = s**order / (s**order + wc**order)   # simplified nth order HP

        elif ftype == "lowpass":
            wc = 2 * np.pi * fc
            s  = 1j * 2 * np.pi * freqs
            H  = wc**order / (s**order + wc**order)

        elif ftype == "peaking":
            # Parametric EQ peak: analog biquad
            wc  = 2 * np.pi * fc
            A   = 10 ** (gain / 40)
            bw  = wc / q
            s   = 1j * 2 * np.pi * freqs
            H   = (s**2 + s * (bw * A) + wc**2) / (s**2 + s * (bw / A) + wc**2)

        elif ftype == "highshelf":
            wc = 2 * np.pi * fc
            A  = 10 ** (gain / 40)
            s  = 1j * 2 * np.pi * freqs
            H  = A * (s**2 + (np.sqrt(2*A) * wc) * s + A * wc**2) / \
                     (A * s**2 + (np.sqrt(2*A) * wc) * s + wc**2)

        elif ftype == "lowshelf":
            wc = 2 * np.pi * fc
            A  = 10 ** (gain / 40)
            s  = 1j * 2 * np.pi * freqs
            H  = A * (A * s**2 + (np.sqrt(2*A) * wc) * s + wc**2) / \
                     (s**2 + (np.sqrt(2*A) * wc) * s + A * wc**2)

        elif ftype == "linkwitz_transform":
            # Linkwitz Transform: maps (f0, Q0) sealed response to (fp, Qp) target
            # H_lt(s) = (s² + s·ω0/Q0 + ω0²) / (s² + s·ωp/Qp + ωp²)
            f0 = filt["f0"]; q0 = filt["q0"]
            fp = filt["fp"]; qp = filt["qp"]
            w0 = 2 * np.pi * f0
            wp = 2 * np.pi * fp
            s  = 1j * 2 * np.pi * freqs
            H  = (s**2 + s * (w0/q0) + w0**2) / (s**2 + s * (wp/qp) + wp**2)

        elif ftype in ("butterworth_hp", "lr_hp"):
            # Higher-order HP — use scipy for accuracy
            wn  = fc / (freqs[-1] / 2)   # normalize
            if ftype == "butterworth_hp":
                b_d, a_d = scipy_signal.butter(order, wn, btype="high")
            else:  # Linkwitz-Riley = Butterworth² (order must be even)
                half_order = order // 2
                b1, a1 = scipy_signal.butter(half_order, wn, btype="high")
                b_d = np.convolve(b1, b1)
                a_d = np.convolve(a1, a1)
            _, H = scipy_signal.freqz(b_d, a_d,
                                       worN=freqs,
                                       fs=freqs[-1] * 2)
        else:
            H = np.ones(len(freqs), dtype=complex)

        H_total *= H

    return H_total


def eq_filter_magnitude(freqs: np.ndarray, filters: list) -> np.ndarray:
    """EQ/filter chain transfer function magnitude (dB)."""
    H_eq = filter_chain_response(freqs, filters)
    return 20 * np.log10(np.abs(H_eq) + 1e-12)


def eq_filter_phase(freqs: np.ndarray, filters: list) -> np.ndarray:
    """EQ/filter chain transfer function phase (degrees, unwrapped)."""
    H_eq = filter_chain_response(freqs, filters)
    return np.degrees(np.unwrap(np.angle(H_eq)))


def eq_filter_group_delay(freqs: np.ndarray, filters: list) -> np.ndarray:
    """EQ/filter chain group delay (ms)."""
    H_eq = filter_chain_response(freqs, filters)
    return group_delay_ms(freqs, H_eq)
```

#### How these functions integrate into `compute_response()`

```python
# Updated compute_response() in engine.py

def compute_response(driver, enclosure, filters=None, freq_range=(10, 1000), n_points=500):
    from acoustic.outputs import (
        transfer_function_phase_deg, group_delay_ms,
        spl_curve, xmax_limited_power, maximum_spl,
        impedance_curve, impedance_phase_deg, amplifier_va_curve,
        port_velocity_curve, port_gain_curve, compute_port_transfer_function,
        pr_transfer_function_magnitude, pr_transfer_function_phase, pr_cone_excursion,
        eq_filter_magnitude, eq_filter_phase, eq_filter_group_delay,
        filter_chain_response,
    )

    freqs = np.logspace(np.log10(freq_range[0]), np.log10(freq_range[1]), n_points)

    # 1. Compute raw enclosure transfer function (complex)
    if enclosure["type"] == "sealed":
        result_raw = _sealed(driver, enclosure, freqs)
    elif enclosure["type"] == "vented":
        result_raw = _vented(driver, enclosure, freqs)
    elif enclosure["type"] == "pr":
        result_raw = _passive_radiator(driver, enclosure, freqs)
    # ... etc.

    H = result_raw["H_complex"]  # store complex H in all enclosure functions

    # 2. Apply EQ/filter chain if present
    H_eq = filter_chain_response(freqs, filters) if filters else np.ones(len(freqs), dtype=complex)
    H_total = H * H_eq

    power = enclosure.get("power_watts", 1.0)

    # 3. Derive all output curves
    output = {
        "freq": freqs.tolist(),

        # SPL
        "spl":          spl_curve(freqs, H_total, driver, power).tolist(),
        "spl_max":      maximum_spl(freqs, H_total, driver).tolist(),

        # Transfer function
        "tf_magnitude": (20 * np.log10(np.abs(H_total) + 1e-12)).tolist(),
        "tf_phase":     transfer_function_phase_deg(H_total).tolist(),

        # Group delay
        "group_delay_ms": group_delay_ms(freqs, H_total).tolist(),

        # Power limits
        "max_power_w":  xmax_limited_power(freqs, H_total, driver).tolist(),

        # Cone excursion
        "excursion_mm": result_raw["excursion_mm"],

        # Impedance
        "impedance":       impedance_curve(freqs, driver, enclosure).tolist(),
        "impedance_phase": impedance_phase_deg(freqs, driver, enclosure).tolist(),

        # Amplifier VA
        "amplifier_va": amplifier_va_curve(freqs, driver, enclosure, power).tolist(),

        # Scalar annotations
        "f3":  _find_f3(freqs, spl_curve(freqs, H_total, driver, power)),
        "f6":  _find_fn(freqs, spl_curve(freqs, H_total, driver, power), 6),
        "f10": _find_fn(freqs, spl_curve(freqs, H_total, driver, power), 10),
    }

    # 4. Port-specific curves (vented only)
    if enclosure["type"] == "vented" and "port" in enclosure:
        H_port = compute_port_transfer_function(freqs, enclosure)
        H_port_total = H_port * H_eq
        output["port_rear_velocity"]  = port_velocity_curve(freqs, H_total, driver, enclosure, enclosure["port"], "rear").tolist()
        output["port_rear_gain"]      = port_gain_curve(freqs, H_total, H_port_total).tolist()
        # Front port (if dual-port configuration)
        if enclosure.get("front_port"):
            output["port_front_velocity"] = port_velocity_curve(freqs, H_total, driver, enclosure, enclosure["front_port"], "front").tolist()
            output["port_front_gain"]     = port_gain_curve(freqs, H_total, H_port_total).tolist()

    # 5. Bandpass intrachamber port
    if enclosure["type"] in ("bandpass4", "bandpass6") and "intrachamber_port" in enclosure:
        output["intrachamber_velocity"] = port_velocity_curve(
            freqs, H_total, driver, enclosure, enclosure["intrachamber_port"], "intrachamber"
        ).tolist()

    # 6. PR-specific curves
    if enclosure["type"] == "pr":
        output["pr_tf_magnitude"] = pr_transfer_function_magnitude(freqs, driver, enclosure).tolist()
        output["pr_tf_phase"]     = pr_transfer_function_phase(freqs, driver, enclosure).tolist()
        output["pr_excursion_mm"] = pr_cone_excursion(freqs, H_total, driver, enclosure).tolist()

    # 7. EQ/Filter curves (shown separately on Filter tab)
    if filters:
        output["eq_tf_magnitude"]  = eq_filter_magnitude(freqs, filters).tolist()
        output["eq_tf_phase"]      = eq_filter_phase(freqs, filters).tolist()
        output["eq_group_delay_ms"] = eq_filter_group_delay(freqs, filters).tolist()

    return output
```

#### Updated Frontend Plot Tabs

Replace the original 4-tab plot panel with a full tabbed interface matching WinISD's output set:

| Tab | Curves shown | Notes |
|-----|-------------|-------|
| **SPL** | SPL, Maximum SPL | Two curves; max SPL uses Xmax-limited power |
| **Transfer function** | TF magnitude, TF phase | Dual Y-axis (dB left, degrees right) |
| **Group delay** | Group delay (ms) | Single curve |
| **Power** | Max power (W) | Log Y scale; annotate Pe limit as horizontal line |
| **Excursion** | Cone excursion (mm), Xmax limit | Red dashed Xmax line |
| **Impedance** | Impedance (Ω), Impedance phase (°) | Dual Y-axis |
| **Amplifier VA** | VA curve | Useful for Class A/AB amp headroom analysis |
| **Ports** | Rear velocity, Front velocity, Rear gain, Front gain | Only shown for vented/bandpass |
| **Passive radiator** | PR TF magnitude, PR TF phase, PR excursion | Only shown when PR enclosure selected |
| **EQ / Filters** | EQ TF magnitude, EQ TF phase, EQ group delay | Only shown when filters are configured |

#### EQ / Filter UI Panel

Add an **EQ / Filters** section to the simulation page sidebar, below the enclosure parameters:

- "Add filter" button → dropdown to choose filter type
- Filter types available:
  - High-pass (subsonic) — fc, order (1–4), shape (Butterworth / Linkwitz-Riley / Bessel)
  - Low-pass — same params
  - Parametric EQ peak/dip — fc, Q, gain (dB)
  - High shelf / Low shelf — fc, gain (dB)
  - Notch — fc, Q
  - Linkwitz Transform — f0, Q0 (current sealed box), fp, Qp (target response)
- Each filter shows as a removable "chip" with its key parameters displayed
- Multiple filters cascade in the order listed (drag to reorder)
- The EQ tab plots each filter individually AND the combined chain
- Linkwitz Transform is only enabled when enclosure type is Sealed

#### Updated API schema for `/api/simulate`

```json
{
  "driver_id": 42,
  "enclosure": {
    "type": "vented",
    "volume_liters": 60.0,
    "fb_hz": 35.0,
    "power_watts": 500,
    "port": {
      "shape": "rectangular",
      "width_mm": 120.0,
      "height_mm": 280.0,
      "length_mm": 318.4,
      "num_ports": 1
    },
    "front_port": null
  },
  "filters": [
    { "type": "highpass", "fc": 20.0, "order": 2 },
    { "type": "peaking",  "fc": 45.0, "q": 1.2, "gain_db": 3.0 }
  ],
  "freq_range": [10, 500],
  "n_points": 500
}
```

### Port Calculator

The port calculator supports two port shapes — **round** (tube) and **rectangular** (slot port). Both share the same underlying Helmholtz resonator tuning formula; they differ in how area is computed, what end correction factors apply, and how the geometry is specified.

Slot ports are commonly built using the box walls as one or two sides, which affects the end correction. The calculator handles all three slot configurations: free-standing (no shared walls), one shared wall, and two shared walls (L-shaped corner slot).

#### End Correction Factors

End correction accounts for the air mass that "loads" each open end of the port. For a round port, the correction is based on the radius. For a rectangular port, it uses the hydraulic radius (area / half-perimeter). The total effective length = physical length + end corrections for both ends.

| Port type | Both ends free | One end flanged/shared | Both ends shared |
|-----------|---------------|------------------------|-----------------|
| Round | `k = 2 × 0.732 × r` | `k = (0.732 + 0.307) × r` | `k = 2 × 0.307 × r` |
| Rectangular | `k = 2 × 0.732 × Rh` | `k = (0.732 + 0.307) × Rh` | `k = 2 × 0.307 × Rh` |

Where `Rh = area / (0.5 × perimeter)` is the hydraulic radius.

#### Solve Modes

The calculator supports four solve modes, covering the most common design workflows:

| Mode | Inputs | Solves for |
|------|--------|------------|
| `solve_length` | fb, Vb, port area (any shape) | Port physical length |
| `solve_fb` | Port geometry (all dims), Vb | Tuning frequency |
| `solve_area_round` | fb, Vb, target length | Required round port diameter (and count) |
| `solve_best_rect` | fb, Vb, box internal dims, constraints | Optimal slot port width × height × length using box walls |

```python
# backend/acoustic/port.py

import numpy as np
from dataclasses import dataclass
from typing import Literal, Optional

C_SOUND = 343.0          # m/s at ~20°C
CHUFFING_THRESHOLD_MS = 17.0   # m/s peak port air velocity limit
MIN_PORT_LENGTH_MM = 50.0      # ports shorter than this are impractical

# End correction coefficients
K_FLANGED  = 0.732   # flanged / wall-flush end
K_UNFLANGED = 0.307  # free (unflanged) end


@dataclass
class PortGeometry:
    """Unified port geometry result for both round and rectangular ports."""
    shape: Literal["round", "rectangular"]

    # Round port fields
    diameter_mm: Optional[float] = None

    # Rectangular port fields
    width_mm: Optional[float] = None
    height_mm: Optional[float] = None
    shared_walls: int = 0          # 0 = freestanding, 1 = one wall, 2 = corner (two walls)

    # Common fields (always populated)
    length_mm: float = 0.0
    area_cm2: float = 0.0
    hydraulic_radius_m: float = 0.0
    num_ports: int = 1
    fb_hz: float = 0.0
    peak_velocity_ms: float = 0.0
    chuffing_warning: bool = False
    chuffing_margin_ms: float = 0.0
    too_short: bool = False
    notes: list = None

    def __post_init__(self):
        if self.notes is None:
            self.notes = []


# ---------------------------------------------------------------------------
# Internal geometry helpers
# ---------------------------------------------------------------------------

def _round_area_m2(diameter_mm: float) -> float:
    r = (diameter_mm / 1000) / 2
    return np.pi * r**2

def _rect_area_m2(width_mm: float, height_mm: float) -> float:
    return (width_mm / 1000) * (height_mm / 1000)

def _round_hydraulic_radius(diameter_mm: float) -> float:
    """For a circle, Rh = r."""
    return (diameter_mm / 1000) / 2

def _rect_hydraulic_radius(width_mm: float, height_mm: float) -> float:
    """Rh = Area / (0.5 * perimeter) = (w*h) / (w+h)."""
    w = width_mm / 1000
    h = height_mm / 1000
    return (w * h) / (w + h)

def _end_correction_m(hydraulic_radius: float, shared_walls: int) -> float:
    """
    Total end correction in meters for both ends of the port.
    shared_walls: 0 = both ends free, 1 = one end wall-flush, 2 = both ends wall-flush
    """
    if shared_walls == 0:
        return 2 * K_UNFLANGED * hydraulic_radius
    elif shared_walls == 1:
        return (K_FLANGED + K_UNFLANGED) * hydraulic_radius
    else:  # 2
        return 2 * K_FLANGED * hydraulic_radius

def _physical_length_from_leff(leff_m: float, hydraulic_radius: float, shared_walls: int) -> float:
    """Convert effective length to physical length by subtracting end correction."""
    correction = _end_correction_m(hydraulic_radius, shared_walls)
    return max(leff_m - correction, MIN_PORT_LENGTH_MM / 1000)

def _leff_from_fb(fb_hz: float, vb_liters: float, area_m2_total: float) -> float:
    """Solve for effective port length from tuning frequency (Helmholtz)."""
    vb = vb_liters / 1000  # m³
    return (C_SOUND / (2 * np.pi * fb_hz))**2 * (area_m2_total / vb)

def _fb_from_leff(leff_m: float, vb_liters: float, area_m2_total: float) -> float:
    """Solve tuning frequency from effective length and area."""
    vb = vb_liters / 1000
    return (C_SOUND / (2 * np.pi)) * np.sqrt(area_m2_total / (vb * leff_m))

def _peak_velocity(sd_m2: float, xmax_m: float, fb_hz: float, area_m2_total: float) -> float:
    """
    Peak port air velocity at tuning frequency.
    v_peak = (Sd * Xmax * ωb) / Ap_total
    """
    omega_b = 2 * np.pi * fb_hz
    return (sd_m2 * xmax_m * omega_b) / area_m2_total


# ---------------------------------------------------------------------------
# Public API: solve functions
# ---------------------------------------------------------------------------

def solve_round_port_length(
    fb_hz: float,
    vb_liters: float,
    diameter_mm: float,
    num_ports: int = 1,
    shared_walls: int = 0,
    driver: dict = None,
    power_watts: float = None,
) -> PortGeometry:
    """
    Given tuning frequency and round port diameter, compute required port length.
    """
    area_each = _round_area_m2(diameter_mm)
    area_total = area_each * num_ports
    rh = _round_hydraulic_radius(diameter_mm)
    leff = _leff_from_fb(fb_hz, vb_liters, area_total)
    lp_m = _physical_length_from_leff(leff, rh, shared_walls)
    lp_mm = lp_m * 1000

    result = PortGeometry(
        shape="round",
        diameter_mm=diameter_mm,
        shared_walls=shared_walls,
        length_mm=round(lp_mm, 1),
        area_cm2=round(area_each * 1e4, 2),
        hydraulic_radius_m=rh,
        num_ports=num_ports,
        fb_hz=fb_hz,
        too_short=(lp_mm < MIN_PORT_LENGTH_MM),
    )

    if lp_mm < MIN_PORT_LENGTH_MM:
        result.notes.append(
            f"Port length {lp_mm:.0f}mm is impractically short. "
            "Increase diameter or reduce tuning frequency."
        )

    _attach_velocity(result, driver, power_watts, area_total, fb_hz)
    return result


def solve_rect_port_length(
    fb_hz: float,
    vb_liters: float,
    width_mm: float,
    height_mm: float,
    num_ports: int = 1,
    shared_walls: int = 0,
    driver: dict = None,
    power_watts: float = None,
) -> PortGeometry:
    """
    Given tuning frequency and rectangular port dimensions (W × H),
    compute required port length.

    shared_walls:
      0 = freestanding slot (own 4 walls)
      1 = one side is a box wall (common — port spans between top and bottom, 
          or front and back)
      2 = two sides are box walls (corner slot port)
    """
    area_each = _rect_area_m2(width_mm, height_mm)
    area_total = area_each * num_ports
    rh = _rect_hydraulic_radius(width_mm, height_mm)
    leff = _leff_from_fb(fb_hz, vb_liters, area_total)
    lp_m = _physical_length_from_leff(leff, rh, shared_walls)
    lp_mm = lp_m * 1000

    result = PortGeometry(
        shape="rectangular",
        width_mm=width_mm,
        height_mm=height_mm,
        shared_walls=shared_walls,
        length_mm=round(lp_mm, 1),
        area_cm2=round(area_each * 1e4, 2),
        hydraulic_radius_m=rh,
        num_ports=num_ports,
        fb_hz=fb_hz,
        too_short=(lp_mm < MIN_PORT_LENGTH_MM),
    )

    if lp_mm < MIN_PORT_LENGTH_MM:
        result.notes.append(
            f"Port length {lp_mm:.0f}mm is very short. "
            "Consider reducing port height or width to increase length."
        )

    _attach_velocity(result, driver, power_watts, area_total, fb_hz)
    return result


def solve_rect_port_from_area(
    fb_hz: float,
    vb_liters: float,
    area_cm2: float,
    aspect_ratio: float = 3.0,
    num_ports: int = 1,
    shared_walls: int = 0,
    driver: dict = None,
    power_watts: float = None,
) -> PortGeometry:
    """
    Given a target port area (cm²) and aspect ratio (W:H), solve for
    width, height, and required length. Useful when the builder knows
    the cross-section area they want but hasn't chosen dimensions yet.

    aspect_ratio: width / height (default 3.0 — typical slot port)
    """
    area_m2 = area_cm2 * 1e-4
    # W = sqrt(area * ratio), H = sqrt(area / ratio)
    height_m = np.sqrt(area_m2 / aspect_ratio)
    width_m  = area_m2 / height_m
    width_mm  = width_m  * 1000
    height_mm = height_m * 1000
    return solve_rect_port_length(
        fb_hz, vb_liters, width_mm, height_mm, num_ports, shared_walls, driver, power_watts
    )


def solve_best_rect_port(
    fb_hz: float,
    vb_liters: float,
    box_internal: dict,
    material_mm: float = 18.0,
    num_ports: int = 1,
    driver: dict = None,
    power_watts: float = None,
) -> PortGeometry:
    """
    Auto-solve for the best slot port dimensions given the box internal dimensions.

    Strategy:
      - Port height = full internal box height (uses top and bottom panels as walls,
        so shared_walls=2). This is the most common subwoofer slot port configuration.
      - Port width is iterated to find the widest port that still achieves a physical
        length that fits within the box depth (with 50mm clearance for the folded path).
      - If a single straight port won't fit, flag it and suggest a folded/slot port layout.

    box_internal = {"width": mm, "height": mm, "depth": mm}
    """
    int_w = box_internal["width"]
    int_h = box_internal["height"]
    int_d = box_internal["depth"]

    # Maximum usable port length inside the box (straight run, minus divider panel thickness)
    max_length_mm = int_d - material_mm - 50  # 50mm clearance at the closed end

    shared_walls = 2   # top + bottom of box = two shared walls
    rh_cache = {}

    best: Optional[PortGeometry] = None

    # Sweep port width from 50mm up to (int_w - 100mm clearance) in 5mm steps
    for pw_mm in np.arange(50, int_w - 100, 5):
        ph_mm = int_h  # full internal height
        area_each = _rect_area_m2(pw_mm, ph_mm)
        area_total = area_each * num_ports
        rh = _rect_hydraulic_radius(pw_mm, ph_mm)
        leff = _leff_from_fb(fb_hz, vb_liters, area_total)
        lp_m = _physical_length_from_leff(leff, rh, shared_walls)
        lp_mm = lp_m * 1000

        if lp_mm < MIN_PORT_LENGTH_MM:
            continue  # port too short — area too large, keep narrowing

        if lp_mm <= max_length_mm:
            # This width fits! Keep the largest width that still fits.
            vel = _peak_velocity(
                driver["sd"] * 1e-4 if driver else 1e-2,
                driver["xmax"] * 1e-3 if driver else 0.02,
                fb_hz, area_total
            ) if driver else 0.0

            candidate = PortGeometry(
                shape="rectangular",
                width_mm=round(pw_mm, 1),
                height_mm=round(ph_mm, 1),
                shared_walls=shared_walls,
                length_mm=round(lp_mm, 1),
                area_cm2=round(area_each * 1e4, 2),
                hydraulic_radius_m=rh,
                num_ports=num_ports,
                fb_hz=fb_hz,
                peak_velocity_ms=round(vel, 2),
                chuffing_warning=(vel > CHUFFING_THRESHOLD_MS),
                chuffing_margin_ms=round(CHUFFING_THRESHOLD_MS - vel, 2),
            )
            best = candidate
            # Don't break — continue sweeping for wider port that still fits

    if best is None:
        # No single straight port fits — suggest folded slot
        # Fall back to a reasonable fixed width and report the required length
        pw_mm = int_w * 0.4
        ph_mm = int_h
        fallback = solve_rect_port_length(
            fb_hz, vb_liters, pw_mm, ph_mm, num_ports, shared_walls, driver, power_watts
        )
        fallback.notes.append(
            f"Required port length ({fallback.length_mm:.0f}mm) exceeds available box depth "
            f"({max_length_mm:.0f}mm). A folded slot port or L-shaped port path is needed. "
            "Add a port divider panel inside the box to fold the port back on itself."
        )
        return fallback

    _attach_velocity(best, driver, power_watts,
                     _rect_area_m2(best.width_mm, best.height_mm) * num_ports, fb_hz)
    best.notes.append(
        f"Slot port uses box top and bottom panels as walls (shared_walls=2). "
        f"Internal port divider panel: {best.width_mm:.0f}mm wide × {int_h:.0f}mm tall × "
        f"{material_mm:.0f}mm thick."
    )
    return best


def solve_fb_from_port(
    vb_liters: float,
    port_geometry: dict,
    num_ports: int = 1,
    shared_walls: int = 0,
) -> float:
    """
    Given a fully defined port (shape + all dimensions including length),
    back-calculate the actual tuning frequency. Useful for verifying
    an existing box or checking after cutting.
    """
    shape = port_geometry["shape"]
    lp_mm = port_geometry["length_mm"]

    if shape == "round":
        rh = _round_hydraulic_radius(port_geometry["diameter_mm"])
        area_total = _round_area_m2(port_geometry["diameter_mm"]) * num_ports
    else:
        rh = _rect_hydraulic_radius(port_geometry["width_mm"], port_geometry["height_mm"])
        area_total = _rect_area_m2(port_geometry["width_mm"], port_geometry["height_mm"]) * num_ports

    correction = _end_correction_m(rh, shared_walls)
    leff_m = (lp_mm / 1000) + correction
    return round(_fb_from_leff(leff_m, vb_liters, area_total), 2)


# ---------------------------------------------------------------------------
# Shared helper
# ---------------------------------------------------------------------------

def _attach_velocity(result: PortGeometry, driver, power_watts, area_total_m2, fb_hz):
    if driver is None:
        return
    sd   = driver["sd"]   * 1e-4
    xmax = driver["xmax"] * 1e-3
    vel  = _peak_velocity(sd, xmax, fb_hz, area_total_m2)
    result.peak_velocity_ms   = round(vel, 2)
    result.chuffing_warning   = vel > CHUFFING_THRESHOLD_MS
    result.chuffing_margin_ms = round(CHUFFING_THRESHOLD_MS - vel, 2)
    if result.chuffing_warning:
        result.notes.append(
            f"Peak port velocity {vel:.1f} m/s exceeds chuffing threshold "
            f"({CHUFFING_THRESHOLD_MS} m/s). Increase port area or reduce power."
        )
```

#### Port Calculator UI — Frontend Component (`PortCalc.jsx`)

The port calculator UI presents as a panel in the Simulation page sidebar. It has three top-level tabs: **Round**, **Rectangular**, and **Best fit**.

**Round tab:**
- Inputs: diameter (mm), number of ports, end condition (both free / one wall / both walls)
- Solve mode toggle: solve for **length** | solve for **diameter** (given target length) | solve for **tuning frequency** (given full geometry)
- Output: port length (mm), effective length (mm), area (cm²), velocity (m/s) with color indicator

**Rectangular tab:**
- Shape input mode toggle:
  - **Width × Height** — enter both dimensions directly
  - **Area + aspect ratio** — enter target area (cm²) and W:H ratio, computes W and H
- Inputs: port width (mm), port height (mm), number of ports
- Shared walls selector (radio buttons with visual diagram):
  - ⬜ Freestanding — port is a separate tube with 4 own walls
  - ▦ One wall shared — port opens flush into one box panel
  - ▩ Two walls shared (corner slot) — port uses two box panels
- Solve mode toggle: solve for **length** | solve for **width** (given height + target length) | solve for **tuning frequency**
- Output: port length (mm), area (cm²), velocity (m/s), divider panel dimensions

**Best fit tab:**
- Pulls box internal dimensions automatically from the Box Planner (or manual entry)
- Single "Calculate" button
- Outputs the recommended slot port configuration with a summary card:
  - Recommended width × height × length
  - Whether a folded path is needed
  - Divider panel spec (dimensions + thickness)
  - Velocity status

All three tabs share a live **summary strip** at the bottom showing:
- Tuning frequency (Hz)
- Port area (cm²) vs. driver Sd ratio — a useful sanity check (port area should generally be ≥ 30–50% of Sd)
- Velocity gauge: green (< 12 m/s) → amber (12–17 m/s) → red (> 17 m/s)
- "Fits in box" indicator (green checkmark or red warning)

#### Port API Endpoints (additions to `/api/simulate`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/port/round` | Solve round port (length, diameter, or fb) |
| POST | `/api/port/rect` | Solve rectangular port (length, width, area, or fb) |
| POST | `/api/port/best-fit` | Auto-solve optimal slot port from box dimensions |
| POST | `/api/port/verify-fb` | Back-calculate tuning frequency from built port |

**`POST /api/port/rect` request body:**
```json
{
  "mode": "solve_length",
  "fb_hz": 35.0,
  "vb_liters": 60.0,
  "width_mm": 120.0,
  "height_mm": 280.0,
  "num_ports": 1,
  "shared_walls": 2,
  "driver_id": 42,
  "power_watts": 500
}
```

**Response:**
```json
{
  "shape": "rectangular",
  "width_mm": 120.0,
  "height_mm": 280.0,
  "length_mm": 318.4,
  "area_cm2": 336.0,
  "num_ports": 1,
  "shared_walls": 2,
  "fb_hz": 35.0,
  "peak_velocity_ms": 11.3,
  "chuffing_warning": false,
  "chuffing_margin_ms": 5.7,
  "too_short": false,
  "notes": [
    "Slot port uses box top and bottom panels as walls (shared_walls=2). Internal port divider panel: 120mm wide × 280mm tall × 18mm thick."
  ]
}
```

#### 3D Port Visualization in Three.js

When a rectangular port is defined, the Three.js box viewer renders it as a flat slot opening on the selected face, with a visible internal divider panel. The divider panel is rendered as a thin MDF-colored slab inside the box, positioned at the correct depth (`length_mm` from the port opening face). For folded ports, two divider panels are shown creating the folded channel. The slot opening on the baffle/rear face is rendered as a filled rectangle cutout (dark inset), visually distinguishable from the round driver cutout circle.

---

## Box Planner

### Space Constraint Solver

```python
# backend/box/planner.py

def solve_box(target_volume_liters: float, constraints: dict, material_mm: float = 18.0) -> dict:
    """
    Given a target net internal volume and optional max external dimensions,
    compute panel dimensions and report if the volume is achievable.

    constraints = {
        "max_width_mm":  optional float,
        "max_height_mm": optional float,
        "max_depth_mm":  optional float,
    }
    """
    t = material_mm

    max_w = constraints.get("max_width_mm")
    max_h = constraints.get("max_height_mm")
    max_d = constraints.get("max_depth_mm")

    # If all three constraints given, check if volume fits
    if max_w and max_h and max_d:
        int_w = max_w - 2 * t
        int_h = max_h - 2 * t
        int_d = max_d - 2 * t
        achievable_volume = (int_w * int_h * int_d) / 1_000_000  # liters
        if achievable_volume < target_volume_liters:
            return {
                "fits": False,
                "achievable_volume_liters": round(achievable_volume, 2),
                "message": f"Space too small. Max achievable volume is {achievable_volume:.1f}L, need {target_volume_liters:.1f}L."
            }
        # Use provided dimensions
        ext_w, ext_h, ext_d = max_w, max_h, max_d
    else:
        # No constraints: compute a "golden ratio" box shape
        ext_w, ext_h, ext_d = _golden_ratio_box(target_volume_liters, material_mm)

    int_w = ext_w - 2 * t
    int_h = ext_h - 2 * t
    int_d = ext_d - 2 * t
    net_volume = (int_w * int_h * int_d) / 1_000_000

    panels = _compute_panels(ext_w, ext_h, ext_d, t)
    bracing = _suggest_bracing(int_w, int_h, int_d)

    return {
        "fits": True,
        "net_volume_liters": round(net_volume, 2),
        "external": {"width": ext_w, "height": ext_h, "depth": ext_d},
        "internal": {"width": int_w, "height": int_h, "depth": int_d},
        "material_thickness_mm": t,
        "panels": panels,
        "bracing": bracing,
        "total_material_area_sqft": _total_area_sqft(panels),
    }

def _golden_ratio_box(volume_liters: float, t: float) -> tuple:
    """
    Produce a box with proportions roughly W:H:D = 0.618:1:0.618
    (wide golden ratio). Solves for internal dims then adds material.
    """
    v_cm3 = volume_liters * 1000
    # h = (V / 0.618^2)^(1/3)
    h = (v_cm3 / (0.618**2)) ** (1/3) * 10  # mm
    w = h * 0.618
    d = h * 0.618
    return (round(w + 2*t), round(h + 2*t), round(d + 2*t))

def _compute_panels(ext_w, ext_h, ext_d, t):
    """Return all 6 panels with label, quantity, width, height."""
    return [
        {"label": "Front / Baffle",  "qty": 1, "width": ext_w,       "height": ext_h,       "notes": "Cut driver cutout here"},
        {"label": "Back",            "qty": 1, "width": ext_w,       "height": ext_h,       "notes": "Terminal cup / port here"},
        {"label": "Top",             "qty": 1, "width": ext_w,       "height": ext_d,       "notes": ""},
        {"label": "Bottom",          "qty": 1, "width": ext_w,       "height": ext_d,       "notes": ""},
        {"label": "Left side",       "qty": 1, "width": ext_d - 2*t, "height": ext_h - 2*t, "notes": ""},
        {"label": "Right side",      "qty": 1, "width": ext_d - 2*t, "height": ext_h - 2*t, "notes": ""},
    ]

def _suggest_bracing(iw, ih, id_):
    """Suggest internal bracing if any dimension exceeds 300mm."""
    suggestions = []
    if iw > 300:
        suggestions.append({"plane": "horizontal", "position": "mid-width", "note": "Add horizontal brace at half-width to reduce panel resonance"})
    if ih > 400:
        suggestions.append({"plane": "vertical",   "position": "mid-height", "note": "Add vertical brace at half-height"})
    return suggestions

def _total_area_sqft(panels):
    total_mm2 = sum(p["qty"] * p["width"] * p["height"] for p in panels)
    return round(total_mm2 / 92903, 2)  # mm² to sq ft
```

---

## API Endpoints

### Drivers

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/drivers` | List all drivers (paginated, filterable) |
| GET | `/api/drivers/{id}` | Get single driver |
| POST | `/api/drivers` | Create driver |
| PUT | `/api/drivers/{id}` | Update driver |
| DELETE | `/api/drivers/{id}` | Delete driver |
| POST | `/api/drivers/import` | Bulk import from JSON/CSV |
| GET | `/api/drivers/search?q=&size=&type=` | Search drivers |

### Simulation

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/simulate` | Run acoustic simulation, returns curves |
| POST | `/api/simulate/compare` | Simulate multiple configs, overlay curves |
| GET | `/api/simulate/port-length` | Calculate port length |
| GET | `/api/simulate/port-velocity` | Calculate port air velocity |
| POST | `/api/simulate/optimal-volume` | Suggest optimal Vb for alignment |

**`POST /api/simulate` request body:**
```json
{
  "driver_id": 42,
  "enclosure": {
    "type": "vented",
    "volume_liters": 35.0,
    "fb_hz": 38.0,
    "port_diameter_mm": 75.0,
    "port_count": 1,
    "power_watts": 100
  },
  "freq_range": [10, 500],
  "n_points": 500
}
```

**Response:**
```json
{
  "freq": [...],
  "spl": [...],
  "excursion_mm": [...],
  "impedance": [...],
  "f3": 36.2,
  "f6": 30.1,
  "qtc": null,
  "fb": 38.0,
  "port_length_mm": 142.3,
  "port_velocity_ms": 14.8,
  "chuffing_warning": false
}
```

### Box Planner

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/box/plan` | Solve box from constraints |
| POST | `/api/box/cutsheet/svg` | Generate SVG cut sheet |
| POST | `/api/box/cutsheet/dxf` | Generate DXF cut sheet |

### Export

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/export/pdf` | Full project PDF report |
| POST | `/api/export/csv` | Frequency response CSV |
| POST | `/api/export/project` | Save/export project JSON |

---

## Frontend — Page Structure

### Page 1: Driver Library (`/drivers`)
- Search bar (name, manufacturer, size, type)
- Sortable table of drivers with key T/S params displayed
- "Add Driver" button → modal form with all T/S fields + validation
- "Import" button → accepts JSON or CSV
- Each row: "Use this driver" button → sets driver in project store and navigates to Simulation

### Page 2: Simulation (`/simulate`)
- **Left sidebar:**
  - Driver summary card (selected driver T/S params, read-only)
  - Enclosure type selector (Sealed / Vented / 4th-order BP / 6th-order BP / Passive Radiator)
  - Dynamic parameter inputs based on enclosure type:
    - *Sealed:* Volume (L), Target Qtc slider
    - *Vented:* Volume (L), Tuning frequency (Hz), Port diameter (mm), Port count
    - *Bandpass:* Front chamber, rear chamber, port params
    - *PR:* Volume, PR mass
  - Power input (watts)
  - "Suggest optimal Vb" button (calls API, fills volume)
  - "Add to comparison" button (overlay up to 4 curves)
- **Main panel:**
  - Tabbed plots: SPL | Excursion | Impedance | Group Delay
  - Plotly charts — interactive, hoverable, zoomable
  - Excursion chart shows Xmax limit as a red dashed line
  - Port velocity indicator with green/amber/red status
  - F3 / F6 / F10 annotated on SPL chart
  - Stats bar: Fc (or Fb), Qtc, F3, port length

### Page 3: Box Planner (`/planner`)
- **Left panel — Constraints form:**
  - Material thickness (mm) — default 18mm MDF
  - Space constraint inputs: max W × H × D (mm) — all optional
  - Target volume pulled from simulation (or manually entered)
  - Port placement: Front / Rear / Bottom
  - Calculate button
- **Center panel — Results:**
  - Panel cut list table (label, qty, width × height, notes)
  - Total sheet material needed (sq ft)
  - Bracing suggestions
  - Volume fit confirmation / warning
- **Right panel — 3D Preview:**
  - Three.js canvas — real-time 3D box
  - Orbit controls (drag to rotate, scroll to zoom)
  - Panels color-coded: front baffle (blue), sides (gray), top/bottom (light gray)
  - Port rendered as cylinder (front or rear)
  - Driver cutout circle on baffle
  - Toggle: show/hide internal bracing

### Page 4: Export (`/export`)
- Preview of full project summary
- Export buttons: PDF Report | SVG Cut Sheet | DXF File | CSV (curves) | Project JSON
- PDF report includes: driver specs, enclosure specs, all three plots, cut list, 3D render screenshot

---

## Three.js Box Visualizer

### Component: `BoxPlanner3D.jsx`

```jsx
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'

export default function BoxPlanner3D({ boxData }) {
  const mountRef = useRef(null)

  useEffect(() => {
    if (!boxData) return
    const { external: ext, material_thickness_mm: t } = boxData
    const W = ext.width  / 1000  // convert mm to meters for Three.js
    const H = ext.height / 1000
    const D = ext.depth  / 1000
    const T = t / 1000

    // Scene setup
    const scene    = new THREE.Scene()
    scene.background = new THREE.Color(0x1a1a2e)
    const camera   = new THREE.PerspectiveCamera(45, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.01, 100)
    camera.position.set(W * 2.5, H * 2, D * 2.5)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight)
    renderer.shadowMap.enabled = true
    mountRef.current.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.6))
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)
    dirLight.position.set(1, 2, 1)
    scene.add(dirLight)

    // Grid
    const grid = new THREE.GridHelper(2, 20, 0x333355, 0x222244)
    grid.position.y = -H / 2
    scene.add(grid)

    // Materials
    const mdfMat   = new THREE.MeshLambertMaterial({ color: 0xd4a574, transparent: true, opacity: 0.85 })
    const baffleMat = new THREE.MeshLambertMaterial({ color: 0x6699cc, transparent: true, opacity: 0.9 })
    const edgeMat  = new THREE.LineBasicMaterial({ color: 0x888888 })

    // Helper to add a panel
    const addPanel = (w, h, d, x, y, z, mat) => {
      const geo  = new THREE.BoxGeometry(w, h, d)
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(x, y, z)
      scene.add(mesh)
      // Wireframe edges
      const edges = new THREE.EdgesGeometry(geo)
      const line  = new THREE.LineSegments(edges, edgeMat)
      line.position.copy(mesh.position)
      scene.add(line)
    }

    // 6 panels
    addPanel(W, T, D,         0,  H/2 - T/2,  0,         mdfMat)  // top
    addPanel(W, T, D,         0, -H/2 + T/2,  0,         mdfMat)  // bottom
    addPanel(T, H - 2*T, D,  -W/2 + T/2, 0,  0,         mdfMat)  // left
    addPanel(T, H - 2*T, D,   W/2 - T/2, 0,  0,         mdfMat)  // right
    addPanel(W, H, T,          0,  0, -D/2 + T/2,        baffleMat) // front (baffle)
    addPanel(W, H, T,          0,  0,  D/2 - T/2,        mdfMat)  // rear

    // Driver cutout circle on baffle (approximated as cylinder)
    const driverRadius = W * 0.28  // approximate
    const cutoutGeo  = new THREE.CylinderGeometry(driverRadius, driverRadius, T * 1.1, 32)
    const cutoutMat  = new THREE.MeshLambertMaterial({ color: 0x222244, transparent: true, opacity: 0.6 })
    const cutout     = new THREE.Mesh(cutoutGeo, cutoutMat)
    cutout.rotation.x = Math.PI / 2
    cutout.position.set(0, 0, -D/2 + T/2)
    scene.add(cutout)

    // Port (if vented) — cylinder on rear panel
    if (boxData.port_diameter_mm) {
      const pR = (boxData.port_diameter_mm / 1000) / 2
      const pL = (boxData.port_length_mm || 0.15) / 1000
      const portGeo = new THREE.CylinderGeometry(pR, pR, pL + T, 24)
      const portMat = new THREE.MeshLambertMaterial({ color: 0x444466 })
      const port    = new THREE.Mesh(portGeo, portMat)
      port.rotation.x = Math.PI / 2
      port.position.set(W * 0.2, -H * 0.2, D / 2)
      scene.add(port)
    }

    // Animation loop
    let animId
    const animate = () => {
      animId = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    // Resize handler
    const onResize = () => {
      if (!mountRef.current) return
      camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight)
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement)
      }
    }
  }, [boxData])

  return <div ref={mountRef} style={{ width: '100%', height: '400px', borderRadius: '8px', overflow: 'hidden' }} />
}
```

### 3D Visualization Features
- Real-time update as user changes box dimensions
- Orbit controls: left-drag to rotate, right-drag to pan, scroll to zoom
- Front baffle highlighted in blue to distinguish orientation
- Driver cutout circle rendered on baffle
- Port rendered as protruding cylinder (position: rear by default, or front if selected)
- Internal bracing rendered as thin cross-panels (toggleable)
- "Screenshot" button captures canvas as PNG for PDF export
- Dimension labels overlaid using CSS3DRenderer or HTML overlays

---

## SVG Cut Sheet Generator

The cut sheet SVG is generated server-side via Python and served as a downloadable file.

```python
# backend/box/cutsheet.py

def generate_svg_cutsheet(panels: list, scale: float = 0.25) -> str:
    """
    Generate a labeled SVG cut sheet showing all panels to scale.
    Panels are arranged in rows with labels and dimensions annotated.
    """
    import xml.etree.ElementTree as ET
    
    MARGIN = 40
    GAP    = 20
    LABEL_H = 30
    
    # Sort panels by area descending
    sorted_panels = sorted(panels, key=lambda p: p["width"] * p["height"], reverse=True)
    
    # Simple row-packing: place panels left to right, wrap at 800px
    MAX_ROW_W = 800
    rows = []
    row = []
    row_w = MARGIN
    row_h = 0
    
    for p in sorted_panels:
        pw = p["width"] * scale
        ph = (p["height"] + LABEL_H) * scale
        if row_w + pw + GAP > MAX_ROW_W and row:
            rows.append((row, row_h))
            row = []
            row_w = MARGIN
            row_h = 0
        row.append((p, row_w, pw, ph))
        row_w += pw + GAP
        row_h = max(row_h, ph)
    if row:
        rows.append((row, row_h))
    
    # Compute total SVG height
    total_h = MARGIN + sum(rh + GAP for _, rh in rows) + MARGIN
    total_w = MAX_ROW_W + MARGIN
    
    svg = ET.Element("svg", {
        "xmlns": "http://www.w3.org/2000/svg",
        "width": str(total_w),
        "height": str(total_h),
        "viewBox": f"0 0 {total_w} {total_h}"
    })
    
    # Background
    ET.SubElement(svg, "rect", {"width": "100%", "height": "100%", "fill": "#f8f8f4"})
    
    y_cursor = MARGIN
    for row, row_h in rows:
        for (p, x, pw, ph) in row:
            # Panel rect
            ET.SubElement(svg, "rect", {
                "x": str(x), "y": str(y_cursor),
                "width": str(pw), "height": str(p["height"] * scale),
                "fill": "#d4a574", "stroke": "#555", "stroke-width": "1.5", "rx": "3"
            })
            # Label
            label_el = ET.SubElement(svg, "text", {
                "x": str(x + pw / 2),
                "y": str(y_cursor + p["height"] * scale + 18),
                "text-anchor": "middle",
                "font-family": "sans-serif",
                "font-size": "11",
                "fill": "#333"
            })
            label_el.text = f"{p['label']} — {p['width']:.0f} × {p['height']:.0f} mm"
        y_cursor += row_h + GAP
    
    return ET.tostring(svg, encoding="unicode")
```

---

## Deployment

### Docker Compose

```yaml
# docker-compose.yml
version: '3.9'

services:
  backend:
    build: ./backend
    environment:
      - DATABASE_URL=sqlite:///./data/speaker_tool.db
      - CORS_ORIGINS=http://localhost:3000,https://yourdomain.com
    volumes:
      - ./data:/app/data
    ports:
      - "8000:8000"
    restart: unless-stopped

  frontend:
    build: ./frontend
    environment:
      - VITE_API_BASE_URL=http://backend:8000
    ports:
      - "3000:80"
    depends_on:
      - backend
    restart: unless-stopped

  caddy:
    image: caddy:2-alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
    depends_on:
      - frontend
      - backend

volumes:
  caddy_data:
```

### Caddyfile (HTTPS auto-cert)

```
yourdomain.com {
    reverse_proxy /api/* backend:8000
    reverse_proxy /*    frontend:80
}
```

### Cloud Deployment Options

| Platform | Notes |
|----------|-------|
| **Railway** | Best DX — point at GitHub repo, auto-deploys both services, free tier available |
| **Fly.io** | Good for containerized apps, generous free tier, global edge |
| **Render** | Free tier for web services, easy Docker deploys |
| **DigitalOcean App Platform** | $5/mo droplet with Docker Compose works well |
| **Self-hosted VPS** | Any Ubuntu VPS — `docker compose up -d` and point DNS |

---

## Seed Driver Data

Include ~200 common drivers at launch. Suggested sources (all publicly available T/S specs):

- Dayton Audio (Parts Express catalog)
- SB Acoustics
- Peerless / Vifa
- Eminence (PA/pro audio)
- Tang Band
- Scanspeak (midrange lineup)

Format the seed file as `data/seed_drivers.json`:

```json
[
  {
    "name": "RS270-4",
    "manufacturer": "Dayton Audio",
    "size_inches": 10,
    "type": "subwoofer",
    "fs": 22.7,
    "qts": 0.358,
    "qes": 0.385,
    "qms": 5.64,
    "vas": 111.4,
    "xmax": 20.0,
    "re": 3.5,
    "le": 1.87,
    "sd": 370.0,
    "bl": 13.3,
    "mms": 157.0,
    "cms": 0.28,
    "rms": 3.97,
    "pe": 400,
    "sensitivity": 83.4,
    "impedance": 4,
    "source": "manufacturer"
  }
]
```

---

## Phase 2 Features (Post-Launch)

- **User accounts** — save and reload projects, share public project links
- **Community driver database contributions** — submit and vote on driver entries
- **Crossover calculator** — basic 1st/2nd/3rd order passive crossover component values
- **Baffle step compensation** — model and visualize baffle step loss and correction
- **Multi-driver systems** — D'Appolito arrays, line arrays
- **Room gain simulation** — approximate in-room response based on placement
- **Mobile-responsive layout** — touch-friendly 3D controls
- **REW integration** — import measured driver parameters from REW export

---

## Suggested Development Order

1. **Backend acoustic engine** — get the math right first, write unit tests against known-good WinISD outputs
2. **Driver database + API** — CRUD + seed data import
3. **Frontend simulation page** — wire up Plotly charts to the `/simulate` endpoint
4. **Box planner backend** — constraint solver + cut sheet generator
5. **Three.js 3D viewer** — box visualization component
6. **Export module** — PDF, DXF, CSV
7. **Docker + deployment** — Caddyfile, Compose, CI/CD
8. **Polish** — UI refinement, error handling, loading states, mobile layout

---

## Notes for the Coding Agent

- All acoustic math is in SI units internally. Convert at API boundary only.
- Validate T/S parameters on input — catch obviously wrong values (e.g., Qts > 2.0 is unusual and should warn, not block).
- The vented transfer function above is a simplified model. For higher accuracy, consider implementing the full Thiele/Small vented alignment with leakage losses (Ql = 7 is a common assumption).
- Three.js `OrbitControls` is imported from `three/examples/jsm/` — make sure this path resolves correctly in Vite config (`optimizeDeps.include` or aliasing may be needed).
- Do not use `localStorage` for project state — use Zustand in-memory during a session, and implement proper save-to-DB when Phase 2 auth is added.
- The port cylinder in Three.js should protrude outward from the rear panel (positive Z direction) to visually distinguish it from the box walls.
- For the cut sheet DXF, use `ezdxf` on the backend rather than a JS DXF library — the server-side version is more reliable for complex layouts.
