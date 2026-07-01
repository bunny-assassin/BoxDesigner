// Client-facing API layer used by the React pages.
//
// Acoustic/port/box math runs directly in the browser (pure JS, instant, no
// network round-trip) — this is the JS replacement for the Python backend.
// Driver/project persistence goes through Firestore (see firebase/drivers).

import { computeResponse, suggestOptimalVolume } from '@/lib/acoustic/simulate';
import {
  solveRoundPortLength,
  solveRectPortLength,
  solveRectPortFromArea,
  solveBestRectPort,
  solveFbFromPort,
} from '@/lib/acoustic/port';
import { solveBox } from '@/lib/box/planner';
import { generateSvgCutsheet } from '@/lib/box/cutsheet';

export {
  listDrivers,
  getDriver,
  createDriver,
  updateDriver,
  deleteDriver,
  importDrivers,
  listProjects,
  saveProject,
  deleteProject,
} from '@/lib/firebase/drivers';

export function simulate(driver, enclosure, filters, freqRange, nPoints) {
  return computeResponse(driver, enclosure, filters, freqRange, nPoints);
}

export function optimalVolume(driver, type, targetQtc) {
  return suggestOptimalVolume(driver, type, targetQtc);
}

export const port = {
  round: (args) => solveRoundPortLength(args),
  rect: (args) => solveRectPortLength(args),
  rectArea: (args) => solveRectPortFromArea(args),
  bestFit: (args) => solveBestRectPort(args),
  verifyFb: (args) => solveFbFromPort(args),
};

export function planBox(targetVolumeLiters, constraints, materialMm) {
  return solveBox(targetVolumeLiters, constraints, materialMm);
}

export function cutsheetSvg(panels, scale) {
  return generateSvgCutsheet(panels, scale);
}
