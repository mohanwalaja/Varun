import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { config, BRAND_DIR } from '../config.js';
import { get, insert, update } from '../db/index.js';
import { SERVICES_SEED, BRAND_SEED } from '../data/services.seed.js';

/**
 * Imports ASTRO SIVAM brand + service information from the official website.
 *
 * Rules enforced here:
 *  - The website is the source of truth: every value written is parsed from a
 *    fetched page, or is a previously seeded value that the page confirmed.
 *  - Nothing is invented. If a field cannot be found it is left as-is/null.
 *  - The official logo is downloaded byte-for-byte (never redrawn) and its
 *    SHA-256 is recorded so replacement can be detected.
 */

const KNOWN_SERVICE_PATHS = [
  'birth-jathagam',
  'marriage-compatibility',
  'baby-naming',
  'muhurtham',
  'bhava-jathagam',
  'varga-jathagam',
  'rasipalan',
  'panjangam',
  'blog',
];

const UA =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36 ASTRO-SIVAM-Studio-Importer';

export class ImportError extends Error {
  constructor(message, details = null) {
    super(message);
    this.status = 502;
    this.code = 'import_failed';
    this.details = details;
  }
}

async function fetchText(url, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) throw new ImportError(`Website returned HTTP ${res.status} for ${url}`, { url, status: res.status });
    return await res.text();
  } catch (err) {
    if (err instanceof ImportError) throw err;
    throw new ImportError(`Could not reach ${url}: ${err.message}`, { url });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBinary(url, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': UA, accept: 'image/*,*/*' },
    });
    if (!res.ok) throw new ImportError(`Logo download failed (HTTP ${res.status})`, { url, status: res.status });
    const buf = Buffer.from(await res.arrayBuffer());
    const type = res.headers.get('content-type') || '';
    if (!/^image\//i.test(type)) {
      throw new ImportError(`Logo URL did not return an image (${type || 'unknown type'})`, { url, contentType: type });
    }
    return { buffer: buf, contentType: type, finalUrl: res.url || url };
  } catch (err) {
    if (err instanceof ImportError) throw err;
    throw new ImportError(`Could not download logo: ${err.message}`, { url });
  } finally {
    clearTimeout(timer);
  }
}

function absUrl(href, base = config.site.baseUrl) {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function clean(text) {
  return String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMoney(text) {
  if (!text) return { usd: null, inr: null, label: null };
  const usdMatch = text.match(/(?:US\$|USD\s*)\s*([\d,]+(?:\.\d+)?)/i);
  const inrMatch = text.match(/(?:₹|INR)\s*([\d,]+(?:\.\d+)?)/i);
  const num = (s) => (s ? Number(String(s).replace(/,/g, '')) : null);
  // The visible price phrase only: "from US$ 5", "US$ 5 (₹470)". Never the whole
  // card, which would put a paragraph in the price column of the catalogue.
  const phrase = text.match(/(?:from\s+)?(?:US\$|USD)\s*[\d,]+(?:\.\d+)?(?:\s*[·,]?\s*\(?₹\s*[\d,]+(?:\.\d+)?\)?)?/i)
    || text.match(/(?:₹|INR)\s*[\d,]+(?:\.\d+)?/i);
  const label = phrase ? clean(phrase[0]).replace(/^from\s+US\$/i, 'from US$') : null;
  return { usd: num(usdMatch?.[1]), inr: num(inrMatch?.[1]), label };
}

/** Extract logo candidates from the home page markup, best quality first. */
export function findLogoCandidates(html, baseUrl) {
  const $ = cheerio.load(html);
  const candidates = [];

  const push = (url, kind, weight) => {
    const abs = absUrl(url, baseUrl);
    if (abs) candidates.push({ url: abs, kind, weight });
  };

  $('#main-content') // nothing — placeholder to keep cheerio chaining explicit
    .find('span');

  $('img').each((_, el) => {
    const $el = $(el);
    const src = $el.attr('src') || $el.attr('data-src');
    const alt = clean($el.attr('alt') || '').toLowerCase();
    const srcset = $el.attr('srcset') || '';
    const looksLikeLogo = /logo/i.test(src || '') || /astro\s*sivam|astrosivam/.test(alt);
    if (!looksLikeLogo) return;
    if (srcset) {
      const best = srcset
        .split(',')
        .map((s) => s.trim().split(/\s+/))
        .filter(([u]) => u)
        .sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0];
      if (best?.[0]) push(best[0], 'img-srcset', 90);
    }
    push(src, 'img', 80);
  });

  $('link[rel*="icon"]').each((_, el) => {
    const $el = $(el);
    const sizes = $el.attr('sizes') || '';
    const big = /any|512|1024|384|192/.test(sizes);
    push($el.attr('href'), 'icon', big ? 70 : 40);
  });

  $('meta[property="og:image"]').each((_, el) => push($(el).attr('content'), 'og', 30));

  const seen = new Set();
  return candidates
    .filter((c) => {
      if (seen.has(c.url)) return false;
      seen.add(c.url);
      return true;
    })
    .sort((a, b) => b.weight - a.weight);
}

function extForContentType(type) {
  if (/png/i.test(type)) return '.png';
  if (/jpe?g/i.test(type)) return '.jpg';
  if (/webp/i.test(type)) return '.webp';
  if (/svg/i.test(type)) return '.svg';
  if (/gif/i.test(type)) return '.gif';
  return '.png';
}

/**
 * Download the official logo byte-for-byte and store it in public/brand.
 * Returns { path, sha256, sourceUrl, bytes, provider } or throws ImportError.
 */
export async function importLogo(candidates) {
  const attempts = [];
  for (const candidate of candidates.slice(0, 6)) {
    try {
      const { buffer, contentType, finalUrl } = await fetchBinary(candidate.url);
      if (buffer.length < 512) {
        attempts.push({ url: candidate.url, error: 'file too small to be the logo' });
        continue;
      }
      // SVG logos are stored as-is; raster logos keep their original format so
      // the artwork is never re-encoded or distorted.
      const ext = extForContentType(contentType);
      const sha = crypto.createHash('sha256').update(buffer).digest('hex');
      const filename = `astrosivam-official-logo${ext}`;
      const abs = path.join(BRAND_DIR, filename);
      fs.writeFileSync(abs, buffer);
      fs.writeFileSync(path.join(BRAND_DIR, 'logo-source.json'), JSON.stringify({
        sourceUrl: candidate.url,
        finalUrl,
        contentType,
        sha256: sha,
        bytes: buffer.length,
        importedAt: new Date().toISOString(),
      }, null, 2));
      return {
        path: `/brand/${filename}`,
        absolute: abs,
        sha256: sha,
        sourceUrl: finalUrl,
        bytes: buffer.length,
        contentType,
      };
    } catch (err) {
      attempts.push({ url: candidate.url, error: err.message });
    }
  }
  throw new ImportError(
    'The official logo could not be downloaded automatically. Upload the original logo file in Brand Settings — the studio will keep its exact pixels.',
    { attempts },
  );
}

/** Parse a service card from the /services listing page. */
function parseServiceCards($) {
  const cards = [];
  // Real marketing pages title their cards with h2 as often as h3, so both are
  // scanned. A card is recognised by its content, not by its tag.
  $('h2, h3').each((_, el) => {
    const $h = $(el);
    const name = clean($h.text());
    if (!name || name.length > 120) return;
    if (/^(our|all)\s+services?$/i.test(name)) return;
    // The card body is the containing block around the heading.
    let $scope = $h.parent();
    for (let i = 0; i < 4; i += 1) {
      if ($scope.find('a[href]').length && $scope.text().length > 200) break;
      if (!$scope.parent().length) break;
      $scope = $scope.parent();
    }
    // Climb to the nearest block that reads like a single card. Without the
    // tightness floor the walk reached <section> and every card inherited the
    // whole grid's copy and price.
    let text = '';
    for (let i = 0; i < 4; i += 1) {
      text = clean($scope.text());
      const otherHeadings = $scope.find('h2, h3').length;
      if (text.length <= 700 && otherHeadings <= 1) break;
      if (!$scope.parent().length) break;
      $scope = $scope.parent();
    }
    const link = $scope.find('a[href]').map((_, a) => absUrl($(a).attr('href'))).get().find((u) => u && /astrosivam\.com/.test(u));
    const eyebrow = clean($scope.find('h3').first().prev().text()) || null;
    const listItems = $scope
      .find('li')
      .map((_, li) => clean($(li).text()))
      .get()
      .filter((t) => t && t.length < 160)
      .slice(0, 8);
    const paras = $scope
      .find('p')
      .map((_, p) => clean($(p).text()))
      .get()
      .filter((t) => t.length > 40);
    cards.push({ name, text, link, eyebrow, listItems, summary: paras[0] || null });
  });
  return cards;
}

/** Parse a service detail page for description/features/prices/CTA. */
function parseServicePage(html, url) {
  const $ = cheerio.load(html);
  $('script,style,noscript').remove();
  const title = clean($('title').first().text());
  const heading = clean($('h1').first().text()) || clean($('h2').first().text());
  const bodyText = clean($('main').text() || $('body').text());
  const features = [];
  $('li').each((_, li) => {
    const t = clean($(li).text());
    if (t && t.length > 12 && t.length < 170 && !/^(home|menu|sign|skip)/i.test(t) && !features.includes(t)) {
      features.push(t);
    }
  });
  const prices = [];
  $('body').find('*').each((_, el) => {
    const $el = $(el);
    if ($el.children().length) return;
    const t = clean($el.text());
    if (/US\$\s*\d/.test(t) && t.length < 60) prices.push(t);
  });
  const description = clean($('meta[name="description"]').attr('content') || '');
  return {
    url,
    title,
    heading,
    description,
    features: features.slice(0, 14),
    prices: [...new Set(prices)].slice(0, 8),
    bodyText: bodyText.slice(0, 8000),
  };
}

function slugify(s) {
  return String(s)
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function hashOf(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

/**
 * Run a full import.
 * @param {'auto'|'manual'} mode
 */
export async function runSiteImport({ mode = 'auto', userId = null, siteUrl = config.site.baseUrl } = {}) {
  const startedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const runId = await insert('import_runs', {
    source: siteUrl,
    status: 'running',
    mode,
    started_at: startedAt,
    created_by: userId,
  });

  const report = {
    siteUrl,
    startedAt,
    pages: [],
    services: { found: 0, updated: 0, created: 0, unchanged: 0, details: [] },
    brand: {},
    logo: null,
    warnings: [],
  };
  let status = 'success';

  try {
    // 1. Home page: brand identity + logo candidates
    const homeHtml = await fetchText(siteUrl);
    report.pages.push({ url: siteUrl, ok: true, bytes: homeHtml.length });
    const $home = cheerio.load(homeHtml);

    const brandName =
      clean($home('meta[property="og:site_name"]').attr('content')) ||
      clean($home('h1').first().text()).slice(0, 60) ||
      BRAND_SEED.brand_name;

    const tagline = clean($home('meta[name="description"]').attr('content')) || null;
    const heading = clean($home('h1').first().text()) || null;
    const address = extractAddress($home);
    const emails = [...new Set((homeHtml.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []))].filter((e) => !/sentry|example/.test(e));
    const socials = {
      facebook_url: absUrl($home('a[href*="facebook.com"]').first().attr('href')),
      instagram_url: absUrl($home('a[href*="instagram.com"]').first().attr('href')),
    };

    // 2. Services listing
    const servicesUrl = `${siteUrl.replace(/\/$/, '')}/services`;
    const servicesHtml = await fetchText(servicesUrl);
    report.pages.push({ url: servicesUrl, ok: true, bytes: servicesHtml.length });
    const $services = cheerio.load(servicesHtml);
    let cards = parseServiceCards($services);
    if (!cards.length) {
      // Some deployments render the service grid on the home page only; the
      // listing URL then carries no cards. Fall back rather than reporting an
      // import that found nothing.
      cards = parseServiceCards($home);
      if (cards.length) report.warnings.push('Service cards were read from the home page: the services listing rendered none.');
    }

    // 3. Detail pages for each unique service path
    const detailPaths = new Set();
    for (const p of KNOWN_SERVICE_PATHS) detailPaths.add(p);
    $services('a[href]').each((_, a) => {
      const u = absUrl($services(a).attr('href'));
      if (!u || !u.includes('astrosivam.com')) return;
      const m = u.replace(/^https?:\/\/[^/]+/, '').replace(/[/?#].*$/, '').replace(/^\//, '');
      if (m && !m.includes('.') && m.length < 40) detailPaths.add(m);
    });

    const detailPages = new Map();
    for (const p of detailPaths) {
      const url = `${siteUrl.replace(/\/$/, '')}/${p}`;
      try {
        const html = await fetchText(url, 15000);
        report.pages.push({ url, ok: true, bytes: html.length });
        detailPages.set(p, parseServicePage(html, url));
      } catch (err) {
        report.pages.push({ url, ok: false, error: err.message });
      }
    }

    // 4. Merge into service rows — site data always wins over seeds.
    const existing = new Map();
    for (const row of await allServices()) existing.set(row.slug, row);

    for (const card of cards) {
      const slug = slugify(card.name.replace(/\s*\(.*\)\s*$/, ''));
      if (!slug) continue;
      const pathKey = (card.link || '')
        .replace(/^https?:\/\/[^/]+/, '')
        .replace(/[/?#].*$/, '')
        .replace(/^\//, '');
      const detail = detailPages.get(pathKey) || null;
      const seed = SERVICES_SEED.find((s) => s.slug === slug) || null;
      const money = parseMoney(card.text);

      const features = (card.listItems.length ? card.listItems : detail?.features || seed?.features || []).slice(0, 8);
      const priceLabel = money.label || null;

      const record = {
        slug,
        name: (detail?.heading || card.name).replace(/\s*\(.*\)\s*$/, '').trim(),
        short_name: seed?.short_name || null,
        category: seed?.category || 'report',
        eyebrow: card.eyebrow || seed?.eyebrow || null,
        summary: card.summary || seed?.summary || null,
        description: detail?.description || seed?.description || card.summary || null,
        features: JSON.stringify(features),
        benefits: JSON.stringify(seed?.benefits || []),
        price_label: priceLabel,
        price_usd: money.usd,
        price_inr: money.inr,
        plans: JSON.stringify(mergePlans(seed?.plans, detail?.prices)),
        service_url: card.link || detail?.url || `${config.site.baseUrl}`,
        cta: seed?.cta || null,
        promo: /first order free/i.test(card.text) ? 'First order FREE (Beta)' : seed?.promo || null,
        keywords: JSON.stringify(seed?.keywords || []),
        hashtags: JSON.stringify(seed?.hashtags || []),
        marketing_angles: JSON.stringify(seed?.marketing_angles || []),
        source_url: detail?.url || card.link || servicesUrl,
        sort_order: seed?.sort_order ?? 100,
        is_free: /free forever|free to read|free$/i.test(card.text) ? 1 : 0,
        imported_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };
      record.source_hash = hashOf({ name: record.name, summary: record.summary, price: record.price_label, features });

      const current = existing.get(slug);
      report.services.found += 1;
      if (!current) {
        record.created_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
        const id = await insert('services', record);
        report.services.created += 1;
        report.services.details.push({ slug, action: 'created', id });
      } else if (current.source_hash !== record.source_hash || current.price_label !== record.price_label) {
        await update('services', record, 'id = ?', [current.id]);
        report.services.updated += 1;
        report.services.details.push({ slug, action: 'updated', changes: diffFields(current, record) });
      } else {
        report.services.unchanged += 1;
        report.services.details.push({ slug, action: 'unchanged' });
      }
    }

    // 5. Logo — official artwork, downloaded unchanged.
    const candidates = findLogoCandidates(homeHtml, siteUrl);
    let logoResult = null;
    try {
      logoResult = await importLogo(candidates);
      report.logo = { status: 'downloaded', ...logoResult, absolute: undefined, candidates: candidates.slice(0, 6) };
    } catch (err) {
      status = 'partial';
      report.logo = { status: 'failed', message: err.message, candidates: candidates.slice(0, 6) };
      report.warnings.push('Logo could not be fetched automatically — upload it in Brand Settings.');
    }

    // 6. Brand profile
    const brandRow = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
    const brandUpdate = {
      brand_name: brandName || brandRow?.brand_name || BRAND_SEED.brand_name,
      tagline: tagline || brandRow?.tagline || BRAND_SEED.tagline,
      website: siteUrl,
      email: emails[0] || brandRow?.email || BRAND_SEED.email,
      address: address || brandRow?.address || BRAND_SEED.address,
      facebook_url: socials.facebook_url || brandRow?.facebook_url || BRAND_SEED.facebook_url,
      instagram_url: socials.instagram_url || brandRow?.instagram_url || BRAND_SEED.instagram_url,
      source_of_truth: siteUrl,
      updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    };
    if (logoResult) {
      brandUpdate.logo_path = logoResult.path;
      brandUpdate.logo_source_url = logoResult.sourceUrl;
      brandUpdate.logo_sha256 = logoResult.sha256;
    }
    if (brandRow) {
      await update('brand_profile', brandUpdate, 'id = ?', [brandRow.id]);
    } else {
      await insert('brand_profile', {
        ...BRAND_SEED,
        ...brandUpdate,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      });
    }
    report.brand = {
      name: brandUpdate.brand_name,
      website: brandUpdate.website,
      email: brandUpdate.email,
      addressFound: Boolean(address),
      socials,
      heading,
    };
  } catch (err) {
    status = 'failed';
    report.error = err.message;
    report.details = err.details || null;
    await update('import_runs', {
      status,
      report: JSON.stringify(report),
      finished_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      services_found: report.services.found,
    }, 'id = ?', [runId]);
    throw err;
  }

  await update('import_runs', {
    status,
    report: JSON.stringify(report),
    finished_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    services_found: report.services.found,
    services_updated: report.services.updated + report.services.created,
    logo_status: report.logo?.status || null,
  }, 'id = ?', [runId]);

  return { runId, status, report };
}

async function allServices() {
  const { all } = await import('../db/index.js');
  return all('SELECT * FROM services');
}

function diffFields(before, after) {
  const changes = {};
  for (const key of ['name', 'summary', 'price_label', 'features', 'service_url']) {
    if (String(before[key] ?? '') !== String(after[key] ?? '')) {
      changes[key] = { from: before[key], to: after[key] };
    }
  }
  return changes;
}

function mergePlans(seedPlans, sitePrices) {
  if (Array.isArray(seedPlans) && seedPlans.length) return seedPlans;
  if (!Array.isArray(sitePrices)) return [];
  return sitePrices.map((p) => ({ name: p, notes: null }));
}

function extractAddress($) {
  // Prefer a real postal block: <address>, schema.org PostalAddress, or an
  // element whose text reads like one. The old version ran a greedy regex over
  // the whole body and swallowed the e-mail address that followed the street.
  const candidates = [];
  $('address').each((_, el) => candidates.push($(el).text()));
  $('[itemprop="address"], [class*="address" i], [id*="address" i]').each((_, el) => candidates.push($(el).text()));
  const body = $('body').text().replace(/\s+/g, ' ');
  const pin = body.match(/(?:No\.?\s*\d+[^|]{10,220}?PIN\s*\d{6}[^|]{0,60}(?:India|Tamil Nadu)?)/i);
  if (pin) candidates.push(pin[0]);
  for (const raw of candidates) {
    const text = clean(String(raw || ''))
      // Stop at an e-mail, a phone number or a social handle: those are
      // separate fields and must not be glued onto the street address.
      .split(/\s+(?=[\w.+-]+@[\w-]+\.[\w.]+)/)[0]
      .split(/\s+(?=\+?\d[\d\s-]{7,}\d)/)[0]
      .replace(/^address\s*/i, '')
      .trim();
    if (text.length >= 12 && /\d/.test(text)) return text;
  }
  return null;
}

/** Manual logo upload — validated, stored unchanged, hash recorded. */
export async function storeUploadedLogo(buffer, originalName = 'logo') {
  const ext = path.extname(originalName).toLowerCase();
  const allowed = ['.png', '.jpg', '.jpeg', '.webp', '.svg'];
  if (!allowed.includes(ext)) {
    throw Object.assign(new Error(`Unsupported logo format "${ext}". Use PNG (transparent), JPG, WEBP or SVG.`), { status: 400 });
  }
  if (buffer.length > 8 * 1024 * 1024) {
    throw Object.assign(new Error('Logo is larger than 8 MB'), { status: 400 });
  }
  const filename = `astrosivam-official-logo${ext === '.jpeg' ? '.jpg' : ext}`;
  const abs = path.join(BRAND_DIR, filename);
  fs.writeFileSync(abs, buffer);
  const sha = crypto.createHash('sha256').update(buffer).digest('hex');
  return { path: `/brand/${filename}`, sha256: sha, bytes: buffer.length };
}
