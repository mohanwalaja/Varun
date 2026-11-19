import {
  rgba, seeded, lighten, darken, mix, isLight, linearGradient, radialGradient,
  roundRect, grain, vignette, softGlow, star, sparkles, dots,
} from './primitives.js';

/**
 * 49 distinct background constructions. Each function composes the full-bleed
 * field for one design concept — gradients, textures, geometry, ornament or
 * photographic-style light — so no two of the 50 concepts share a background.
 */
export const BACKGROUNDS = {
  marble(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    // soft veining
    for (let i = 0; i < 14; i += 1) {
      ctx.beginPath();
      const startY = rnd() * h;
      ctx.moveTo(-40, startY);
      let x = -40;
      let y = startY;
      while (x < w + 60) {
        x += 60 + rnd() * 120;
        y += (rnd() - 0.5) * 90;
        ctx.quadraticCurveTo(x - 40, y + (rnd() - 0.5) * 60, x, y);
      }
      ctx.strokeStyle = rgba(mix(p.bg2, p.accent, 0.4), 0.1 + rnd() * 0.14);
      ctx.lineWidth = 1 + rnd() * 3;
      ctx.stroke();
    }
    const g = radialGradient(ctx, w * 0.3, h * 0.2, 0, Math.max(w, h) * 0.9, [[0, rgba('#ffffff', 0.5)], [1, rgba('#ffffff', 0)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 14);
  },

  'radial-velvet'(ctx, w, h, p) {
    ctx.fillStyle = radialGradient(ctx, w / 2, h * 0.42, 0, Math.max(w, h) * 0.95, [
      [0, mix(p.bg1, p.accent, 0.16)], [0.55, p.bg1], [1, darken(p.bg2, 0.3)],
    ]);
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 18);
    vignette(ctx, w, h, 0.55, '#000');
  },

  'paper-grain'(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const g = linearGradient(ctx, 0, 0, w, h, [[0, rgba(p.bg2, 0.35)], [0.6, rgba(p.bg1, 0)], [1, rgba(p.bg2, 0.5)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 30);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = rgba(p.accent, 0.035);
      ctx.beginPath();
      ctx.arc(w * (0.2 + rnd() * 0.6), h * (0.2 + rnd() * 0.6), Math.min(w, h) * (0.15 + rnd() * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
  },

  'duotone-panel'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rgba(darken(p.bg2, 0.2), 0.85);
    ctx.fillRect(0, 0, w * 0.18, h);
    ctx.fillStyle = rgba(darken(p.bg2, 0.2), 0.85);
    ctx.fillRect(w * 0.82, 0, w * 0.18, h);
    ctx.fillStyle = radialGradient(ctx, w / 2, h / 2, 0, Math.max(w, h) * 0.7, [[0, rgba(lighten(p.bg1, 0.2), 0.5)], [1, rgba(p.bg2, 0.1)]]);
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 20);
  },

  'foil-sweep'(ctx, w, h, p, rnd) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [
      [0, p.bg2], [0.25, p.bg1], [0.5, mix(p.bg1, '#ffffff', 0.5)], [0.72, p.bg1], [1, p.bg2],
    ]);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    for (let i = 0; i < 26; i += 1) {
      ctx.beginPath();
      const y = rnd() * h;
      ctx.moveTo(-100, y);
      ctx.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 200, w * 0.7, y + (rnd() - 0.5) * 200, w + 100, y + (rnd() - 0.5) * 120);
      ctx.strokeStyle = rgba('#ffffff', 0.06 + rnd() * 0.12);
      ctx.lineWidth = 2 + rnd() * 22;
      ctx.stroke();
    }
    ctx.restore();
    grain(ctx, w, h, 16);
  },

  'rule-grid'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = rgba(p.ink, 0.07);
    ctx.lineWidth = 1;
    const cols = 8;
    for (let i = 1; i < cols; i += 1) {
      const x = (w / cols) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(p.accent, 0.5);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.13);
    ctx.lineTo(w, h * 0.13);
    ctx.stroke();
    ctx.fillStyle = rgba(p.bg2, 0.9);
    ctx.fillRect(0, 0, w, h * 0.13);
  },

  'flat-navy'(ctx, w, h, p) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w * 0.4, h, [[0, mix(p.bg1, '#ffffff', 0.05)], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    softGlow(ctx, w * 0.85, h * 0.12, w * 0.6, p.accent, 0.12);
    grain(ctx, w, h, 12);
  },

  'two-tone-band'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = p.bg2;
    ctx.fillRect(0, 0, w, h * 0.34);
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.fillRect(0, h * 0.34, w, 6);
    ctx.fillStyle = rgba(p.bg2, 0.06);
    for (let i = 0; i < 5; i += 1) ctx.fillRect(0, h * (0.45 + i * 0.1), w, 1);
  },

  blueprint(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = rgba(p.accent, 0.16);
    ctx.lineWidth = 1;
    const step = w / 16;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(p.accent, 0.4);
    ctx.lineWidth = 2;
    ctx.strokeRect(step * 2, step * 2, w - step * 4, h - step * 4);
    softGlow(ctx, w * 0.75, h * 0.3, w * 0.5, p.accent, 0.14);
  },

  'flat-cream'(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    // A warm cream page with a single printed fold shadow, used by the
    // editorial rule-stack concept.
    const g = linearGradient(ctx, 0, 0, 0, h, [[0, rgba(p.bg2, 0.55)], [0.18, rgba(p.bg1, 0)], [0.85, rgba(p.bg1, 0)], [1, rgba(p.bg2, 0.7)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = rgba(p.accent, 0.18);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
    grain(ctx, w, h, 26);
  },

  'paper-flat'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 16);
    const g = linearGradient(ctx, 0, h * 0.5, 0, h, [[0, rgba(p.bg2, 0)], [1, rgba(p.bg2, 0.55)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  },

  bone(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = rgba(p.bg2, 0.3 + rnd() * 0.2);
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, w * (0.2 + rnd() * 0.3), h * (0.1 + rnd() * 0.2), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    grain(ctx, w, h, 24);
  },

  whitespace(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rgba(p.bg2, 0.7);
    ctx.fillRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
    ctx.fillStyle = p.bg1;
    ctx.fillRect(w * 0.062, h * 0.062, w * 0.876, h * 0.876);
  },

  wash(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = Math.min(w, h) * (0.1 + rnd() * 0.35);
      const g = radialGradient(ctx, x, y, 0, r, [[0, rgba(p.bg2, 0.55)], [1, rgba(p.bg2, 0)]]);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    grain(ctx, w, h, 20);
  },

  'faint-grid'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = rgba(p.ink, 0.06);
    ctx.lineWidth = 1;
    const step = w / 12;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    const stepY = w / 12;
    for (let y = stepY; y < h; y += stepY) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(p.bg2, 0.5);
    ctx.fillRect(0, h * 0.5 - 2, w, 4);
  },

  bauhaus(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = p.soft;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.26, w * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.ink;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w * 0.42, h * 0.62);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba(p.bg1, 0.95);
    ctx.fillRect(w * 0.1, h * 0.11, w * 0.3, h * 0.05);
    ctx.fillStyle = p.accent;
    ctx.fillRect(w * 0.1, h * 0.18, w * 0.18, h * 0.025);
    grain(ctx, w, h, 12);
  },

  isometric(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const s = w / 14;
    ctx.save();
    ctx.translate(w / 2, h * 0.48);
    ctx.strokeStyle = rgba(p.accent, 0.22);
    ctx.lineWidth = 1.6;
    for (let i = -10; i <= 10; i += 1) {
      for (let j = -10; j <= 10; j += 1) {
        const x = (i - j) * s * 0.87;
        const y = (i + j) * s * 0.5;
        if (Math.abs(x) > w * 0.8 || Math.abs(y) > h * 0.9) continue;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + s * 0.87, y + s * 0.5);
        ctx.lineTo(x, y + s);
        ctx.lineTo(x - s * 0.87, y + s * 0.5);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
    softGlow(ctx, w * 0.5, h * 0.5, w * 0.7, p.accent, 0.1);
  },

  halftone(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const g = radialGradient(ctx, w * 0.7, h * 0.25, 0, w * 0.8, [[0, rgba(p.bg2, 0.95)], [1, rgba(p.bg2, 0)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const step = Math.max(10, Math.round(w / 46));
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const dist = Math.hypot(x - w * 0.7, y - h * 0.25) / (w * 0.8);
        const r = Math.max(0, (1 - dist) * step * 0.46);
        if (r < 0.5) continue;
        ctx.beginPath();
        ctx.fillStyle = rgba(p.accent, 0.5);
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },

  concentric(ctx, w, h, p) {
    ctx.fillStyle = p.bg2;
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h * 0.46;
    for (let i = 22; i > 0; i -= 1) {
      ctx.beginPath();
      ctx.strokeStyle = rgba(p.accent, 0.05 + (i / 22) * 0.16);
      ctx.lineWidth = 2;
      ctx.arc(cx, cy, (i / 22) * Math.max(w, h) * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }
    softGlow(ctx, cx, cy, w * 0.6, p.accent, 0.2);
    vignette(ctx, w, h, 0.5);
  },

  terrazzo(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const colors = [p.accent, p.soft, p.bg2, mix(p.accent, p.bg1, 0.6), mix(p.soft, '#ffffff', 0.4)];
    for (let i = 0; i < 220; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 3 + rnd() * 14;
      ctx.fillStyle = rgba(colors[Math.floor(rnd() * colors.length)], 0.55 + rnd() * 0.4);
      ctx.beginPath();
      const sides = 3 + Math.floor(rnd() * 3);
      for (let s = 0; s < sides; s += 1) {
        const a = (Math.PI * 2 * s) / sides + rnd();
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r * (0.6 + rnd() * 0.6);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    grain(ctx, w, h, 18);
  },

  'lamp-field'(ctx, w, h, p) {
    ctx.fillStyle = radialGradient(ctx, w / 2, h * 0.62, 0, Math.max(w, h), [[0, mix(p.bg1, '#ff9d2e', 0.2)], [0.6, p.bg1], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    const rows = 3;
    for (let r = 0; r < rows; r += 1) {
      const y = h * (0.82 + r * 0.05);
      const count = 5 + r * 2;
      for (let i = 0; i < count; i += 1) {
        const x = (w / (count + 1)) * (i + 1);
        const scale = 1 - r * 0.18;
        // brass bowl
        ctx.fillStyle = rgba('#8a5a14', 0.85);
        ctx.beginPath();
        ctx.ellipse(x, y, 26 * scale * (w / 1080), 12 * scale * (w / 1080), 0, 0, Math.PI * 2);
        ctx.fill();
        softGlow(ctx, x, y - 18 * (w / 1080), 60 * (w / 1080) * scale, '#ffb347', 0.5 - r * 0.1);
        // flame
        const fh = 18 * scale * (w / 1080);
        ctx.fillStyle = rgba('#ffd27a', 0.9);
        ctx.beginPath();
        ctx.moveTo(x, y - 20 * (w / 1080) - fh);
        ctx.quadraticCurveTo(x + 7 * (w / 1080), y - 22 * (w / 1080), x, y - 12 * (w / 1080));
        ctx.quadraticCurveTo(x - 7 * (w / 1080), y - 22 * (w / 1080), x, y - 20 * (w / 1080) - fh);
        ctx.fill();
      }
    }
    vignette(ctx, w, h, 0.55, '#1a0305');
    grain(ctx, w, h, 16);
  },

  rangoli(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h * 0.44;
    const R = Math.min(w, h) * 0.42;
    for (let ring = 6; ring >= 1; ring -= 1) {
      const rr = (R * ring) / 6;
      const petals = 8 + ring * 4;
      ctx.beginPath();
      for (let i = 0; i <= petals; i += 1) {
        const a = (Math.PI * 2 * i) / petals;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const ma = (Math.PI * 2 * (i - 0.5)) / petals;
          ctx.quadraticCurveTo(cx + Math.cos(ma) * rr * 1.18, cy + Math.sin(ma) * rr * 1.06, px, py);
        }
      }
      ctx.closePath();
      ctx.strokeStyle = rgba(ring % 2 ? p.accent : p.soft, 0.35);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = rgba(ring % 2 ? p.accent : p.bg2, 0.1);
      ctx.fill();
    }
    // kolam dots
    for (let gx = 0; gx <= 8; gx += 1) {
      for (let gy = 0; gy <= 8; gy += 1) {
        const d = Math.hypot(gx - 4, (gy - 4) * 1.1);
        if (d > 5) continue;
        ctx.fillStyle = rgba(p.ink, 0.18);
        ctx.beginPath();
        ctx.arc(cx + (gx - 4) * R * 0.22, cy + (gy - 4) * R * 0.22, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    grain(ctx, w, h, 14);
  },

  'temple-arch'(ctx, w, h, p) {
    ctx.fillStyle = radialGradient(ctx, w / 2, h * 0.3, 0, Math.max(w, h), [[0, mix(p.bg1, p.accent, 0.15)], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    // arches
    const n = 5;
    for (let i = 0; i < n; i += 1) {
      const aw = w / (n + 1);
      const x = aw * (i + 1);
      const archH = h * 0.42;
      ctx.beginPath();
      ctx.moveTo(x - aw * 0.34, h * 0.9);
      ctx.lineTo(x - aw * 0.34, h * 0.9 - archH * 0.55);
      ctx.quadraticCurveTo(x, h * 0.9 - archH * 1.25, x + aw * 0.34, h * 0.9 - archH * 0.55);
      ctx.lineTo(x + aw * 0.34, h * 0.9);
      ctx.closePath();
      ctx.strokeStyle = rgba(p.accent, i === 2 ? 0.55 : 0.22);
      ctx.lineWidth = i === 2 ? 3 : 2;
      ctx.stroke();
      if (i === 2) {
        ctx.fillStyle = rgba(p.accent, 0.06);
        ctx.fill();
      }
    }
    ctx.strokeStyle = rgba(p.accent, 0.4);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.9);
    ctx.lineTo(w, h * 0.9);
    ctx.stroke();
    vignette(ctx, w, h, 0.45, '#000010');
  },

  mehndi(ctx, w, h, p, rnd) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [[0, p.bg1], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 90; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 8 + rnd() * 46;
      ctx.strokeStyle = rgba(p.ink, 0.28);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (Math.PI * 2 * k) / 6;
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    vignette(ctx, w, h, 0.4, '#2a1004');
  },

  'powder-burst'(ctx, w, h, p, rnd) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [[0, p.bg1], [0.6, mix(p.bg1, p.bg2, 0.55)], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    for (let burst = 0; burst < 4; burst += 1) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      for (let i = 0; i < 220; i += 1) {
        const a = rnd() * Math.PI * 2;
        const d = Math.pow(rnd(), 0.6) * Math.min(w, h) * 0.55;
        const r = 1 + rnd() * 5;
        ctx.fillStyle = rgba(i % 3 ? p.accent : p.ink, 0.05 + rnd() * 0.18);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    grain(ctx, w, h, 22);
  },

  'kolam-green'(ctx, w, h, p) {
    ctx.fillStyle = radialGradient(ctx, w / 2, h * 0.45, 0, Math.max(w, h), [[0, p.bg1], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    // rice-flour kolam lattice
    const grid = 6;
    const step = w / (grid + 1);
    ctx.strokeStyle = rgba(p.ink, 0.85);
    ctx.lineWidth = 3;
    for (let i = 1; i <= grid; i += 1) {
      for (let j = 1; j <= grid; j += 1) {
        const x = step * i;
        const y = step * j;
        ctx.beginPath();
        ctx.arc(x, y, step * 0.09, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = rgba(p.ink, 0.6);
    ctx.lineWidth = 2;
    for (let i = 1; i < grid; i += 1) {
      ctx.beginPath();
      ctx.moveTo(step * i, step);
      ctx.bezierCurveTo(step * (i + 1), step * 2, step * (i - 1), step * 3, step * i, step * 4);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(p.accent, 0.5);
    ctx.strokeRect(step * 0.5, step * 0.5, w - step, h - step);
    vignette(ctx, w, h, 0.5, '#02130c');
  },

  sunrise(ctx, w, h, p) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h, [[0, p.bg2], [0.45, mix(p.bg2, p.bg1, 0.6)], [0.8, p.bg1], [1, mix(p.bg1, '#ffffff', 0.35)]]);
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h * 0.62;
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.16, 0, Math.PI * 2);
    ctx.fill();
    softGlow(ctx, cx, cy, w * 0.42, p.accent, 0.45);
    for (let i = 0; i < 16; i += 1) {
      const a = Math.PI + (Math.PI * i) / 15;
      ctx.strokeStyle = rgba(p.accent, 0.16);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * w * 0.19, cy + Math.sin(a) * w * 0.19);
      ctx.lineTo(cx + Math.cos(a) * w * 0.6, cy + Math.sin(a) * w * 0.6);
      ctx.stroke();
    }
    vignette(ctx, w, h, 0.42, '#2a0e14');
  },

  weave(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const band = h * 0.055;
    const drawBand = (y) => {
      ctx.fillStyle = rgba(p.accent, 0.9);
      ctx.fillRect(0, y, w, band);
      ctx.fillStyle = rgba(p.bg2, 0.9);
      for (let x = 0; x < w; x += band * 1.6) ctx.fillRect(x, y + band * 0.35, band * 0.8, band * 0.3);
      ctx.fillStyle = rgba(p.accent, 0.95);
      for (let x = 0; x < w; x += band * 1.6) {
        ctx.beginPath();
        ctx.arc(x + band * 0.4, y + band * 0.5, band * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    for (let i = 0; i < 4; i += 1) {
      // subtle woven texture in the field
      ctx.fillStyle = rgba(p.ink, 0.04);
      ctx.fillRect(0, h * 0.2 + i * h * 0.16, w, 2);
    }
    drawBand(h * 0.055);
    drawBand(h * 0.845);
    softGlow(ctx, w * 0.5, h * 0.45, w * 0.7, p.accent, 0.12);
  },

  'terracotta-panel'(ctx, w, h, p) {
    ctx.fillStyle = p.bg2;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w * 0.62, h);
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.fillRect(w * 0.62, 0, w * 0.012, h);
    grain(ctx, w, h, 26);
  },

  leaf(ctx, w, h, p, rnd) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [[0, p.bg1], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    for (let k = 0; k < 9; k += 1) {
      const angle = (Math.PI * 2 * k) / 9;
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = rgba(p.ink, 0.12);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(w * 0.2, -h * 0.1, w * 0.55, 0);
      ctx.stroke();
      for (let v = 1; v < 9; v += 1) {
        const t = v / 9;
        const x = w * 0.55 * t;
        const y = -Math.sin(Math.PI * t) * h * 0.055 * t;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w * 0.05, y - h * 0.03);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    vignette(ctx, w, h, 0.4);
  },

  volumetric(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i += 1) {
      ctx.save();
      ctx.translate(w * (0.2 + i * 0.1), h * 0.05);
      ctx.rotate(-0.35 + i * 0.06);
      const g = linearGradient(ctx, 0, 0, 0, h, [[0, rgba(p.accent, 0.16)], [1, rgba(p.accent, 0)]]);
      ctx.fillStyle = g;
      ctx.fillRect(-w * 0.06, 0, w * 0.1, h);
      ctx.restore();
    }
    softGlow(ctx, w * 0.5, h * 0.18, w * 0.7, p.accent, 0.3);
    vignette(ctx, w, h, 0.6);
  },

  'golden-hour'(ctx, w, h, p) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h, [[0, mix(p.bg2, '#2b1108', 0.5)], [0.4, p.bg2], [0.75, p.bg1], [1, mix(p.bg1, '#ffffff', 0.25)]]);
    ctx.fillRect(0, 0, w, h);
    softGlow(ctx, w * 0.62, h * 0.3, w * 0.45, '#ffe3ac', 0.6);
    softGlow(ctx, w * 0.62, h * 0.3, w * 0.2, '#fff7e0', 0.8);
    grain(ctx, w, h, 22);
  },

  'noir-spot'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const g = radialGradient(ctx, w * 0.5, h * 0.42, 0, w * 0.75, [[0, rgba('#ffffff', 0.16)], [0.55, rgba('#ffffff', 0.05)], [1, rgba('#000000', 0.2)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    vignette(ctx, w, h, 0.8, '#000');
    grain(ctx, w, h, 26);
  },

  starfield(ctx, w, h, p, rnd) {
    ctx.fillStyle = radialGradient(ctx, w * 0.7, h * 0.25, 0, Math.max(w, h), [[0, mix(p.bg2, p.accent, 0.12)], [1, p.bg1]]);
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = rnd() * 1.7;
      ctx.fillStyle = rgba('#ffffff', 0.15 + rnd() * 0.75);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    sparkles(ctx, 0, 0, w, h, p.accent, rnd, 12);
    vignette(ctx, w, h, 0.5, '#01040d');
  },

  smoke(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i += 1) {
      const x = rnd() * w;
      const y = h * (0.4 + rnd() * 0.6);
      const r = Math.min(w, h) * (0.08 + rnd() * 0.3);
      const g = radialGradient(ctx, x, y, 0, r, [[0, rgba(p.bg2, 0.35)], [1, rgba(p.bg2, 0)]]);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 70; i += 1) {
      ctx.fillStyle = rgba(p.accent, 0.1 + rnd() * 0.6);
      ctx.beginPath();
      ctx.arc(rnd() * w, h * (0.5 + rnd() * 0.5), 0.8 + rnd() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    vignette(ctx, w, h, 0.7, '#000');
  },

  'flat-ink'(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const g = linearGradient(ctx, 0, 0, w, h, [[0, rgba(p.bg2, 0.9)], [1, rgba(p.bg1, 0)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 22);
  },

  'two-tone-dark'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = p.bg2;
    ctx.fillRect(w * 0.58, 0, w * 0.42, h);
    ctx.fillStyle = p.accent;
    ctx.fillRect(w * 0.58 - w * 0.006, 0, w * 0.012, h);
  },

  'paper-rule'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = rgba(p.ink, 0.12);
    ctx.lineWidth = 1;
    for (let y = h * 0.08; y < h; y += h * 0.026) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(p.bg2, 0.5);
    ctx.fillRect(0, 0, w, h * 0.05);
  },

  'mask-block'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h * 0.46);
    ctx.rotate(-0.08);
    ctx.fillStyle = p.accent;
    ctx.fillRect(-w * 0.46, -h * 0.16, w * 0.92, h * 0.32);
    ctx.restore();
    ctx.fillStyle = rgba(p.bg2, 0.8);
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
  },

  'studio-gradient'(ctx, w, h, p) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [[0, p.bg1], [0.6, p.bg2], [1, mix(p.bg2, p.accent, 0.18)]]);
    ctx.fillRect(0, 0, w, h);
    softGlow(ctx, w * 0.72, h * 0.24, w * 0.5, '#ffffff', 0.55);
    grain(ctx, w, h, 10);
  },

  'stage-gradient'(ctx, w, h, p) {
    ctx.fillStyle = radialGradient(ctx, w * 0.5, h * 0.72, 0, Math.max(w, h), [[0, mix(p.bg1, p.accent, 0.25)], [0.55, p.bg1], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    // stage floor
    ctx.fillStyle = rgba('#000000', 0.35);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.86);
    ctx.lineTo(w, h * 0.86);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    softGlow(ctx, w * 0.5, h * 0.8, w * 0.5, p.accent, 0.28);
    vignette(ctx, w, h, 0.55, '#05020f');
  },

  clay(ctx, w, h, p) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [[0, p.bg1], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    softGlow(ctx, w * 0.25, h * 0.2, w * 0.42, '#ffffff', 0.4);
    softGlow(ctx, w * 0.8, h * 0.78, w * 0.4, p.accent, 0.18);
    grain(ctx, w, h, 12);
  },

  'neon-grid'(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const horizon = h * 0.58;
    const g = radialGradient(ctx, w / 2, horizon, 0, w * 0.8, [[0, rgba(p.accent, 0.55)], [0.4, rgba('#7C3AED', 0.25)], [1, rgba(p.bg1, 0)]]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, horizon);
    ctx.strokeStyle = rgba(p.accent, 0.55);
    for (let i = 0; i <= 20; i += 1) {
      const x = (i / 20) * w;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(w / 2 + (x - w / 2) * 0.08, horizon);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i += 1) {
      const t = i / 14;
      const y = horizon + Math.pow(t, 2.1) * (h - horizon);
      ctx.strokeStyle = rgba(p.accent, 0.2 + t * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(p.bg2, 0.6);
    ctx.fillRect(0, horizon - 2, w, 4);
    vignette(ctx, w, h, 0.5, '#020008');
  },

  chrome(ctx, w, h, p, rnd) {
    ctx.fillStyle = linearGradient(ctx, 0, 0, w, h, [[0, p.bg1], [0.5, mix(p.bg1, '#ffffff', 0.08)], [1, p.bg2]]);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      const y = h * (0.3 + i * 0.1);
      ctx.moveTo(-50, y);
      ctx.bezierCurveTo(w * 0.3, y - 160 * (w / 1080), w * 0.65, y + 160 * (w / 1080), w + 50, y - 40);
      const grd = linearGradient(ctx, 0, y - 100, w, y + 100, [[0, rgba('#ffffff', 0)], [0.5, rgba(p.accent, 0.28)], [1, rgba('#ffffff', 0)]]);
      ctx.strokeStyle = grd;
      ctx.lineWidth = 10 + i * 9;
      ctx.stroke();
    }
    ctx.restore();
    grain(ctx, w, h, 14);
  },

  aurora(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg2;
    ctx.fillRect(0, 0, w, h);
    const blobs = [
      [0.25, 0.3, p.accent, 0.5],
      [0.7, 0.2, '#5EEAD4', 0.4],
      [0.5, 0.7, '#8B5CF6', 0.42],
      [0.15, 0.8, '#38BDF8', 0.35],
    ];
    for (const [bx, by, color, alpha] of blobs) {
      for (let i = 0; i < 4; i += 1) {
        const x = w * bx + (rnd() - 0.5) * w * 0.25;
        const y = h * by + (rnd() - 0.5) * h * 0.25;
        const r = Math.min(w, h) * (0.3 + rnd() * 0.3);
        const g = radialGradient(ctx, x, y, 0, r, [[0, rgba(color, alpha)], [1, rgba(color, 0)]]);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.fillStyle = rgba(p.bg1, 0.45);
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 18);
  },

  brush(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i += 1) {
      ctx.save();
      ctx.translate(rnd() * w, rnd() * h);
      ctx.rotate(-0.4 + rnd() * 0.8);
      const bw = w * (0.3 + rnd() * 0.6);
      const bh = h * (0.03 + rnd() * 0.1);
      ctx.fillStyle = rgba(i === 2 ? p.accent : p.ink, 0.06 + rnd() * 0.12);
      ctx.beginPath();
      ctx.moveTo(-bw / 2, -bh / 2);
      ctx.quadraticCurveTo(0, -bh, bw / 2, -bh / 2.6);
      ctx.quadraticCurveTo(bw * 0.2, bh, -bw / 2, bh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    grain(ctx, w, h, 28);
  },

  'mesh-bloom'(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg2;
    ctx.fillRect(0, 0, w, h);
    const stops = [p.bg1, mix(p.bg1, p.bg2, 0.5), p.accent, '#FFE066', '#A78BFA'];
    for (let i = 0; i < 16; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = Math.min(w, h) * (0.18 + rnd() * 0.4);
      const color = stops[Math.floor(rnd() * stops.length)];
      const g = radialGradient(ctx, x, y, 0, r, [[0, rgba(color, 0.6)], [1, rgba(color, 0)]]);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.filter = 'blur(0px)';
    grain(ctx, w, h, 14);
  },

  contour(ctx, w, h, p, rnd) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i += 1) {
      ctx.beginPath();
      const baseY = h * 0.2 + i * (h * 0.024);
      ctx.moveTo(-20, baseY);
      for (let x = 0; x <= w + 20; x += w / 12) {
        const y = baseY + Math.sin((x / w) * Math.PI * 3 + i * 0.5) * (h * 0.02) + (rnd() - 0.5) * 6;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(p.ink, 0.1 + (i / 28) * 0.18);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    grain(ctx, w, h, 20);
  },

  prism(ctx, w, h, p) {
    ctx.fillStyle = p.bg1;
    ctx.fillRect(0, 0, w, h);
    const colors = ['#EF4444', '#F59E0B', '#FDE047', '#22C55E', '#3B82F6', '#8B5CF6'];
    ctx.save();
    ctx.translate(w * 0.5, h * 0.34);
    ctx.rotate(-0.22);
    colors.forEach((c, i) => {
      const g = linearGradient(ctx, -w * 0.4, 0, w * 0.6, 0, [[0, rgba(c, 0)], [0.6, rgba(c, 0.32)], [1, rgba(c, 0)]]);
      ctx.fillStyle = g;
      ctx.fillRect(-w * 0.6, i * h * 0.028 - h * 0.06, w * 1.2, h * 0.02);
    });
    ctx.restore();
    softGlow(ctx, w * 0.5, h * 0.34, w * 0.3, '#ffffff', 0.22);
    vignette(ctx, w, h, 0.55);
  },
};

export function paintBackground(ctx, w, h, spec, palette, seed) {
  const fn = BACKGROUNDS[spec.bg];
  const rnd = seeded(seed);
  ctx.save();
  if (fn) fn(ctx, w, h, palette, rnd);
  else {
    ctx.fillStyle = palette.bg1;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  return Boolean(fn);
}

export const BACKGROUND_KEYS = Object.keys(BACKGROUNDS);
