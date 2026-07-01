// One-off Firestore seeder using firebase-admin.
//
// Usage:
//   1. Download a service-account key from Firebase Console
//      (Project settings → Service accounts → Generate new private key).
//   2. Save it as serviceAccount.json in the project root (git-ignored),
//      OR set GOOGLE_APPLICATION_CREDENTIALS to its path.
//   3. Run:  npm run seed
//
// This is optional — the app also offers a "Load starter drivers" button that
// seeds Firestore from the browser using the client SDK.

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import admin from 'firebase-admin';

// Import the shared seed dataset (ESM).
const { seedDrivers } = await import('../src/lib/data/seedDrivers.js');

async function main() {
  let credential;
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    credential = admin.credential.applicationDefault();
  } else if (existsSync('serviceAccount.json')) {
    const key = JSON.parse(await readFile('serviceAccount.json', 'utf8'));
    credential = admin.credential.cert(key);
  } else {
    console.error(
      'No credentials found. Set GOOGLE_APPLICATION_CREDENTIALS or add serviceAccount.json.'
    );
    process.exit(1);
  }

  admin.initializeApp({ credential });
  const db = admin.firestore();

  const existing = await db.collection('drivers').limit(1).get();
  if (!existing.empty) {
    console.log('drivers collection is not empty — skipping seed.');
    return;
  }

  const batch = db.batch();
  for (const d of seedDrivers) {
    const ref = db.collection('drivers').doc();
    batch.set(ref, { ...d, created_at: admin.firestore.FieldValue.serverTimestamp() });
  }
  await batch.commit();
  console.log(`Seeded ${seedDrivers.length} drivers.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
