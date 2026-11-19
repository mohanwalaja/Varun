/**
 * Website-importer tests.
 *
 * astrosivam.com cannot be reached from a sandbox (the TLS handshake is reset),
 * so the importer is exercised against a local server that serves a fixture
 * shaped like the live site's marketing pages. That proves the extraction —
 * cards, price labels, address, promotions — end to end, and keeps the
 * "no invented facts" contract honest without network access.
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME = fs.readFileSync(new URL('./fixtures/astrosivam-home.html', import.meta.url), 'utf8');

/** Serve the fixture; detail pages echo their slug so the importer's second pass is exercised. */
async function startSite() {
  const server = http.createServer((req, res) => {
    const slug = req.url.split('?')[0].replace(/^\//, '');
    if (!slug) {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(HOME);
    }
    if (!slug.includes('.') && slug.length < 40) {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(`<html><head><title>${slug}</title></head><body><h1>${slug.replace(/-/g, ' ')}</h1><p>Report prepared by the ASTRO SIVAM Vedic priest team.</p></body></html>`);
    }
    res.writeHead(404);
    return res.end('not found');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}

let harness;
async function boot() {
  if (harness) return harness;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astrosivam-import-'));
  process.env.SQLITE_FILE = path.join(dir, 'studio.sqlite');
  process.env.APP_SECRET = process.env.APP_SECRET || 'import-test-secret-value-32chars-min';
  const { migrate, ensureAdminBootstrap } = await import('../db/migrate.js');
  const { seedDatabase } = await import('../db/seed.js');
  await migrate({ silent: true });
  await seedDatabase({ quiet: true });
  await ensureAdminBootstrap();
  const { all, get } = await import('../db/index.js');
  const { runSiteImport } = await import('../services/siteImport.js');
  const site = await startSite();
  harness = { ...site, all, get, runSiteImport, dir };
  return harness;
}

test('the importer reads real cards, price phrases and the postal address', async () => {
  const { base, runSiteImport, all, get } = await boot();
  const result = await runSiteImport({ mode: 'auto', siteUrl: base });
  assert.ok(['success', 'partial'].includes(result.status), `unexpected status ${result.status}`);

  const services = await all('SELECT slug, name, price_label, features, service_url FROM services ORDER BY sort_order');
  const bySlug = new Map(services.map((s) => [s.slug, s]));

  // Prices are short phrases, never a paragraph of card copy.
  assert.equal(bySlug.get('birth-jathagam').price_label, 'from US$ 5');
  assert.equal(bySlug.get('marriage-compatibility').price_label, 'from US$ 5 (₹470)');
  assert.ok(!/Natal chart|View |Full natal/.test(bySlug.get('birth-jathagam').price_label), 'the card text leaked into the price');

  // Features come from the card list, in order.
  const birthFeatures = JSON.parse(bySlug.get('birth-jathagam').features);
  assert.ok(birthFeatures[0].includes('12 Vedic Bhavas'), `unexpected features: ${birthFeatures[0]}`);
  assert.equal(birthFeatures.length, 3, 'a card must not inherit the whole grid');

  // The official URL is preserved exactly.
  assert.equal(bySlug.get('birth-jathagam').service_url, 'https://astrosivam.com/birth-jathagam');

  // The postal address is the street block, without the e-mail glued on.
  const brand = await get('SELECT * FROM brand_profile LIMIT 1');
  assert.match(brand.address, /Thiruttani Thettu Street/);
  assert.match(brand.address, /PIN 632513/);
  assert.ok(!/@/.test(brand.address), `the e-mail leaked into the address: ${brand.address}`);
  assert.equal(brand.email, 'admin@astrosivam.com');
  assert.equal(brand.facebook_url, 'https://www.facebook.com/Astrosivamofficial');

  // A logo that cannot be downloaded is reported, never faked.
  assert.equal(result.report.logo.status, 'failed');
  assert.equal(brand.logo_path, null, 'no logo file may be invented');
});

test('re-importing the same site changes nothing it already knows', async () => {
  const { base, runSiteImport, all } = await boot();
  const before = await all('SELECT slug, price_label, features FROM services ORDER BY slug');
  const second = await runSiteImport({ mode: 'auto', siteUrl: base });
  const after = await all('SELECT slug, price_label, features FROM services ORDER BY slug');
  assert.deepEqual(after, before, 'a second import of the same site must be idempotent');
  assert.equal(second.report.services.created, 0);
});

test('an unreachable site leaves the catalogue byte-identical', async () => {
  const { runSiteImport, all } = await boot();
  const before = await all('SELECT slug, price_label, features FROM services ORDER BY slug');
  await assert.rejects(
    () => runSiteImport({ mode: 'auto', siteUrl: 'http://127.0.0.1:1/' }),
    (err) => /could not reach/i.test(err.message),
  );
  const after = await all('SELECT slug, price_label, features FROM services ORDER BY slug');
  assert.deepEqual(after, before);
});

// Closing the fixture server is what lets the test process exit; a plain
// test.after() would fire after the first test and break the rest.
after(() => harness?.server?.close());
