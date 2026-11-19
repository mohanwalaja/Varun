/**
 * THE 50-STYLE DESIGN LIBRARY
 * ---------------------------------------------------------------------------
 * Ten art-directed families × five concepts. Every entry changes layout,
 * typography pairing, palette, background construction, decoration and
 * illustration — not just colour. The poster renderer reads this spec and
 * composites a real, downloadable poster from it.
 *
 * Spec fields
 *  layout        composition recipe (see renderer LAYOUTS)
 *  bg            background construction recipe (see renderer BACKGROUNDS)
 *  palette       bg1 / bg2 / ink / accent / soft
 *  type          display + body family, scale, weight, tracking, case, style
 *  deco          decoration primitives drawn behind/around the type
 *  art           procedural illustration drawn by the renderer
 *  logo          where the official ASTRO SIVAM logo sits
 *  cta           call-to-action treatment
 */
export const DESIGN_FAMILIES = [
  { slug: 'luxury-editorial', name: 'Luxury Editorial' },
  { slug: 'premium-corporate', name: 'Premium Corporate' },
  { slug: 'minimalist', name: 'Minimalist' },
  { slug: 'modern-geometric', name: 'Modern Geometric' },
  { slug: 'traditional-indian', name: 'Traditional Indian' },
  { slug: 'south-indian-artistic', name: 'South Indian Artistic' },
  { slug: 'cinematic', name: 'Cinematic' },
  { slug: 'premium-typography', name: 'Premium Typography' },
  { slug: 'three-d-graphic', name: '3D Graphic' },
  { slug: 'abstract-artistic', name: 'Abstract Artistic' },
];

const D = (family, conceptNo, name, description, spec) => ({
  slug: `${family}-${conceptNo}`,
  family,
  conceptNo,
  name,
  description,
  spec,
});

/**
 * Logo placements. The four "seal" placements draw the official logo as a
 * decorative seal inside the art window — on the letterbox bars of a cinematic
 * poster they would sit in a solid band, so those designs use the safe corner
 * placements the renderer draws with its own plate.
 */
export const LOGO_PLACEMENTS = ['top-center', 'top-left', 'top-right', 'badge', 'bottom-center', 'bottom-left', 'bottom-right', 'seal', 'credit-bar'];

export const DESIGNS_SEED = [
  // ── 1. LUXURY EDITORIAL ───────────────────────────────────────────────────
  D('luxury-editorial', 1, 'Marble & Gold Atelier',
    'Ivory marble with a hairline gold frame, centred classical serif and a foil rule.',
    {
      layout: 'inset-frame', bg: 'marble',
      palette: { bg1: '#FFFDF7', bg2: '#F1E7D3', ink: '#1B1713', accent: '#B08A3E', soft: '#8A7B63' },
      type: { display: 'cinzel', body: 'cormorant', scale: 1.0, weight: 700, tracking: 0.06, case: 'upper', italic: false, align: 'center' },
      deco: ['double-rule', 'foil-lines', 'sparkles'], art: 'mandala',
      logo: 'bottom-center', cta: 'underline',
    }),
  D('luxury-editorial', 2, 'Midnight Velvet Cover',
    'Deep midnight field, gold engraved title and a single embossed emblem.',
    {
      layout: 'center-stack', bg: 'radial-velvet',
      palette: { bg1: '#101A2B', bg2: '#060A12', ink: '#F6E9C8', accent: '#D8B36A', soft: '#9AA3B5' },
      type: { display: 'playfair', body: 'montserrat', scale: 1.04, weight: 900, tracking: 0.01, case: 'none', italic: true, align: 'center' },
      deco: ['corner-brackets', 'sparkles', 'double-rule'], art: 'constellation',
      logo: 'top-center', cta: 'ghost',
    }),
  D('luxury-editorial', 3, 'Ivory Magazine Spread',
    'Two-column magazine grid, oversized serif headline and a narrow caption rail.',
    {
      layout: 'editorial-2col', bg: 'paper-grain',
      palette: { bg1: '#FAF7F0', bg2: '#EDE6D8', ink: '#211E1A', accent: '#9C2B2B', soft: '#7C7468' },
      type: { display: 'dmserif', body: 'inter', scale: 0.96, weight: 400, tracking: -0.01, case: 'none', italic: false, align: 'left' },
      deco: ['hairline-column', 'stamp', 'drop-cap'], art: null,
      logo: 'top-left', cta: 'block',
    }),
  D('luxury-editorial', 4, 'Bordeaux Engraved Invitation',
    'Bordeaux pasteboard, engraved letterpress ornament and a centred monogram crown.',
    {
      layout: 'emblem', bg: 'duotone-panel',
      palette: { bg1: '#5B1220', bg2: '#380A14', ink: '#F7E7CF', accent: '#D9A85C', soft: '#C89A9A' },
      type: { display: 'cormorant', body: 'cormorant', scale: 1.08, weight: 600, tracking: 0.04, case: 'upper', italic: false, align: 'center' },
      deco: ['ornament-rule', 'corner-brackets', 'sparkles'], art: 'lotus',
      logo: 'badge', cta: 'stamp',
    }),
  D('luxury-editorial', 5, 'Champagne Foil Statement',
    'Champagne foil sweep with a black-lettered editorial headline and fine serif deck.',
    {
      layout: 'bottom-block', bg: 'foil-sweep',
      palette: { bg1: '#F3E3BD', bg2: '#D9BE86', ink: '#14110D', accent: '#7A4A12', soft: '#5E5344' },
      type: { display: 'bodoni', body: 'josefin', scale: 1.02, weight: 700, tracking: 0.0, case: 'upper', italic: false, align: 'left' },
      deco: ['foil-lines', 'dot-rule', 'sparkles'], art: null,
      logo: 'bottom-left', cta: 'pill',
    }),

  // ── 2. PREMIUM CORPORATE ──────────────────────────────────────────────────
  D('premium-corporate', 1, 'Announcement Grid',
    'Swiss grid, navy rule system and a confident grotesque headline.',
    {
      layout: 'offset-grid', bg: 'rule-grid',
      palette: { bg1: '#FFFFFF', bg2: '#EEF2F7', ink: '#0B1B33', accent: '#1D4ED8', soft: '#5B6B82' },
      type: { display: 'grotesk', body: 'inter', scale: 0.94, weight: 700, tracking: -0.02, case: 'none', italic: false, align: 'left' },
      deco: ['grid-lines', 'index-number', 'hairline-column'], art: null,
      logo: 'top-left', cta: 'block',
    }),
  D('premium-corporate', 2, 'Executive Deck',
    'Corporate navy with a copper accent bar and a right-aligned data block.',
    {
      layout: 'split-left', bg: 'flat-navy',
      palette: { bg1: '#0D1B2A', bg2: '#122B45', ink: '#F4F7FB', accent: '#C98A4B', soft: '#93A5BA' },
      type: { display: 'manrope', body: 'inter', scale: 0.98, weight: 800, tracking: -0.015, case: 'none', italic: false, align: 'left' },
      deco: ['accent-bar', 'dot-rule', 'index-number'], art: null,
      logo: 'top-left', cta: 'pill',
    }),
  D('premium-corporate', 3, 'Consulting Brochure',
    'Warm grey brochure with a split header band and boxed feature list.',
    {
      layout: 'strip-top-bottom', bg: 'two-tone-band',
      palette: { bg1: '#F2F1ED', bg2: '#22303C', ink: '#1A232B', accent: '#0F766E', soft: '#6B7A87' },
      type: { display: 'montserrat', body: 'inter', scale: 0.92, weight: 600, tracking: 0.05, case: 'upper', italic: false, align: 'left' },
      deco: ['feature-boxes', 'dot-rule', 'grid-lines'], art: null,
      logo: 'top-left', cta: 'block',
    }),
  D('premium-corporate', 4, 'Trust Blueprint',
    'Technical blueprint background, monospace-style caption rail and a ruled monogram.',
    {
      layout: 'corner-anchor', bg: 'blueprint',
      palette: { bg1: '#0B2545', bg2: '#13315C', ink: '#EAF2FF', accent: '#7DD3FC', soft: '#8FA9C8' },
      type: { display: 'tenor', body: 'grotesk', scale: 0.9, weight: 400, tracking: 0.08, case: 'upper', italic: false, align: 'right' },
      deco: ['crosshair', 'dot-rule', 'grid-lines'], art: 'planets',
      logo: 'top-left', cta: 'ghost',
    }),
  D('premium-corporate', 5, 'Monochrome Boardroom',
    'Pure monochrome with one scarlet accent and a floating information card.',
    {
      layout: 'floating-card', bg: 'paper-flat',
      palette: { bg1: '#FBFBFA', bg2: '#E9E9E5', ink: '#111111', accent: '#C81D25', soft: '#6F6F6A' },
      type: { display: 'archivo', body: 'inter', scale: 0.95, weight: 400, tracking: -0.01, case: 'none', italic: false, align: 'left' },
      deco: ['accent-bar', 'stamp', 'sparkles'], art: null,
      logo: 'bottom-left', cta: 'underline',
    }),

  // ── 3. MINIMALIST ─────────────────────────────────────────────────────────
  D('minimalist', 1, 'Quiet Paper',
    'Off-white page, one thin rule and a great deal of air around the headline.',
    {
      layout: 'center-stack', bg: 'paper-flat',
      palette: { bg1: '#FCFBF8', bg2: '#F2F0E9', ink: '#151412', accent: '#151412', soft: '#8C877D' },
      type: { display: 'italiana', body: 'inter', scale: 1.0, weight: 400, tracking: 0.12, case: 'upper', italic: false, align: 'center' },
      deco: ['hairline-column', 'dot-rule'], art: null,
      logo: 'bottom-center', cta: 'underline',
    }),
  D('minimalist', 2, 'Single Line',
    'One continuous line drawing as the only illustration, ink on bone white.',
    {
      layout: 'bottom-block', bg: 'bone',
      palette: { bg1: '#F6F2EA', bg2: '#E7E0D2', ink: '#20211F', accent: '#3F5D4E', soft: '#8A8578' },
      type: { display: 'tenor', body: 'manrope', scale: 0.9, weight: 400, tracking: 0.02, case: 'none', italic: false, align: 'left' },
      deco: ['hairline-column'], art: 'line-sun',
      logo: 'bottom-left', cta: 'ghost',
    }),
  D('minimalist', 3, 'Whitespace Monument',
    'Enormous negative space with a tiny typographic block low and left.',
    {
      layout: 'corner-anchor', bg: 'whitespace',
      palette: { bg1: '#FFFFFF', bg2: '#F4F4F2', ink: '#0E0E0E', accent: '#8A8A85', soft: '#B4B4AE' },
      type: { display: 'grotesk', body: 'grotesk', scale: 0.82, weight: 600, tracking: -0.03, case: 'none', italic: false, align: 'left' },
      deco: ['dot-rule'], art: null,
      logo: 'bottom-left', cta: 'underline',
    }),
  D('minimalist', 4, 'Ink Wash',
    'Soft grey wash field with a dark serif headline and a single saffron dot.',
    {
      layout: 'split-left', bg: 'wash',
      palette: { bg1: '#F1EFEA', bg2: '#DCD8CF', ink: '#1C1B18', accent: '#D97706', soft: '#7E7A70' },
      type: { display: 'cormorant', body: 'inter', scale: 1.06, weight: 400, tracking: 0.0, case: 'none', italic: true, align: 'left' },
      deco: ['accent-dot', 'hairline-column'], art: 'brush-circle',
      logo: 'top-left', cta: 'ghost',
    }),
  D('minimalist', 5, 'Grid Whisper',
    'Faint architectural grid, one square of colour and a short centred statement.',
    {
      layout: 'emblem', bg: 'faint-grid',
      palette: { bg1: '#FAFAF8', bg2: '#EDEDE8', ink: '#24241F', accent: '#1F4B43', soft: '#8C8C85' },
      type: { display: 'josefin', body: 'josefin', scale: 0.96, weight: 600, tracking: 0.14, case: 'upper', italic: false, align: 'center' },
      deco: ['grid-lines', 'accent-square'], art: null,
      logo: 'top-center', cta: 'block',
    }),

  // ── 4. MODERN GEOMETRIC ───────────────────────────────────────────────────
  D('modern-geometric', 1, 'Bauhaus Blocks',
    'Primary-colour blocks, rotated type band and a construction-grid illustration.',
    {
      layout: 'diagonal-band', bg: 'bauhaus',
      palette: { bg1: '#F7F3E8', bg2: '#111111', ink: '#111111', accent: '#E4572E', soft: '#2E86AB' },
      type: { display: 'archivo', body: 'grotesk', scale: 1.0, weight: 400, tracking: -0.02, case: 'upper', italic: false, align: 'left' },
      deco: ['blocks', 'dot-rule'], art: 'bauhaus',
      logo: 'top-left', cta: 'block',
    }),
  D('modern-geometric', 2, 'Isometric Planes',
    'Isometric outline planes with electric lime on charcoal.',
    {
      layout: 'offset-grid', bg: 'isometric',
      palette: { bg1: '#12141A', bg2: '#1B1F28', ink: '#F2F5F7', accent: '#C6F24E', soft: '#6E7A8A' },
      type: { display: 'grotesk', body: 'sora', scale: 0.98, weight: 700, tracking: -0.01, case: 'none', italic: false, align: 'left' },
      deco: ['crosshair', 'grid-lines'], art: 'iso-cube',
      logo: 'top-left', cta: 'pill',
    }),
  D('modern-geometric', 3, 'Halftone Pop',
    'Halftone dot field with a bold condensed headline and a magenta slash.',
    {
      layout: 'bottom-block', bg: 'halftone',
      palette: { bg1: '#12100F', bg2: '#2A0E2E', ink: '#FFF4F8', accent: '#FF2D75', soft: '#9AA0A6' },
      type: { display: 'bebas', body: 'inter', scale: 1.22, weight: 400, tracking: 0.02, case: 'upper', italic: false, align: 'left' },
      deco: ['slash', 'dot-rule'], art: 'halftone-sphere',
      logo: 'top-left', cta: 'pill',
    }),
  D('modern-geometric', 4, 'Concentric Focus',
    'Concentric ring target behind a centred grotesque headline.',
    {
      layout: 'center-stack', bg: 'concentric',
      palette: { bg1: '#0E1F26', bg2: '#07161B', ink: '#E9FBFF', accent: '#22D3EE', soft: '#5E8B96' },
      type: { display: 'outfit', body: 'manrope', scale: 1.02, weight: 800, tracking: -0.02, case: 'none', italic: false, align: 'center' },
      deco: ['corner-brackets', 'dot-rule'], art: 'rings',
      logo: 'top-center', cta: 'ghost',
    }),
  D('modern-geometric', 5, 'Terrazzo Studio',
    'Playful terrazzo confetti on cream with an orange headline and rounded chips.',
    {
      layout: 'floating-card', bg: 'terrazzo',
      palette: { bg1: '#FFF8F0', bg2: '#F6E7D8', ink: '#2B2118', accent: '#E8590C', soft: '#8C7A6B' },
      type: { display: 'poppins', body: 'poppins', scale: 0.95, weight: 800, tracking: -0.02, case: 'none', italic: false, align: 'left' },
      deco: ['sticker-dots', 'dot-rule'], art: null,
      logo: 'bottom-left', cta: 'pill',
    }),

  // ── 5. TRADITIONAL INDIAN ─────────────────────────────────────────────────
  D('traditional-indian', 1, 'Deepavali Diya Field',
    'Rows of brass lamps on deep maroon with gold ornamental borders.',
    {
      layout: 'strip-top-bottom', bg: 'lamp-field',
      palette: { bg1: '#5C0F14', bg2: '#2A0508', ink: '#FFF1D0', accent: '#E9B949', soft: '#C98A4B' },
      type: { display: 'cinzel', body: 'cormorant', scale: 1.02, weight: 700, tracking: 0.05, case: 'upper', italic: false, align: 'center' },
      deco: ['ornament-rule', 'corner-brackets', 'flame-row'], art: 'diya',
      logo: 'top-center', cta: 'stamp',
    }),
  D('traditional-indian', 2, 'Rangoli Aura',
    'Radial rangoli geometry in saffron, vermilion and ivory around a mantra-style title.',
    {
      layout: 'emblem', bg: 'rangoli',
      palette: { bg1: '#FFEFD6', bg2: '#F6C453', ink: '#5C0F14', accent: '#B3261E', soft: '#8A5A2B' },
      type: { display: 'cormorant', body: 'cormorant', scale: 1.04, weight: 700, tracking: 0.03, case: 'none', italic: false, align: 'center' },
      deco: ['kolam-dots', 'ornament-rule'], art: 'rangoli',
      logo: 'badge', cta: 'stamp',
    }),
  D('traditional-indian', 3, 'Temple Arch Gold',
    'Carved temple arch framing the title, deep indigo and antique gold.',
    {
      layout: 'inset-frame', bg: 'temple-arch',
      palette: { bg1: '#141B3D', bg2: '#0A0E24', ink: '#F5E3BC', accent: '#C9A227', soft: '#8D93B8' },
      type: { display: 'marcellus', body: 'cinzel', scale: 1.0, weight: 400, tracking: 0.06, case: 'upper', italic: false, align: 'center' },
      deco: ['arch-lines', 'ornament-rule', 'sparkles'], art: 'gopuram',
      logo: 'top-center', cta: 'ghost',
    }),
  D('traditional-indian', 4, 'Mehndi Line Work',
    'Henna-inspired line patterns on burnt sienna with a hand-lettered title.',
    {
      layout: 'rotated-side', bg: 'mehndi',
      palette: { bg1: '#7A3B14', bg2: '#4A2109', ink: '#FBEAD3', accent: '#F0C070', soft: '#C79A72' },
      type: { display: 'vibes', body: 'josefin', scale: 1.14, weight: 400, tracking: 0.0, case: 'none', italic: false, align: 'center' },
      deco: ['mehndi-border', 'ornament-rule'], art: 'paisley',
      logo: 'bottom-center', cta: 'underline',
    }),
  D('traditional-indian', 5, 'Kumkum Festival',
    'Vermilion and turmeric powder fields with a bold devotional headline block.',
    {
      layout: 'diagonal-band', bg: 'powder-burst',
      palette: { bg1: '#B3261E', bg2: '#F2A007', ink: '#FFF7E6', accent: '#FFE3A3', soft: '#7A1B14' },
      type: { display: 'anton', body: 'poppins', scale: 1.1, weight: 400, tracking: 0.0, case: 'upper', italic: false, align: 'center' },
      deco: ['powder-dots', 'ornament-rule'], art: 'lotus',
      logo: 'top-left', cta: 'block',
    }),

  // ── 6. SOUTH INDIAN ARTISTIC ──────────────────────────────────────────────
  D('south-indian-artistic', 1, 'Kolam Threshold',
    'Kolam dot-grid geometry drawn in white rice flour on a deep green threshold.',
    {
      layout: 'center-stack', bg: 'kolam-green',
      palette: { bg1: '#0F3D2E', bg2: '#072318', ink: '#FFFDF4', accent: '#E8C170', soft: '#8FBFAC' },
      type: { display: 'marcellus', body: 'josefin', scale: 1.0, weight: 400, tracking: 0.1, case: 'upper', italic: false, align: 'center' },
      deco: ['kolam-dots', 'double-rule'], art: 'kolam',
      logo: 'bottom-center', cta: 'ghost',
    }),
  D('south-indian-artistic', 2, 'Gopuram Silhouette',
    'Layered gopuram skyline silhouette with a sunrise gradient and Tamil headline.',
    {
      layout: 'bottom-block', bg: 'sunrise',
      palette: { bg1: '#FFB86B', bg2: '#7A1F3D', ink: '#2A0E14', accent: '#FFF3D6', soft: '#8C3B52' },
      type: { display: 'oswald', body: 'josefin', scale: 1.04, weight: 700, tracking: 0.03, case: 'none', italic: false, align: 'center' },
      deco: ['ornament-rule', 'sun-rays'], art: 'gopuram',
      logo: 'top-center', cta: 'pill',
    }),
  D('south-indian-artistic', 3, 'Kanjeevaram Weave',
    'Zari border weave strips with a jewel-toned field and a peacock feather motif.',
    {
      layout: 'inset-frame', bg: 'weave',
      palette: { bg1: '#3B0A45', bg2: '#1A0320', ink: '#F8E9C8', accent: '#D4AF37', soft: '#A97CB0' },
      type: { display: 'playfair', body: 'inter', scale: 0.98, weight: 700, tracking: 0.02, case: 'none', italic: false, align: 'center' },
      deco: ['zari-border', 'sparkles'], art: 'peacock',
      logo: 'top-center', cta: 'underline',
    }),
  D('south-indian-artistic', 4, 'Bharatanatyam Line',
    'Single-weight dance-figure lines with a warm terracotta panel and a stamp CTA.',
    {
      layout: 'split-left', bg: 'terracotta-panel',
      palette: { bg1: '#C6714B', bg2: '#8A3F27', ink: '#FFF6EA', accent: '#2F1B12', soft: '#E7B79C' },
      type: { display: 'cormorant', body: 'manrope', scale: 1.0, weight: 600, tracking: 0.01, case: 'none', italic: true, align: 'left' },
      deco: ['ornament-rule', 'corner-brackets'], art: 'dancer',
      logo: 'bottom-left', cta: 'stamp',
    }),
  D('south-indian-artistic', 5, 'Banana Leaf Hearth',
    'Banana-leaf green field with a warm brass festival plate and Tamil-style caps.',
    {
      layout: 'floating-card', bg: 'leaf',
      palette: { bg1: '#0B3B24', bg2: '#062518', ink: '#FFF9E8', accent: '#F2A007', soft: '#93B79F' },
      type: { display: 'tenor', body: 'josefin', scale: 0.94, weight: 400, tracking: 0.12, case: 'upper', italic: false, align: 'center' },
      deco: ['leaf-veins', 'dot-rule'], art: 'kalasam',
      logo: 'bottom-center', cta: 'block',
    }),

  // ── 7. CINEMATIC ──────────────────────────────────────────────────────────
  D('cinematic', 1, 'Film Still',
    'Letterboxed ultra-wide composition with volumetric light and credit-style type.',
    {
      layout: 'strip-top-bottom', bg: 'volumetric',
      palette: { bg1: '#0A0B0D', bg2: '#1A1D22', ink: '#F5F1E8', accent: '#E2B04A', soft: '#8C8F96' },
      type: { display: 'oswald', body: 'inter', scale: 1.16, weight: 600, tracking: 0.08, case: 'upper', italic: false, align: 'center' },
      deco: ['letterbox', 'sparkles'], art: 'constellation',
      logo: 'credit-bar', cta: 'underline',
    }),
  D('cinematic', 2, 'Golden Hour Backlight',
    'Warm backlit haze with a huge soft sun and low-set title mass.',
    {
      layout: 'bottom-block', bg: 'golden-hour',
      palette: { bg1: '#F6B26B', bg2: '#7C2D12', ink: '#1C0F07', accent: '#FFF3D4', soft: '#8A4A22' },
      type: { display: 'dmserif', body: 'inter', scale: 1.08, weight: 400, tracking: -0.01, case: 'none', italic: true, align: 'left' },
      deco: ['letterbox', 'sun-rays'], art: 'line-sun',
      logo: 'credit-bar', cta: 'ghost',
    }),
  D('cinematic', 3, 'Noir Spotlight',
    'Hard monochrome spotlight, deep blacks and a narrow tracking-wide title.',
    {
      layout: 'center-stack', bg: 'noir-spot',
      palette: { bg1: '#08090A', bg2: '#141619', ink: '#F2F3F5', accent: '#C9CDD2', soft: '#6B7076' },
      type: { display: 'syncopate', body: 'inter', scale: 0.9, weight: 700, tracking: 0.22, case: 'upper', italic: false, align: 'center' },
      deco: ['letterbox', 'crosshair'], art: null,
      logo: 'credit-bar', cta: 'ghost',
    }),
  D('cinematic', 4, 'Starfield Epic',
    'Deep space starfield with a rising horizon arc and a wide-tracked epic title.',
    {
      layout: 'corner-anchor', bg: 'starfield',
      palette: { bg1: '#040B1C', bg2: '#0B1836', ink: '#E8F1FF', accent: '#8AB4F8', soft: '#6C7FA3' },
      type: { display: 'cinzel', body: 'inter', scale: 1.0, weight: 400, tracking: 0.16, case: 'upper', italic: false, align: 'right' },
      deco: ['sparkles', 'arc'], art: 'planet-arc',
      logo: 'credit-bar', cta: 'pill',
    }),
  D('cinematic', 5, 'Smoke & Ember',
    'Plume smoke with ember sparks and a warm ivory serif title over black.',
    {
      layout: 'diagonal-band', bg: 'smoke',
      palette: { bg1: '#0B0A09', bg2: '#2A1A12', ink: '#F7E9D7', accent: '#E2723B', soft: '#8A7566' },
      type: { display: 'cormorant', body: 'manrope', scale: 1.06, weight: 700, tracking: 0.02, case: 'none', italic: false, align: 'left' },
      deco: ['ember-dots', 'letterbox'], art: 'flame',
      logo: 'credit-bar', cta: 'block',
    }),

  // ── 8. PREMIUM TYPOGRAPHY ─────────────────────────────────────────────────
  D('premium-typography', 1, 'Giant Serif Bleed',
    'Headline set so large it bleeds past both edges, with a small deck below.',
    {
      layout: 'center-stack', bg: 'flat-ink',
      palette: { bg1: '#191512', bg2: '#241E19', ink: '#FBF3E4', accent: '#D9B26A', soft: '#8C8175' },
      type: { display: 'bodoni', body: 'inter', scale: 1.42, weight: 900, tracking: -0.045, case: 'none', italic: false, align: 'center' },
      deco: ['hairline-column', 'dot-rule'], art: null,
      logo: 'bottom-center', cta: 'underline',
    }),
  D('premium-typography', 2, 'Stacked Condensed',
    'Three stacked condensed lines filling the frame, numeral accent rail.',
    {
      layout: 'strip-top-bottom', bg: 'two-tone-dark',
      palette: { bg1: '#101010', bg2: '#1E1E1E', ink: '#F2F2F0', accent: '#F04E23', soft: '#7A7A76' },
      type: { display: 'bebas', body: 'grotesk', scale: 1.3, weight: 400, tracking: 0.01, case: 'upper', italic: false, align: 'left' },
      deco: ['index-number', 'dot-rule'], art: null,
      logo: 'top-left', cta: 'block',
    }),
  D('premium-typography', 3, 'Vertical Spine',
    'Headline rotated on the left spine with horizontal deck lines to the right.',
    {
      layout: 'rotated-side', bg: 'paper-rule',
      palette: { bg1: '#F4F1EA', bg2: '#E3DED2', ink: '#151310', accent: '#5A3E2B', soft: '#8B8478' },
      type: { display: 'playfair', body: 'josefin', scale: 1.1, weight: 900, tracking: 0.06, case: 'upper', italic: false, align: 'left' },
      deco: ['hairline-column', 'index-number'], art: null,
      logo: 'bottom-left', cta: 'underline',
    }),
  D('premium-typography', 4, 'Word Mask',
    'Headline clipped inside a bold geometric shape, reversed out of a colour block.',
    {
      layout: 'emblem', bg: 'mask-block',
      palette: { bg1: '#1F2A44', bg2: '#14203A', ink: '#F4F6FA', accent: '#F2C14E', soft: '#7C89A3' },
      type: { display: 'archivo', body: 'grotesk', scale: 1.02, weight: 400, tracking: -0.03, case: 'upper', italic: false, align: 'center' },
      deco: ['accent-square', 'dot-rule'], art: null,
      logo: 'top-center', cta: 'pill',
    }),
  D('premium-typography', 5, 'Editorial Rules',
    'Six thin rules anchor a five-part type hierarchy with a bold lead paragraph.',
    {
      layout: 'editorial-2col', bg: 'flat-cream',
      palette: { bg1: '#FBF6EC', bg2: '#EFE6D4', ink: '#1A1714', accent: '#8A1C1C', soft: '#7C7466' },
      type: { display: 'montserrat', body: 'inter', scale: 0.92, weight: 800, tracking: 0.02, case: 'none', italic: false, align: 'left' },
      deco: ['rule-stack', 'drop-cap', 'stamp'], art: null,
      logo: 'top-left', cta: 'stamp',
    }),

  // ── 9. 3D GRAPHIC ─────────────────────────────────────────────────────────
  D('three-d-graphic', 1, 'Glossy Orb',
    'A single glossy orb with a soft studio shadow and a floating glass label.',
    {
      layout: 'floating-card', bg: 'studio-gradient',
      palette: { bg1: '#F5F1FF', bg2: '#D9D2F5', ink: '#1B1533', accent: '#6D28D9', soft: '#7C7397' },
      type: { display: 'outfit', body: 'manrope', scale: 0.96, weight: 800, tracking: -0.02, case: 'none', italic: false, align: 'left' },
      deco: ['glass-panel', 'dot-rule'], art: 'orb',
      logo: 'bottom-left', cta: 'pill',
    }),
  D('three-d-graphic', 2, 'Extruded Type',
    'Headline extruded with a hard offset shadow on a deep gradient stage.',
    {
      layout: 'center-stack', bg: 'stage-gradient',
      palette: { bg1: '#1B0F3B', bg2: '#090620', ink: '#FFE9A8', accent: '#7C3AED', soft: '#8A7FB0' },
      type: { display: 'anton', body: 'sora', scale: 1.24, weight: 400, tracking: 0.0, case: 'upper', italic: false, align: 'center' },
      deco: ['sparkles', 'corner-brackets'], art: 'extrude-cube',
      logo: 'top-center', cta: 'ghost',
    }),
  D('three-d-graphic', 3, 'Clay Render',
    'Soft clay-style forms in pastel peach with a matte finish and rounded type.',
    {
      layout: 'split-left', bg: 'clay',
      palette: { bg1: '#FFE8D6', bg2: '#F3C9AE', ink: '#3A2418', accent: '#E2703A', soft: '#A97F66' },
      type: { display: 'poppins', body: 'poppins', scale: 0.94, weight: 800, tracking: -0.01, case: 'none', italic: false, align: 'left' },
      deco: ['sticker-dots'], art: 'clay-blob',
      logo: 'bottom-left', cta: 'pill',
    }),
  D('three-d-graphic', 4, 'Neon Depth Field',
    'Layered neon grid receding to a horizon with a glowing headline card.',
    {
      layout: 'strip-top-bottom', bg: 'neon-grid',
      palette: { bg1: '#05010F', bg2: '#12052E', ink: '#EAF6FF', accent: '#FF3FA4', soft: '#6E5A9A' },
      type: { display: 'sora', body: 'grotesk', scale: 1.0, weight: 700, tracking: 0.03, case: 'upper', italic: false, align: 'center' },
      deco: ['glass-panel', 'crosshair'], art: 'neon-grid',
      logo: 'top-center', cta: 'ghost',
    }),
  D('three-d-graphic', 5, 'Liquid Chrome',
    'Liquid chrome ribbon on charcoal with a mirror-light title treatment.',
    {
      layout: 'rotated-side', bg: 'chrome',
      palette: { bg1: '#101113', bg2: '#1D1F23', ink: '#F7F8FA', accent: '#9AA7B5', soft: '#6B7280' },
      type: { display: 'syne', body: 'manrope', scale: 1.08, weight: 800, tracking: -0.02, case: 'none', italic: false, align: 'left' },
      deco: ['corner-brackets', 'dot-rule'], art: 'chrome-ribbon',
      logo: 'bottom-left', cta: 'underline',
    }),

  // ── 10. ABSTRACT ARTISTIC ─────────────────────────────────────────────────
  D('abstract-artistic', 1, 'Aurora Wash',
    'Soft aurora blobs with a delicate serif title and drifting sparkles.',
    {
      layout: 'center-stack', bg: 'aurora',
      palette: { bg1: '#101B33', bg2: '#062033', ink: '#F2F7FF', accent: '#7DE2D1', soft: '#7E93B5' },
      type: { display: 'dmserif', body: 'inter', scale: 1.0, weight: 400, tracking: 0.01, case: 'none', italic: false, align: 'center' },
      deco: ['sparkles', 'arc'], art: null,
      logo: 'bottom-center', cta: 'ghost',
    }),
  D('abstract-artistic', 2, 'Brush & Ink',
    'Expressive ink brush strokes with a single vermilion swipe and rough edges.',
    {
      layout: 'diagonal-band', bg: 'brush',
      palette: { bg1: '#F3EFE6', bg2: '#E2DCCF', ink: '#161616', accent: '#C0392B', soft: '#8B867B' },
      type: { display: 'syne', body: 'inter', scale: 1.04, weight: 700, tracking: -0.01, case: 'none', italic: false, align: 'left' },
      deco: ['brush-swipe', 'dot-rule'], art: 'brush-circle',
      logo: 'bottom-left', cta: 'block',
    }),
  D('abstract-artistic', 3, 'Gradient Mesh Bloom',
    'Multi-point mesh gradient bloom with a floating white card of type.',
    {
      layout: 'floating-card', bg: 'mesh-bloom',
      palette: { bg1: '#FF7A9C', bg2: '#6E4BFF', ink: '#150B24', accent: '#FFE066', soft: '#8E7BA6' },
      type: { display: 'outfit', body: 'manrope', scale: 0.94, weight: 800, tracking: -0.02, case: 'none', italic: false, align: 'left' },
      deco: ['glass-panel'], art: null,
      logo: 'bottom-left', cta: 'pill',
    }),
  D('abstract-artistic', 4, 'Topographic Silence',
    'Contour-line landscape with a quiet centred title and a wide hairlines frame.',
    {
      layout: 'inset-frame', bg: 'contour',
      palette: { bg1: '#EFF3F0', bg2: '#D6DED9', ink: '#1C2A25', accent: '#3E7A63', soft: '#7E8E87' },
      type: { display: 'italiana', body: 'josefin', scale: 0.98, weight: 400, tracking: 0.16, case: 'upper', italic: false, align: 'center' },
      deco: ['double-rule', 'dot-rule'], art: 'contour',
      logo: 'bottom-center', cta: 'underline',
    }),
  D('abstract-artistic', 5, 'Prism Spectrum',
    'Prism light splitting across black with a spectrum rule and tight modern type.',
    {
      layout: 'bottom-block', bg: 'prism',
      palette: { bg1: '#0A0A0C', bg2: '#16161B', ink: '#FAFAFA', accent: '#22C55E', soft: '#8A8A93' },
      type: { display: 'grotesk', body: 'grotesk', scale: 1.0, weight: 700, tracking: 0.04, case: 'upper', italic: false, align: 'left' },
      deco: ['spectrum-rule', 'sparkles'], art: 'prism',
      logo: 'top-left', cta: 'ghost',
    }),
];

/** Fonts the renderer may request — kept in spec form for the admin UI. */
export const DESIGN_LAYOUTS = [
  'center-stack', 'bottom-block', 'split-left', 'editorial-2col', 'inset-frame',
  'emblem', 'offset-grid', 'diagonal-band', 'strip-top-bottom', 'floating-card',
  'rotated-side', 'corner-anchor',
];

export function designCountByFamily() {
  const map = new Map();
  for (const d of DESIGNS_SEED) map.set(d.family, (map.get(d.family) || 0) + 1);
  return map;
}

if (DESIGNS_SEED.length !== 50) {
  throw new Error(`Design library must contain exactly 50 concepts, found ${DESIGNS_SEED.length}`);
}
