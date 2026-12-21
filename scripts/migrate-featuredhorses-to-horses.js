// Dry run by default. See README.md for authentication and usage.
const admin = require('../functions/node_modules/firebase-admin');

async function migrate() {
  const args = process.argv.slice(2);
  const projectId = args.find(arg => arg.startsWith('--project='))?.slice(10);
  if (!projectId || args.some(arg => arg !== '--apply' && !arg.startsWith('--project='))) {
    throw new Error('Usage: node scripts/migrate-featuredhorses-to-horses.js --project=PROJECT_ID [--apply]');
  }
  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId });
  const db = admin.firestore();
  const legacy = await db.collection('featuredhorses').get();
  const targets = new Map();

  // Validate every reference before writing anything. Do not create partial horses.
  for (const entry of legacy.docs) {
    const data = entry.data();
    const id = data.horseId || data.id || data.horse || entry.id;
    if (typeof id !== 'string' || !id || id.includes('/')) {
      throw new Error(`Invalid horse reference in featuredhorses/${entry.id}`);
    }
    const ref = db.collection('horse').doc(id);
    const horse = await ref.get();
    if (!horse.exists) {
      throw new Error(`Missing horse/${id} referenced by featuredhorses/${entry.id}`);
    }
    if (horse.data().featured === undefined) {
      targets.set(id, ref);
    }
  }

  console.log(`${legacy.size} legacy entries; ${targets.size} horses to mark featured in ${projectId}.`);
  if (!args.includes('--apply')) {
    console.log('Dry run only. Add --apply to save the flags.');
    return;
  }

  for (const [id, ref] of targets) {
    // Preserve flags already set by an editor, including during the migration.
    await db.runTransaction(async transaction => {
      const horse = await transaction.get(ref);
      if (!horse.exists) throw new Error(`Horse ${id} was deleted during migration`);
      if (horse.data().featured === undefined) {
        transaction.update(ref, { featured: true, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      }
    });
  }
  console.log('Migration complete. Legacy documents have been retained.');
}

migrate().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
