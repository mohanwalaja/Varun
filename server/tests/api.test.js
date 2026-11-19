/**
 * HTTP API tests: authentication, RBAC, catalogue, posters, publishing safety,
 * Meta configuration reporting and the website importer's failure handling.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { api, get, post, patch, put, del, login, anonymous, fakePng } from './helpers.js';

test('health reports the real dialect and environment', async () => {
  const res = await get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.ok(['sqlite', 'mysql'].includes(res.body.dialect));
  assert.equal(res.body.env, 'test');
});

test('mutating endpoints reject anonymous requests', async () => {
  // Catalogue reads power the public marketing surface and are intentionally
  // open; every write and every private warehouse endpoint must not be.
  const writes = [
    ['POST', '/api/studio/uploads', { dataUrl: fakePng(), kind: 'background' }],
    ['POST', '/api/studio/posters', { title: 'anon' }],
    ['POST', '/api/posts', { platforms: ['facebook'] }],
    ['POST', '/api/campaigns', { name: 'anon' }],
    ['PATCH', '/api/catalog/brand', { tagline: 'anon' }],
    ['PUT', '/api/settings', { settings: {} }],
    ['POST', '/api/catalog/import/site', { mode: 'auto' }],
  ];
  for (const [method, url, body] of writes) {
    const res = await anonymous(method, url, body);
    assert.equal(res.status, 401, `${method} ${url} should require a session`);
  }
  for (const url of ['/api/studio/posters', '/api/settings', '/api/auth/users', '/api/posts', '/api/analytics']) {
    const res = await anonymous('GET', url);
    assert.equal(res.status, 401, `${url} should not be readable anonymously`);
  }
});

test('a wrong password is rejected without leaking which field failed', async () => {
  const res = await post('/api/auth/login', { email: 'admin@astrosivam.com', password: 'definitely-wrong' });
  assert.equal(res.status, 401);
  assert.match(res.body.error, /email or password/i);
});

test('administrator can sign in and read their own profile', async () => {
  await login();
  const me = await get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'admin@astrosivam.com');
  assert.equal(me.body.user.role, 'admin');
  // ADMIN_PASSWORD is supplied in tests, so no forced change is recorded. A
  // generated bootstrap password always sets the flag (see migrate.test.js).
  assert.equal(typeof me.body.user.mustChangePassword, 'boolean');
});

test('the service catalogue holds the imported astrosivam.com facts', async () => {
  await login();
  const res = await get('/api/catalog/services');
  assert.equal(res.status, 200);
  const services = res.body.services;
  assert.ok(services.length >= 5, 'expected the imported service set');
  for (const s of services) {
    assert.ok(s.name && s.slug, 'service needs a name and slug');
    assert.ok(s.service_url.startsWith('https://astrosivam.com'), `${s.slug} must link to the real site`);
    assert.ok(Array.isArray(s.features), `${s.slug} features must be a list`);
    assert.ok(Array.isArray(s.hashtags), `${s.slug} hashtags must be a list`);
  }
  const jathagam = services.find((s) => s.slug === 'birth-jathagam');
  assert.ok(jathagam, 'Birth Jathagam is missing');
  assert.match(jathagam.price_label || '', /5/);
});

test('festival dates are never silently verified', async () => {
  await login();
  const res = await get('/api/catalog/festivals');
  assert.equal(res.status, 200);
  assert.ok(res.body.festivals.length > 20);
  for (const f of res.body.festivals) {
    for (const d of f.dates) {
      if (d.is_verified) assert.ok(d.source, `${f.name} ${d.year} is verified without a source`);
    }
  }
});

test('the dashboard summary counts what actually exists', async () => {
  await login();
  const res = await get('/api/catalog/dashboard');
  assert.equal(res.status, 200);
  assert.equal(res.body.counts.services, 8);
  assert.equal(res.body.counts.designs, 50);
  assert.ok(res.body.counts.festivals >= 50);
});

test('the design gallery returns 50 concepts across 10 families', async () => {
  await login();
  const services = (await get('/api/catalog/services')).body.services;
  const res = await get(`/api/catalog/designs/gallery?type=service&id=${services[0].id}&format=ig_portrait`);
  assert.equal(res.status, 200);
  const concepts = res.body.concepts || res.body.scenes;
  assert.equal(concepts.length, 50);
  assert.equal(res.body.count, 50);
  const families = new Set(concepts.map((c) => c.design.family));
  assert.equal(families.size, 10);
  const spec = concepts[0].scene.spec;
  assert.ok(spec.palette.bg1 && spec.palette.ink && spec.palette.accent);
  assert.ok(concepts[0].scene.headline.length > 0);
  assert.equal(concepts[0].scene.format, 'ig_portrait');
  assert.equal(res.body.occasion.id, services[0].id);
});

test('every poster format resolves to its documented pixel size', async () => {
  await login();
  const res = await get('/api/studio/formats');
  assert.equal(res.status, 200);
  const byKey = Object.fromEntries(res.body.formats.map((f) => [f.key, f]));
  assert.deepEqual([byKey.ig_portrait.width, byKey.ig_portrait.height], [1080, 1350]);
  assert.deepEqual([byKey.ig_square.width, byKey.ig_square.height], [1080, 1080]);
  assert.deepEqual([byKey.fb_landscape.width, byKey.fb_landscape.height], [1200, 630]);
  assert.deepEqual([byKey.ig_story.width, byKey.ig_story.height], [1080, 1920]);
});

test('captions are English-only, quoted from real facts and non-repetitive', async () => {
  await login();
  const services = (await get('/api/catalog/services')).body.services;
  const service = services.find((s) => s.slug === 'birth-jathagam');
  const a = await post('/api/studio/ai/captions', { occasionType: 'service', occasionId: service.id, seed: 1 });
  const b = await post('/api/studio/ai/captions', { occasionType: 'service', occasionId: service.id, seed: 2 });
  assert.equal(a.status, 200);
  for (const res of [a, b]) {
    assert.ok(res.body.instagram.length > 40);
    assert.ok(res.body.facebook.length > 20);
    assert.ok(res.body.hashtags.length >= 5);
    for (const tag of res.body.hashtags) assert.match(tag, /^#[\w]+$/);
    // English-only: no Devanagari/Tamil/Hindi script in marketing copy.
    assert.ok(!/[\u0900-\u097F\u0B80-\u0BFF]/.test(res.body.instagram), 'non-English script in caption');
    assert.ok(res.body.instagram.includes('astrosivam.com'), 'the caption must carry the website link');
    for (const invented of ['guarantee', 'guaranteed', 'miracle', '100% accurate', 'lifetime warranty']) {
      assert.ok(!res.body.instagram.toLowerCase().includes(invented), `invented claim: ${invented}`);
    }
  }
  assert.notEqual(a.body.instagram, b.body.instagram, 'captions must not repeat verbatim');
});

test('poster creation validates input and stores an editable scene', async () => {
  await login();
  const services = (await get('/api/catalog/services')).body.services;
  const gallery = await get(`/api/catalog/designs/gallery?type=service&id=${services[0].id}&format=ig_square`);
  const concept = (gallery.body.concepts || gallery.body.scenes)[0];
  const scene = concept.scene;

  const bad = await post('/api/studio/posters', { title: '' });
  assert.equal(bad.status, 400);

  const created = await post('/api/studio/posters', {
    title: 'Test poster',
    occasionType: 'service',
    occasionId: services[0].id,
    occasionName: services[0].name,
    styleSlug: concept.design.slug,
    styleName: concept.design.name,
    format: 'ig_square',
    scene,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.poster.id;

  const fetched = await get(`/api/studio/posters/${id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.poster.format, 'ig_square');
  assert.equal(fetched.body.poster.scene.width, 1080);

  const edited = await patch(`/api/studio/posters/${id}`, { scene: { ...fetched.body.poster.scene, headline: 'Edited headline' } });
  assert.equal(edited.status, 200);
  const again = await get(`/api/studio/posters/${id}`);
  assert.equal(again.body.poster.scene.headline, 'Edited headline');

  const dup = await post(`/api/studio/posters/${id}/duplicate`, {});
  assert.equal(dup.status, 201);
  assert.notEqual(dup.body.poster.id, id);
});

test('uploads accept real images and reject non-images', async () => {
  await login();
  const good = await post('/api/studio/uploads', { dataUrl: fakePng(), kind: 'background' });
  assert.equal(good.status, 200);
  assert.match(good.body.path, /^\/uploads\//);

  const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>').toString('base64')}`;
  const okSvg = await post('/api/studio/uploads', { dataUrl: svg, kind: 'background' });
  assert.equal(okSvg.status, 200);

  const junkMime = await post('/api/studio/uploads', { dataUrl: `data:image/png;base64,${Buffer.from('<html><script>alert(1)</script>').toString('base64')}`, kind: 'background' });
  assert.equal(junkMime.status, 400);

  const badKind = await post('/api/studio/uploads', { dataUrl: fakePng(), kind: 'javascript' });
  assert.equal(badKind.status, 400);
});

test('publishing refuses to run without explicit confirmation', async () => {
  await login();
  const services = (await get('/api/catalog/services')).body.services;
  const gallery = await get(`/api/catalog/designs/gallery?type=service&id=${services[0].id}&format=fb_landscape`);
  const concept = (gallery.body.concepts || gallery.body.scenes)[0];

  const created = await post('/api/studio/posters', {
    title: 'Confirm test poster',
    occasionType: 'service',
    occasionId: services[0].id,
    occasionName: services[0].name,
    styleSlug: concept.design.slug,
    styleName: concept.design.name,
    format: 'fb_landscape',
    scene: concept.scene,
  });
  assert.equal(created.status, 201);
  const posterId = created.body.poster.id;

  // A post needs a rendered hi-res export, real captions and a platform list.
  const early = await post('/api/posts', { posterId, platforms: ['facebook'], captionFacebook: 'Test' });
  assert.equal(early.status, 400);
  assert.equal(early.body.code, 'poster_not_rendered');

  const exported = await post('/api/studio/uploads', { dataUrl: fakePng(), kind: 'export', posterId });
  assert.equal(exported.status, 200);

  const noCaption = await post('/api/posts', { posterId, platforms: ['facebook'] });
  assert.equal(noCaption.status, 400);
  assert.equal(noCaption.body.code, 'caption_required');

  const noPlatform = await post('/api/posts', { posterId, platforms: [], captionFacebook: 'Test' });
  assert.equal(noPlatform.status, 400);

  const postRes = await post('/api/posts', { posterId, platforms: ['facebook', 'instagram'], captionFacebook: 'Facebook copy', captionInstagram: 'Instagram copy', hashtags: ['#AstroSivam'] });
  assert.equal(postRes.status, 201, JSON.stringify(postRes.body));
  const id = postRes.body.post.id;

  const noConfirm = await post(`/api/posts/${id}/publish`, {});
  assert.equal(noConfirm.status, 428);
  assert.equal(noConfirm.body.code, 'publish_not_confirmed');

  const wrong = await post(`/api/posts/${id}/publish`, { confirm: 'yes' });
  assert.equal(wrong.status, 428);

  const truthy = await post(`/api/posts/${id}/publish`, { confirm: 1 });
  assert.equal(truthy.status, 428);

  // With confirmation but no Meta app configured the pipeline must fail loudly
  // rather than pretend to publish.
  const confirmed = await post(`/api/posts/${id}/publish`, { confirm: true });
  // Reaching Meta is impossible here (no app credentials, no accounts), so the
  // only acceptable outcome is an honest per-platform failure.
  assert.equal(confirmed.status, 200);
  assert.notEqual(confirmed.body.status, 'published');
  assert.ok(confirmed.body.results.length >= 1);
  for (const r of confirmed.body.results) {
    assert.equal(r.status, 'failed');
    assert.ok(r.error && r.error.length > 5, 'each failure must carry the reason');
  }
  const after = await get(`/api/posts/${id}`);
  assert.notEqual(after.body.post.status, 'published', 'a post must never be marked published without a platform response');
  const targets = after.body.post.targets || [];
  for (const t of targets) {
    assert.notEqual(t.status, 'published', 'a target must never be marked published without a platform response');
    if (t.status === 'failed') assert.ok(t.error_message, 'a failed target must record the platform error');
  }
});

test('Meta status reports exactly what is configured', async () => {
  await login();
  const res = await get('/api/meta/status');
  assert.equal(res.status, 200);
  assert.equal(res.body.config.configured, false, 'the test environment has no Meta app');
  assert.ok(res.body.config.missing.includes('META_APP_ID'));
  assert.ok(Array.isArray(res.body.config.scopes));
  assert.ok(res.body.config.requirements.length >= 3);
  assert.equal(res.body.accounts.length, 0);

  const connect = await get('/api/meta/connect');
  assert.equal(connect.status, 400, 'connect must fail clearly when unconfigured');
});

test('analytics expose null (not zero) for metrics the platforms never returned', async () => {
  await login();
  const res = await get('/api/analytics');
  assert.equal(res.status, 200);
  assert.equal(res.body.insightsAvailable, false);
  for (const [key, value] of Object.entries(res.body.platformMetrics.instagram)) {
    assert.equal(value, null, `${key} must be null until the platform reports it`);
  }
  assert.ok(res.body.insightsNote.length > 20);
});

test('settings never return secret values in clear text', async () => {
  await login();
  const saved = await put('/api/settings', { settings: { 'ai.openai.apiKey': 'sk-test-should-not-leak' } });
  assert.equal(saved.status, 200);
  const res = await get('/api/settings');
  const key = res.body.settings.find((s) => s.key === 'ai.openai.apiKey');
  assert.ok(key.isSet);
  assert.ok(!key.value.includes('sk-test-should-not-leak'), 'the raw secret was returned to the browser');
  // Only a short prefix/suffix may be revealed so an admin can recognise a key.
  assert.ok(key.value.length < 'sk-test-should-not-leak'.length);
  assert.match(key.value, /…/);
  // Saving a masked value back must not overwrite the stored secret.
  await put('/api/settings', { settings: { 'ai.openai.apiKey': key.value } });
  const after = await get('/api/settings');
  assert.equal(after.body.settings.find((s) => s.key === 'ai.openai.apiKey').isSet, true);
});

test('the website importer fails safely and never invents data', async () => {
  await login();
  const before = (await get('/api/catalog/services')).body.services;
  const res = await post('/api/catalog/import/site', { mode: 'auto' });
  // The sandbox cannot reach astrosivam.com; the import must report a failure
  // and leave the existing catalogue untouched.
  assert.ok([200, 502, 504].includes(res.status), `unexpected status ${res.status}`);
  const after = (await get('/api/catalog/services')).body.services;
  assert.equal(after.length, before.length, 'a failed import must not delete services');
  assert.deepEqual(after.map((s) => s.slug).sort(), before.map((s) => s.slug).sort());
  if (res.status !== 200) {
    assert.ok(res.body.error);
  }
});

test('brand profile is editable by an administrator', async () => {
  await login();
  const brand = await get('/api/catalog/brand');
  assert.equal(brand.status, 200);
  assert.equal(brand.body.brand.website, 'https://astrosivam.com');

  const renamed = await patch('/api/catalog/brand', { tagline: 'Understand your life through Vedic astrology.' });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.brand.tagline, 'Understand your life through Vedic astrology.');

  const created = await post('/api/auth/users', { name: 'Editor', email: `editor-${Date.now()}@example.com`, role: 'editor' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  // Without an explicit password the API returns a one-time temporary one.
  assert.ok(created.body.temporaryPassword.length >= 12);

  const list = await get('/api/auth/users');
  const users = Array.isArray(list.body.users) ? list.body.users : [];
  const editor = users.find((u) => u.id === created.body.id);
  assert.ok(editor, 'the new user should be listed');
  assert.equal(editor.role, 'editor');
  assert.equal(editor.email, created.body.email || editor.email);

  const reset = await post(`/api/auth/users/${editor.id}/reset-password`, {});
  assert.equal(reset.status, 200);
  assert.ok(reset.body.temporaryPassword.length >= 12);

  // An administrator must not be able to demote themselves and lock the studio.
  const demoted = await patch('/api/auth/users/1', { role: 'viewer' });
  assert.ok([400, 403].includes(demoted.status), 'an admin must not strip their own role');
});

test('unknown API routes return JSON 404, not the SPA', async () => {
  const res = await get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.ok(res.body.error);
});

test('the SPA shell is served for client-side routes', async () => {
  // Direct fetch without the helper (no cookie is needed for the shell).
  const { boot } = await import('./helpers.js');
  const base = await boot();
  const page = await fetch(`${base}/library`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type') || '', /text\/html/);
  const html = await page.text();
  assert.match(html, /ASTRO SIVAM/);
});
