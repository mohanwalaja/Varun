/**
 * Font registry shared by the poster renderer and the asset build script.
 * Every family is self-hosted (SIL Open Font License) — no external requests,
 * which keeps generated posters identical everywhere and avoids CDN failures
 * when rendering at 1080×1350 on a phone.
 */
export const FONT_FAMILIES = {
  playfair: { name: 'Playfair Display', stack: "'Playfair Display', Georgia, serif", class: 'serif-display', weights: [400, 700, 900], italic: true },
  cormorant: { name: 'Cormorant Garamond', stack: "'Cormorant Garamond', Garamond, serif", class: 'serif-elegant', weights: [400, 600, 700], italic: true },
  cinzel: { name: 'Cinzel', stack: "'Cinzel', 'Trajan Pro', serif", class: 'serif-caps', weights: [400, 700, 900], italic: false },
  marcellus: { name: 'Marcellus', stack: "'Marcellus', Georgia, serif", class: 'serif-classic', weights: [400], italic: false },
  dmserif: { name: 'DM Serif Display', stack: "'DM Serif Display', Georgia, serif", class: 'serif-editorial', weights: [400], italic: true },
  bodoni: { name: 'Bodoni Moda', stack: "'Bodoni Moda', Didot, serif", class: 'serif-fashion', weights: [400, 700, 900], italic: true },
  italiana: { name: 'Italiana', stack: "'Italiana', 'Optima', serif", class: 'serif-luxe', weights: [400], italic: false },
  vibes: { name: 'Great Vibes', stack: "'Great Vibes', cursive", class: 'script', weights: [400], italic: false },
  syne: { name: 'Syne', stack: "'Syne', 'Helvetica Neue', sans-serif", class: 'sans-art', weights: [400, 700, 800], italic: false },
  bebas: { name: 'Bebas Neue', stack: "'Bebas Neue', Impact, sans-serif", class: 'sans-condensed', weights: [400], italic: false },
  anton: { name: 'Anton', stack: "'Anton', Impact, sans-serif", class: 'sans-heavy', weights: [400], italic: false },
  archivo: { name: 'Archivo Black', stack: "'Archivo Black', Arial Black, sans-serif", class: 'sans-black', weights: [400], italic: false },
  oswald: { name: 'Oswald', stack: "'Oswald', 'Arial Narrow', sans-serif", class: 'sans-tall', weights: [400, 600, 700], italic: false },
  tenor: { name: 'Tenor Sans', stack: "'Tenor Sans', 'Trebuchet MS', sans-serif", class: 'sans-humanist', weights: [400], italic: false },
  syncopate: { name: 'Syncopate', stack: "'Syncopate', 'Futura', sans-serif", class: 'sans-wide', weights: [400, 700], italic: false },
  grotesk: { name: 'Space Grotesk', stack: "'Space Grotesk', 'Helvetica Neue', sans-serif", class: 'sans-technical', weights: [400, 600, 700], italic: false },
  inter: { name: 'Inter', stack: "'Inter', system-ui, sans-serif", class: 'sans-neutral', weights: [400, 600, 800], italic: true },
  montserrat: { name: 'Montserrat', stack: "'Montserrat', 'Helvetica Neue', sans-serif", class: 'sans-geometric', weights: [400, 600, 800], italic: true },
  poppins: { name: 'Poppins', stack: "'Poppins', 'Century Gothic', sans-serif", class: 'sans-round', weights: [400, 600, 800], italic: true },
  josefin: { name: 'Josefin Sans', stack: "'Josefin Sans', 'Gill Sans', sans-serif", class: 'sans-vintage', weights: [400, 600], italic: true },
  outfit: { name: 'Outfit', stack: "'Outfit', 'Helvetica Neue', sans-serif", class: 'sans-modern', weights: [400, 600, 800], italic: false },
  manrope: { name: 'Manrope', stack: "'Manrope', 'Helvetica Neue', sans-serif", class: 'sans-grotesque', weights: [400, 700, 800], italic: false },
  sora: { name: 'Sora', stack: "'Sora', 'Helvetica Neue', sans-serif", class: 'sans-techno', weights: [400, 700], italic: false },
};

/** Families used by the marketing studio UI (not by posters). */
export const UI_FONTS = {
  display: "'Playfair Display', Georgia, serif",
  body: "'Manrope', system-ui, sans-serif",
};

export function fontStack(key) {
  return FONT_FAMILIES[key]?.stack || FONT_FAMILIES.inter.stack;
}

export function fontName(key) {
  return FONT_FAMILIES[key]?.name || 'Inter';
}

/** `600 48px 'Playfair Display', serif` — the exact string used with canvas ctx.font. */
export function canvasFont(key, size, weight = 400, italic = false) {
  const fam = FONT_FAMILIES[key] || FONT_FAMILIES.inter;
  return `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${fam.stack}`;
}

export function fontFaceDescriptors() {
  const out = [];
  for (const [key, fam] of Object.entries(FONT_FAMILIES)) {
    for (const weight of fam.weights) {
      out.push({ key, family: fam.name, weight, style: 'normal' });
      if (fam.italic) out.push({ key, family: fam.name, weight, style: 'italic' });
    }
  }
  return out;
}
