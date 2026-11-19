/** Dev-only visual check: paints every concept to a PNG so designs can be inspected. */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import { renderScene } from '../../web/src/lib/render/index.js';
import { buildScene } from '../services/posters.js';
import { DESIGNS_SEED } from '../data/designs.seed.js';
import { SERVICES_SEED } from '../data/services.seed.js';
import { FESTIVALS_SEED } from '../data/festivals.seed.js';

const outDir = process.argv[2] || 'artifacts/proofs';
fs.mkdirSync(outDir, { recursive: true });

// register every generated woff2 by its file name
const SLUGS = {
  'Playfair Display': 'playfair-display','Cormorant Garamond': 'cormorant-garamond',Cinzel: 'cinzel',Marcellus: 'marcellus',
  'DM Serif Display': 'dm-serif-display','Bodoni Moda': 'bodoni-moda',Italiana: 'italiana','Great Vibes': 'great-vibes',Syne: 'syne',
  'Bebas Neue': 'bebas-neue',Anton: 'anton','Archivo Black': 'archivo-black',Oswald: 'oswald','Tenor Sans': 'tenor-sans',Syncopate: 'syncopate',
  'Space Grotesk': 'space-grotesk',Inter: 'inter',Montserrat: 'montserrat',Poppins: 'poppins','Josefin Sans': 'josefin-sans',Outfit: 'outfit',
  Manrope: 'manrope',Sora: 'sora',
};
let registered = 0;
for (const file of fs.readdirSync('public/fonts')) {
  const m = /^(.+)-latin-(\d+)-(normal|italic)\.woff2$/.exec(file);
  if (!m) continue;
  const family = Object.entries(SLUGS).find(([, slug]) => slug === m[1])?.[0];
  if (!family) continue;
  try { GlobalFonts.registerFromPath(path.join('public/fonts', file), family); registered += 1; } catch {}
}
console.log('fonts registered', registered);

const brand = { brand_name: 'ASTRO SIVAM', website: 'https://astrosivam.com', logo_path: null };
const services = SERVICES_SEED.services || SERVICES_SEED;
const festivals = FESTIVALS_SEED.festivals || FESTIVALS_SEED;
const svc = { ...services[0], type: 'service', features: services[0].features || [], hashtags: services[0].hashtags || [] };
const fest = { ...festivals.find((f) => f.name === 'Diwali') || festivals[0], type: 'festival', themes: [], hashtags: [], greetings: [] };

const only = process.argv[3];
for (const d of DESIGNS_SEED) {
  if (only && !d.slug.startsWith(only)) continue;
  const occasion = d.family === 'traditional-indian' || d.family === 'south-indian-artistic' ? fest : svc;
  const scene = buildScene({
    style: { slug: d.slug, name: d.name, family: d.family, concept_no: d.concept_no || 1, spec: d.spec },
    occasion, format: 'ig_portrait', brand, index: 1,
  });
  const canvas = createCanvas(scene.width, scene.height);
  await renderScene(canvas.getContext('2d'), scene, { width: scene.width, height: scene.height });
  fs.writeFileSync(path.join(outDir, `${d.slug}.png`), canvas.toBuffer('image/png'));
}
console.log('written to', outDir);
