#!/usr/bin/env node
/**
 * Refresh ASTRO SIVAM brand + services from the official website.
 * Usage: npm run import:site
 */
import { initDb, closeDb, get } from '../db/index.js';
import { migrate, ensureAdminBootstrap, ensureMysqlDatabase } from '../db/migrate.js';
import { seedDatabase } from '../db/seed.js';
import { runSiteImport } from '../services/siteImport.js';

(async () => {
  await ensureMysqlDatabase();
  await initDb();
  await migrate({ silent: true });
  await seedDatabase({ quiet: true });
  await ensureAdminBootstrap();
  const brand = await get('SELECT website FROM brand_profile ORDER BY id LIMIT 1');
  const result = await runSiteImport({ mode: 'auto', siteUrl: brand?.website || 'https://astrosivam.com' });
  console.log(JSON.stringify(result.report, null, 2));
  await closeDb();
})().catch(async (err) => {
  console.error('[import] failed:', err.message);
  if (err.details) console.error(JSON.stringify(err.details, null, 2));
  const { closeDb } = await import('../db/index.js');
  await closeDb().catch(() => {});
  process.exit(1);
});
