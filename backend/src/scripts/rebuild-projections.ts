// ClaimChain Backend - Projection Rebuild Script
// ===============================================
//
// Rebuilds all read models from the event store.
// Run with: npm run projection:rebuild
//
// This is useful for:
// - Fixing data inconsistencies
// - Applying projection logic changes retroactively
// - Disaster recovery

import { rebuildProjection } from '../projections/claim-projection.js';

async function rebuild() {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║              PROJECTION REBUILD STARTING                      ║');
  console.log('╠═══════════════════════════════════════════════════════════════╣');
  console.log('║  This will DELETE all read model data and rebuild from events ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  console.log('');

  const startTime = Date.now();

  const processedCount = await rebuildProjection();

  const duration = Date.now() - startTime;

  console.log('');
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║              PROJECTION REBUILD COMPLETE                      ║');
  console.log('╠═══════════════════════════════════════════════════════════════╣');
  console.log(`║  Events processed: ${String(processedCount).padEnd(10)}                            ║`);
  console.log(`║  Duration: ${String(duration + 'ms').padEnd(15)}                           ║`);
  console.log('╚═══════════════════════════════════════════════════════════════╝');
}

rebuild()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Rebuild failed:', error);
    process.exit(1);
  });
