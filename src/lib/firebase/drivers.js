// Firestore driver + project data access, with an offline seed fallback.
// When Firebase isn't configured, reads come from the bundled seed dataset
// and writes are kept in an in-memory store for the session.

import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { getDb, isFirebaseConfigured } from './client.js';
import { seedDrivers } from '../data/seedDrivers.js';

const DRIVERS = 'drivers';
const PROJECTS = 'projects';

// In-memory fallback store (used when Firestore is not configured).
let memoryDrivers = null;
let memoryProjects = [];
let memoryIdCounter = 1;

function seedMemory() {
  if (memoryDrivers) return;
  memoryDrivers = seedDrivers.map((d, i) => ({ id: `seed-${i + 1}`, ...d }));
}

// ---------------------------------------------------------------------------
// Drivers
// ---------------------------------------------------------------------------

export async function listDrivers() {
  const db = getDb();
  if (!db) {
    seedMemory();
    return [...memoryDrivers];
  }
  const q = query(collection(db, DRIVERS), orderBy('name'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getDriver(id) {
  const db = getDb();
  if (!db) {
    seedMemory();
    return memoryDrivers.find((d) => d.id === id) ?? null;
  }
  const snap = await getDoc(doc(db, DRIVERS, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function createDriver(data) {
  const db = getDb();
  const payload = { source: 'user', ...data };
  if (!db) {
    seedMemory();
    const rec = { id: `mem-${memoryIdCounter++}`, ...payload };
    memoryDrivers.push(rec);
    return rec;
  }
  const ref = await addDoc(collection(db, DRIVERS), {
    ...payload,
    created_at: serverTimestamp(),
  });
  return { id: ref.id, ...payload };
}

export async function updateDriver(id, data) {
  const db = getDb();
  if (!db) {
    seedMemory();
    const idx = memoryDrivers.findIndex((d) => d.id === id);
    if (idx >= 0) memoryDrivers[idx] = { ...memoryDrivers[idx], ...data };
    return memoryDrivers[idx];
  }
  await updateDoc(doc(db, DRIVERS, id), data);
  return { id, ...data };
}

export async function deleteDriver(id) {
  const db = getDb();
  if (!db) {
    seedMemory();
    memoryDrivers = memoryDrivers.filter((d) => d.id !== id);
    return { id };
  }
  await deleteDoc(doc(db, DRIVERS, id));
  return { id };
}

export async function importDrivers(records) {
  const results = [];
  for (const rec of records) {
    results.push(await createDriver(rec));
  }
  return results;
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export async function listProjects() {
  const db = getDb();
  if (!db) return [...memoryProjects];
  const snap = await getDocs(collection(db, PROJECTS));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function saveProject(project) {
  const db = getDb();
  const payload = { ...project, updated_at: isFirebaseConfigured() ? serverTimestamp() : Date.now() };
  if (!db) {
    if (project.id) {
      const idx = memoryProjects.findIndex((p) => p.id === project.id);
      if (idx >= 0) memoryProjects[idx] = { ...memoryProjects[idx], ...payload };
      return memoryProjects[idx];
    }
    const rec = { id: `proj-${memoryIdCounter++}`, ...payload, created_at: Date.now() };
    memoryProjects.push(rec);
    return rec;
  }
  if (project.id) {
    await setDoc(doc(db, PROJECTS, project.id), payload, { merge: true });
    return { ...project, ...payload };
  }
  const ref = await addDoc(collection(db, PROJECTS), {
    ...payload,
    created_at: serverTimestamp(),
  });
  return { id: ref.id, ...project };
}

export async function deleteProject(id) {
  const db = getDb();
  if (!db) {
    memoryProjects = memoryProjects.filter((p) => p.id !== id);
    return { id };
  }
  await deleteDoc(doc(db, PROJECTS, id));
  return { id };
}
