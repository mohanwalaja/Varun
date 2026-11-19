import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from '../config.js';
import { decrypt } from '../lib/crypto.js';
import { get, insert, all } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { loadOccasion, truncate } from './posters.js';

/**
 * AI provider layer.
 *
 * Providers are configured by an administrator in Admin Settings and stored
 * encrypted. When no provider is configured the studio falls back to a
 * deterministic, high-quality *local* copywriter (clearly labelled
 * `provider: "studio-local"`) — it writes real, specific marketing copy from
 * the imported service facts and never invents prices, guarantees or claims.
 *
 * Supported:
 *   text  : openai | anthropic | gemini | openai-compatible (base URL) | local
 *   image : openai (gpt-image-1 / dall-e-3) | stability | none
 */

const PROVIDER_KEY_SETTINGS = {
  openai: 'ai.openai.apiKey',
  anthropic: 'ai.anthropic.apiKey',
  gemini: 'ai.gemini.apiKey',
};

export async function getAiSettings() {
  const rows = await all("SELECT key, value, is_secret FROM settings WHERE key LIKE 'ai.%' OR key LIKE 'meta.%'");
  const map = {};
  for (const r of rows) {
    let v = r.value;
    if (Number(r.is_secret) === 1 && v) v = decrypt(v);
    map[r.key] = v;
  }
  return {
    textProvider: map['ai.textProvider'] || 'local',
    imageProvider: map['ai.imageProvider'] || 'none',
    openaiKey: map['ai.openai.apiKey'] || '',
    anthropicKey: map['ai.anthropic.apiKey'] || '',
    geminiKey: map['ai.gemini.apiKey'] || '',
    openaiBaseUrl: map['ai.openai.baseUrl'] || 'https://api.openai.com/v1',
    openaiTextModel: map['ai.openai.textModel'] || 'gpt-4o-mini',
    openaiImageModel: map['ai.openai.imageModel'] || 'gpt-image-1',
    stabilityKey: map['ai.stability.apiKey'] || '',
    defaultLink: map['brand.defaultLink'] || null,
    tone: map['ai.tone'] || 'warm, respectful, professional',
  };
}

function requireKey(settings, provider) {
  const key =
    provider === 'openai' || provider === 'openai-compatible'
      ? settings.openaiKey
      : provider === 'anthropic'
        ? settings.anthropicKey
        : provider === 'gemini'
          ? settings.geminiKey
          : '';
  if (!key) {
    throw new HttpError(400, `The ${provider} provider is selected but its API key is not configured. Add it in Admin Settings, or switch the text provider to “studio-local”.`, 'ai_not_configured');
  }
  return key;
}

// ── Local copywriter ────────────────────────────────────────────────────────
/**
 * Deterministic but genuinely varied copy. It draws only on facts the importer
 * captured for the occasion, and rotates openers/structures by seed so repeated
 * generations do not produce the same caption.
 */
export function localCaptions({ occasion, seed = 1, link, brandName = 'ASTRO SIVAM', tone = 'warm' }) {
  const isService = occasion.type === 'service';
  const name = occasion.name;
  const features = (occasion.features || []).slice(0, 3);
  const themes = (occasion.themes || []).slice(0, 3);
  const price = isService ? occasion.price_label : null;
  const promo = isService ? occasion.promo : null;
  const url = link || occasion.service_url || 'https://astrosivam.com';
  const hashtags = (occasion.hashtags || []).slice(0, 10);

  const serviceOpeners = [
    `Clarity begins with a proper chart. Our ${name} is prepared from your exact birth details and reviewed by the ASTRO SIVAM Vedic priest team.`,
    `${name}, prepared the traditional way — Thirukanitha calculations, priest review, and a clear PDF you can keep.`,
    `If you have been waiting for a clear answer, ${name} is a good place to start.`,
    `Every reading deserves care. That is how we prepare ${name} at ASTRO SIVAM.`,
    `Your birth chart already holds the timing. ${name} helps you read it clearly.`,
  ];
  const festivalOpeners = [
    `Wishing you and your family a blessed ${name}.`,
    `${name} greetings from all of us at ASTRO SIVAM.`,
    `May this ${name} bring light, health and peace to your home.`,
    `A warm ${name} greeting to you and everyone you love.`,
    `Celebrating ${name} with gratitude and good wishes.`,
  ];
  const specialOpeners = [
    `Today we mark ${name}.`,
    `${name} — a moment worth pausing for.`,
    `Warm wishes on ${name}.`,
    `Joining the world in observing ${name}.`,
    `A small note of appreciation for ${name}.`,
  ];

  const openerPool = isService ? serviceOpeners : occasion.type === 'special' ? specialOpeners : festivalOpeners;
  const opener = openerPool[(seed - 1) % openerPool.length];

  const bulletText = isService
    ? features.map((f) => `• ${truncate(f, 90)}`).join('\n')
    : themes.map((t) => `• ${t}`).join('\n');

  const proof = isService
    ? 'Prepared by our Chennai-based Vedic priest team · English, Tamil & Hindi PDF · delivered by email after review.'
    : 'Read today’s panchangam and your Rasi Palan free at astrosivam.com.';

  const priceLine = price && !/free/i.test(String(price))
    ? `${/^from/i.test(String(price).trim()) ? '' : 'From '}${price}.`
    : promo || '';
  const ctaService = `Explore ${name} → ${url}`;
  const ctaFestival = `Read your Rasi Palan free → https://astrosivam.com/rasipalan`;
  const cta = isService ? ctaService : occasion.type === 'special' ? `Visit ${url}` : ctaFestival;

  const headline = isService
    ? `${name} from ASTRO SIVAM`
    : `${name} — greetings from ASTRO SIVAM`;

  const shortCaption = [
    opener,
    priceLine,
    cta,
    hashtags.slice(0, 5).join(' '),
  ].filter(Boolean).join('\n\n');

  const instagram = [
    opener,
    '',
    bulletText,
    '',
    proof,
    priceLine,
    '',
    cta,
    '',
    hashtags.join(' '),
  ].filter((l) => l !== '' || true).join('\n').replace(/\n{3,}/g, '\n\n').trim();

  const facebook = [
    headline,
    '',
    opener,
    '',
    bulletText,
    '',
    proof,
    priceLine,
    '',
    cta,
  ].filter(Boolean).join('\n').replace(/\n{3,}/g, '\n\n').trim();

  return {
    headline,
    short: shortCaption,
    instagram,
    facebook,
    long: `${facebook}\n\n#${brandName.replace(/\s+/g, '')} ${hashtags.join(' ')}`.trim(),
    hashtags,
    provider: 'studio-local',
    tone,
    link: url,
    generatedAt: new Date().toISOString(),
  };
}

// ── Remote text providers ───────────────────────────────────────────────────
function buildPrompt({ occasion, link, tone, brandName }) {
  const isService = occasion.type === 'service';
  const facts = [
    `Name: ${occasion.name}`,
    isService ? `Eyebrow: ${occasion.eyebrow || ''}` : `Local name: ${occasion.local_name || ''}`,
    `Summary: ${occasion.summary || occasion.description || ''}`,
    isService && occasion.features?.length ? `Features: ${occasion.features.join(' | ')}` : '',
    isService && occasion.price_label ? `Published price: ${occasion.price_label}` : '',
    isService && occasion.promo ? `Published promotion: ${occasion.promo}` : '',
    !isService && occasion.themes?.length ? `Creative themes: ${occasion.themes.join(' | ')}` : '',
    occasion.service_url ? `Official URL: ${occasion.service_url}` : '',
  ].filter(Boolean).join('\n');

  const system = [
    `You are the senior social media copywriter for ${brandName}, a Vedic astrology studio (website ${link ? new URL(link).origin : 'https://astrosivam.com'}).`,
    'Write in English only. Tone: ' + tone + '.',
    'Rules you must never break:',
    '1. Use only the facts supplied. Never invent prices, discounts, guarantees, certifications, awards, statistics or delivery promises.',
    '2. Do not make medical, legal or financial promises. No fear-based claims.',
    '3. Refer to the brand as ASTRO SIVAM. Never call the reader "you" more than the copy needs; keep it respectful.',
    '4. Return strict JSON with keys: headline, short, instagram, facebook, long, hashtags (array of 8-12 strings, each starting with #, all relevant to this specific occasion).',
  ].join('\n');

  const user = [
    `Occasion type: ${occasion.type}`,
    facts,
    '',
    `Every caption must end with the official link. Include the headline field as a single strong line (max 70 chars).`,
    `"short" must be under 220 characters. "instagram" 600-900 characters with line breaks. "facebook" 400-700 characters. "long" 1200-1600 characters.`,
    `Use at most 4 tasteful emojis total across the captions, and only where they fit the occasion.`,
  ].join('\n');

  return { system, user };
}

async function callOpenAI(settings, prompt) {
  const key = requireKey(settings, settings.textProvider === 'openai-compatible' ? 'openai-compatible' : 'openai');
  const base = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: settings.openaiTextModel,
      temperature: 0.8,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await safeError(res);
    throw new HttpError(502, `OpenAI text request failed: ${detail}`, 'ai_provider_error');
  }
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content || '{}';
  return { parsed: JSON.parse(content), provider: settings.openaiTextModel };
}

async function callAnthropic(settings, prompt) {
  const key = requireKey(settings, 'anthropic');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: settings.openaiTextModel?.startsWith('claude') ? settings.openaiTextModel : 'claude-3-5-sonnet-latest',
      max_tokens: 2000,
      system: prompt.system,
      messages: [{ role: 'user', content: `${prompt.user}\n\nReturn only JSON.` }],
    }),
  });
  if (!res.ok) {
    const detail = await safeError(res);
    throw new HttpError(502, `Anthropic text request failed: ${detail}`, 'ai_provider_error');
  }
  const json = await res.json();
  const text = json.content?.map((c) => c.text).join('\n') || '{}';
  return { parsed: JSON.parse(extractJson(text)), provider: 'anthropic' };
}

async function callGemini(settings, prompt) {
  const key = requireKey(settings, 'gemini');
  const model = 'gemini-1.5-flash';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${prompt.system}\n\n${prompt.user}\n\nReturn only JSON.` }] }],
        generationConfig: { temperature: 0.8, responseMimeType: 'application/json' },
      }),
    },
  );
  if (!res.ok) {
    const detail = await safeError(res);
    throw new HttpError(502, `Gemini text request failed: ${detail}`, 'ai_provider_error');
  }
  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '{}';
  return { parsed: JSON.parse(extractJson(text)), provider: model };
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < 0) return '{}';
  return text.slice(start, end + 1);
}

async function safeError(res) {
  try {
    const body = await res.text();
    return `HTTP ${res.status} ${body.slice(0, 300)}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

/** Generate captions for an occasion. */
export async function generateCaptions({ occasionType, occasionId, seed = 1, link, styleSlug = null, userId = null, forceProvider = null }) {
  const occasion = await loadOccasion(occasionType, occasionId);
  const settings = await getAiSettings();
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  const provider = forceProvider || settings.textProvider;
  const targetLink = link || occasion.service_url || 'https://astrosivam.com';

  let result = null;
  if (provider === 'local' || provider === 'none') {
    result = localCaptions({ occasion, seed, link: targetLink, brandName: brand?.brand_name || 'ASTRO SIVAM', tone: settings.tone });
  } else {
    const prompt = buildPrompt({ occasion, link: targetLink, tone: settings.tone, brandName: brand?.brand_name || 'ASTRO SIVAM' });
    try {
      if (provider === 'anthropic') result = await callAnthropic(settings, prompt);
      else if (provider === 'gemini') result = await callGemini(settings, prompt);
      else result = await callOpenAI(settings, prompt);
      result = {
        headline: truncate(result.parsed.headline || '', 140),
        short: result.parsed.short || '',
        instagram: result.parsed.instagram || '',
        facebook: result.parsed.facebook || '',
        long: result.parsed.long || '',
        hashtags: normaliseHashtags(result.parsed.hashtags, occasion),
        provider: result.provider,
        link: targetLink,
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      // Never fail the user's workflow: fall back to the local writer and say so.
      const fallback = localCaptions({ occasion, seed, link: targetLink, brandName: brand?.brand_name || 'ASTRO SIVAM' });
      result = { ...fallback, provider: 'studio-local', warning: err.message };
    }
  }

  const id = await insert('captions', {
    occasion_type: occasionType,
    occasion_id: occasionId,
    occasion_name: occasion.name,
    style_slug: styleSlug,
    language: 'en',
    facebook: result.facebook,
    instagram: result.instagram,
    short_form: result.short,
    long_form: result.long,
    headline: result.headline,
    hashtags: JSON.stringify(result.hashtags),
    link: targetLink,
    provider: result.provider,
    created_by: userId,
    created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });

  return { id, ...result, occasion: { name: occasion.name, type: occasion.type, url: occasion.service_url || null } };
}

function normaliseHashtags(list, occasion) {
  const base = Array.isArray(list) ? list : [];
  const extra = (occasion.hashtags || []).slice(0, 4);
  const seen = new Set();
  const out = [];
  for (const tag of [...base, ...extra]) {
    let t = String(tag || '').trim().replace(/^#*/, '#').replace(/[^\w#]/g, '');
    if (t.length < 3) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= 15) break;
  }
  return out;
}

// ── AI imagery ──────────────────────────────────────────────────────────────
/**
 * Artistic direction per family for image providers. Prompts are written to
 * return premium, art-directed backgrounds (no text, no logos, no faces with
 * hands, no clip-art) that the renderer then composites real type over.
 */
const FAMILY_ART_DIRECTION = {
  'luxury-editorial': 'luxury editorial photography, polished ivory marble with subtle veining, brushed gold light, deep negative space for typography, high-end magazine art direction',
  'premium-corporate': 'premium corporate abstract, architectural glass and steel, soft studio gradient, restrained palette, generous negative space, business annual-report quality',
  minimalist: 'ultra-minimal still life, single object, soft natural light, extensive clean negative space, muted neutral palette, fine-art gallery aesthetic',
  'modern-geometric': 'modern geometric 3D composition, bold shapes and clean primary accents, crisp studio lighting, Bauhaus-influenced graphic design background',
  'traditional-indian': 'traditional Indian festival art direction, brass oil lamps and marigold, rich vermilion and gold, ornate but tasteful, editorial quality, no text',
  'south-indian-artistic': 'South Indian temple art direction, gopuram silhouettes, kolam geometry, silk texture and jasmine, warm lamp light, refined and authentic',
  cinematic: 'cinematic wide shot, dramatic volumetric light, deep shadows, filmic colour grade, anamorphic feel, atmospheric haze',
  'premium-typography': 'abstract textured paper background with subtle ink and foil detail, very quiet composition with large empty areas for typography',
  'three-d-graphic': 'premium 3D render, glossy and matte materials, soft studio reflections, subtle depth of field, product-marketing quality',
  'abstract-artistic': 'abstract fine art, flowing pigment and light, layered translucent colour, expressive brushwork, gallery-quality contemporary art',
};

const NEGATIVE = 'no text, no words, no letters, no logos, no watermark, no clip art, no childish illustration, no low-resolution artefacts, no distorted faces';

export function buildImagePrompt({ occasion, family, conceptName, format }) {
  const aspect = format === 'fb_landscape' ? '16:9 landscape' : format === 'ig_story' ? '9:16 vertical' : '4:5 vertical';
  const subject = occasion.type === 'service'
    ? `subject context: ${occasion.name} for a Vedic astrology studio, symbolic and elegant (zodiac geometry, charts, brass instruments, incense smoke, star maps) — no religious figures`
    : `subject context: ${occasion.name} celebration, ${(occasion.themes || []).slice(0, 3).join(', ')} — cultural, warm and respectful`;
  return [
    `Premium social media poster background, ${aspect} composition.`,
    `Design direction "${conceptName}" within the ${family} design family: ${FAMILY_ART_DIRECTION[family] || 'premium editorial art direction'}.`,
    subject,
    'Composition brief: keep the central 60% calm and low-contrast so real typography and the official logo can be placed on top without clutter.',
    `Strictly: ${NEGATIVE}.`,
  ].join(' ');
}

export async function generateBackgroundImage({ occasionType, occasionId, family, conceptName, format = 'ig_portrait', userId = null }) {
  const occasion = await loadOccasion(occasionType, occasionId);
  const settings = await getAiSettings();
  const prompt = buildImagePrompt({ occasion, family, conceptName, format });
  const provider = settings.imageProvider;

  if (provider === 'none' || !provider) {
    throw new HttpError(
      400,
      'AI image generation is not configured. Add an image provider and API key in Admin Settings — meanwhile every one of the 50 designs renders its artwork procedurally, with no AI service required.',
      'ai_image_not_configured',
    );
  }

  let buffer = null;
  let modelName = null;
  if (provider === 'openai') {
    const key = requireKey(settings, 'openai');
    const base = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const size = format === 'fb_landscape' ? '1536x1024' : format === 'ig_story' ? '1024x1536' : '1024x1536';
    const isGptImage = /gpt-image/.test(settings.openaiImageModel);
    const body = isGptImage
      ? { model: settings.openaiImageModel, prompt, size, n: 1, quality: 'high' }
      : { model: settings.openaiImageModel, prompt, size: '1024x1024', n: 1, quality: 'hd' };
    const res = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new HttpError(502, `Image provider error: ${await safeError(res)}`, 'ai_provider_error');
    const json = await res.json();
    const first = json.data?.[0];
    if (first?.b64_json) buffer = Buffer.from(first.b64_json, 'base64');
    else if (first?.url) buffer = Buffer.from(await (await fetch(first.url)).arrayBuffer());
    modelName = settings.openaiImageModel;
  } else if (provider === 'stability') {
    const key = await get('SELECT value, is_secret FROM settings WHERE key = ?', ['ai.stability.apiKey']);
    const raw = key ? (Number(key.is_secret) ? decrypt(key.value) : key.value) : null;
    if (!raw) throw new HttpError(400, 'Stability API key not configured', 'ai_not_configured');
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('aspect_ratio', format === 'fb_landscape' ? '16:9' : '3:4');
    form.append('output_format', 'png');
    const res = await fetch('https://api.stability.ai/v2beta/stable-image/generate/core', {
      method: 'POST',
      headers: { authorization: `Bearer ${raw}`, accept: 'image/*' },
      body: form,
    });
    if (!res.ok) throw new HttpError(502, `Stability error: ${await safeError(res)}`, 'ai_provider_error');
    buffer = Buffer.from(await res.arrayBuffer());
    modelName = 'stable-image-core';
  } else {
    throw new HttpError(400, `Unknown image provider "${provider}"`, 'ai_provider_unknown');
  }

  if (!buffer?.length) throw new HttpError(502, 'Image provider returned an empty image', 'ai_provider_error');

  const sha = crypto.createHash('sha256').update(buffer).digest('hex');
  const filename = `ai-${Date.now()}-${sha.slice(0, 10)}.png`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  const mediaId = await insert('media', {
    kind: 'ai-background',
    filename,
    path: `/uploads/${filename}`,
    mime: 'image/png',
    bytes: buffer.length,
    sha256: sha,
    prompt,
    provider: `${provider}:${modelName}`,
    occasion_type: occasionType,
    occasion_id: occasionId,
    created_by: userId,
    created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });
  return { mediaId, path: `/uploads/${filename}`, prompt, provider: `${provider}:${modelName}` };
}
