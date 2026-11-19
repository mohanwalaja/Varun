import { rgba, drawTracked, measure, roundRect, linearGradient, softGlow, star, sparkles } from './primitives.js';

/**
 * Decoration primitives referenced by each design spec (`spec.deco`).
 * They are drawn around the type block, never on top of the logo.
 */
export const DECORATIONS = {
  'double-rule'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.strokeStyle = rgba(p.accent, 0.85);
    ctx.lineWidth = Math.max(2, w * 0.0035);
    ctx.strokeRect(x + w * 0.045, y + h * 0.031, w * 0.91, h * 0.938);
    ctx.lineWidth = Math.max(1, w * 0.0012);
    ctx.strokeRect(x + w * 0.062, y + h * 0.043, w * 0.876, h * 0.914);
  },

  'foil-lines'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const grad = linearGradient(ctx, x, y, x + w, y + h, [[0, rgba(p.accent, 0)], [0.5, rgba(p.accent, 0.9)], [1, rgba(p.accent, 0)]]);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.5, w * 0.0018);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.08, y + h * (0.86 + i * 0.018));
      ctx.lineTo(x + w * 0.92, y + h * (0.86 + i * 0.018));
      ctx.stroke();
    }
  },

  sparkles(ctx, g, p) {
    sparkles(ctx, g.frame.x, g.frame.y, g.frame.w, g.frame.h, p.accent, g.rnd, 26);
  },

  'corner-brackets'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const inset = w * 0.05;
    const len = w * 0.075;
    ctx.strokeStyle = rgba(p.accent, 0.9);
    ctx.lineWidth = Math.max(2, w * 0.0035);
    const corners = [
      [x + inset, y + inset, 1, 1],
      [x + w - inset, y + inset, -1, 1],
      [x + inset, y + h - inset, 1, -1],
      [x + w - inset, y + h - inset, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + len * sx, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + len * sy);
      ctx.stroke();
    }
  },

  'ornament-rule'(ctx, g, p) {
    const { x, y, w } = g.frame;
    const cx = x + w / 2;
    const yy = g.ornamentY || y + g.frame.h * 0.5;
    ctx.strokeStyle = rgba(p.accent, 0.9);
    ctx.lineWidth = Math.max(1.4, w * 0.0016);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.24, yy);
    ctx.lineTo(cx - w * 0.045, yy);
    ctx.moveTo(cx + w * 0.045, yy);
    ctx.lineTo(cx + w * 0.24, yy);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, yy);
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(w * 0.022, 0, w * 0.022, w * 0.008, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(p.accent, 0.9);
      ctx.fill();
    }
    ctx.restore();
  },

  'dot-rule'(ctx, g, p) {
    // Sits at the very top of the frame: the bottom edge belongs to the
    // website line and the call to action in every layout.
    const { x, y, w, h } = g.frame;
    const yy = y + h * 0.03;
    // Stops short of the top-right corner, which carries the brand wordmark.
    for (let i = 0; i < 18; i += 1) {
      ctx.beginPath();
      ctx.fillStyle = rgba(p.accent, i % 6 === 0 ? 0.95 : 0.4);
      ctx.arc(x + w * 0.07 + (i / 17) * w * 0.5, yy, i % 6 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  'stamp'(ctx, g, p, scene) {
    // A roundel that prints the brand name must not sit on top of the real
    // lockup; when a logo occupies the top band the stamp steps aside entirely.
    const { x, y, w, h } = g.frame;
    const logo = g.logoBox;
    if (logo && logo.y < h * 0.2 && Math.abs(logo.x + logo.w / 2 - (x + w * 0.5)) < w * 0.3) return;
    const cx = x + w * 0.5;
    const cy = y + h * 0.075;
    const r = w * 0.045;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(p.accent, 0.9);
    ctx.lineWidth = Math.max(2, w * 0.003);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(p.accent, 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.font = `700 ${Math.round(r * 0.34)}px "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ASTRO', cx, cy - r * 0.16);
    ctx.fillText('SIVAM', cx, cy + r * 0.16);
    ctx.restore();
  },

  'hairline-column'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.strokeStyle = rgba(p.ink, 0.28);
    ctx.lineWidth = Math.max(1, w * 0.0012);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.075, y + h * 0.12);
    ctx.lineTo(x + w * 0.075, y + h * 0.5);
    ctx.stroke();
  },

  'grid-lines'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.strokeStyle = rgba(p.ink, 0.1);
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i += 1) {
      const yy = y + (h / 6) * i;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.06, yy);
      ctx.lineTo(x + w * 0.94, yy);
      ctx.stroke();
    }
  },

  'accent-bar'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.fillRect(x + w * 0.06, y + h * 0.245, w * 0.11, h * 0.008);
  },

  'accent-dot'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.beginPath();
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.arc(x + w * 0.5, y + h * 0.16, w * 0.012, 0, Math.PI * 2);
    ctx.fill();
  },

  'accent-square'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.fillRect(x + w * 0.455, y + h * 0.075, w * 0.09, w * 0.012);
  },

  'index-number'(ctx, g, p, scene) {
    // A quiet folio number in the top-left margin, moved inward when the logo
    // or the headline occupies that corner. The top-right belongs to the
    // wordmark and the bottom edge to the website line.
    const { x, y, w, h } = g.frame;
    const size = Math.round(w * 0.042);
    ctx.save();
    ctx.fillStyle = rgba(p.accent, 0.42);
    ctx.font = `600 ${size}px "Manrope", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const logo = g.logoBox;
    const logoTopLeft = logo && logo.y < h * 0.16 && logo.x < x + w * 0.4;
    const kickerTop = g.textBand && g.textBand.top < h * 0.16;
    const inset = logoTopLeft || kickerTop ? h * 0.075 : w * 0.004;
    ctx.fillText(String(scene?.styleNo || '01').padStart(2, '0'), x + w * 0.012, y + inset);
    ctx.fillRect(x + w * 0.012, y + inset + size * 1.08, w * 0.055, Math.max(1, w * 0.0016));
    ctx.restore();
  },

  'feature-boxes'(ctx, g, p, scene) {
    const { x, w } = g.frame;
    const items = scene?.bullets || [];
    const boxH = g.frame.h * 0.052;
    items.slice(0, 3).forEach((item, i) => {
      const yy = g.bulletStartY + i * boxH * 1.35;
      ctx.strokeStyle = rgba(p.ink, 0.18);
      ctx.lineWidth = 1;
      roundRect(ctx, x + w * 0.06, yy - boxH * 0.7, w * 0.88, boxH, 3);
      ctx.stroke();
    });
  },

  'block'(ctx, g, p) { /* blocks are part of the background recipe */ },

  blocks(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.fillRect(x + w * 0.06, y + h * 0.1, w * 0.05, h * 0.016);
    ctx.fillStyle = rgba(p.soft, 0.9);
    ctx.fillRect(x + w * 0.13, y + h * 0.1, w * 0.03, h * 0.016);
  },

  slash(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.14);
    ctx.rotate(-0.18);
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.fillRect(-w * 0.3, 0, w * 0.6, h * 0.01);
    ctx.restore();
  },

  'sticker-dots'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const colors = [p.accent, p.soft, p.ink];
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.fillStyle = rgba(colors[i % 3], 0.5);
      ctx.arc(x + w * (0.08 + g.rnd() * 0.84), y + h * (0.06 + g.rnd() * 0.16), w * (0.006 + g.rnd() * 0.012), 0, Math.PI * 2);
      ctx.fill();
    }
  },

  'flame-row'(ctx, g, p) {
    // A row of brass lamps along the top rule. The lower half of the poster is
    // occupied by the call to action and website line in every layout.
    const { x, y, w, h } = g.frame;
    const yy = (g.textBand ? y + h * 0.052 : y + h * 0.09) + h * 0.008;
    for (let i = 0; i < 9; i += 1) {
      const cx = x + w * (0.09 + i * 0.1);
      softGlow(ctx, cx, yy + w * 0.008, w * 0.026, '#ffb347', 0.42);
      ctx.beginPath();
      ctx.ellipse ? ctx.ellipse(cx, yy + w * 0.017, w * 0.019, w * 0.006, 0, 0, Math.PI * 2) : ctx.arc(cx, yy + w * 0.017, w * 0.015, 0, Math.PI * 2);
      ctx.fillStyle = rgba('#E9B949', 0.9);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, yy - w * 0.016);
      ctx.quadraticCurveTo(cx + w * 0.011, yy + w * 0.004, cx, yy + w * 0.012);
      ctx.quadraticCurveTo(cx - w * 0.011, yy + w * 0.004, cx, yy - w * 0.016);
      ctx.fillStyle = rgba('#FFE9B8', 0.98);
      ctx.fill();
    }
  },

  'kolam-dots'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const step = w * 0.032;
    for (let i = 0; i < 9; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        ctx.beginPath();
        ctx.arc(x + w * 0.5 + (i - 4) * step, y + h * (0.06 + j * 0.025), 2.2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(p.ink, 0.5);
        ctx.fill();
      }
    }
  },

  'arch-lines'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + w * (0.3 + i * 0.2), y + h * 0.1);
      ctx.quadraticCurveTo(x + w * 0.5, y + h * (0.02 + i * 0.02), x + w * (0.7 - i * 0.2), y + h * 0.1);
      ctx.strokeStyle = rgba(p.accent, 0.4);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  },

  'mehndi-border'(ctx, g, p, rnd) {
    const { x, y, w, h } = g.frame;
    ctx.strokeStyle = rgba(p.accent, 0.75);
    ctx.lineWidth = Math.max(1.4, w * 0.0016);
    for (let i = 0; i < 16; i += 1) {
      const cx = x + w * (0.06 + (i / 15) * 0.88);
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.05, w * 0.008, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.95, w * 0.008, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  },

  'powder-dots'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    for (let i = 0; i < 90; i += 1) {
      ctx.beginPath();
      ctx.fillStyle = rgba(i % 4 ? p.accent : '#ffffff', 0.08 + g.rnd() * 0.3);
      ctx.arc(x + g.rnd() * w, y + g.rnd() * h, 1 + g.rnd() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  'sun-rays'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const cx = x + w / 2;
    const cy = y + h * 0.62;
    for (let i = 0; i < 18; i += 1) {
      const a = Math.PI + (Math.PI * i) / 17;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * w * 0.12, cy + Math.sin(a) * w * 0.12);
      ctx.lineTo(cx + Math.cos(a) * w * 0.55, cy + Math.sin(a) * w * 0.55);
      ctx.strokeStyle = rgba(p.accent, 0.1);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  },

  'zari-border'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const drawZari = (yy) => {
      ctx.fillStyle = rgba(p.accent, 0.92);
      ctx.fillRect(x, yy, w, h * 0.006);
      for (let i = 0; i < 40; i += 1) {
        ctx.beginPath();
        ctx.fillStyle = rgba(p.accent, 0.75);
        ctx.arc(x + (w / 40) * (i + 0.5), yy + h * 0.009, w * 0.0035, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawZari(y + h * 0.035);
    drawZari(y + h * 0.955);
  },

  'leaf-veins'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.strokeStyle = rgba(p.accent, 0.18);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.06, y + h * (0.2 + i * 0.2));
      ctx.quadraticCurveTo(x + w * 0.3, y + h * (0.15 + i * 0.2), x + w * 0.5, y + h * (0.22 + i * 0.2));
      ctx.stroke();
    }
  },

  letterbox(ctx, g, p) {
    // Cinema bars stay clear of the website line and the call to action. The
    // studio lockup is printed *inside* the top bar (a "credit bar"), the way
    // film posters carry the production company, so nothing is knocked out.
    const { x, y, w, h } = g.frame;
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(x, y, w, h * 0.05);
    ctx.fillRect(x, y + h * 0.88, w, h * 0.12);
  },

  arc(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.15, w * 0.36, Math.PI * 0.15, Math.PI * 0.85);
    ctx.strokeStyle = rgba(p.accent, 0.35);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  },

  'ember-dots'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    for (let i = 0; i < 60; i += 1) {
      ctx.beginPath();
      ctx.fillStyle = rgba(p.accent, 0.1 + g.rnd() * 0.5);
      ctx.arc(x + g.rnd() * w, y + h * (0.55 + g.rnd() * 0.45), 0.8 + g.rnd() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  crosshair(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const px = x + w * 0.92;
    const py = y + h * 0.07;
    ctx.strokeStyle = rgba(p.accent, 0.6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px - w * 0.03, py);
    ctx.lineTo(px + w * 0.03, py);
    ctx.moveTo(px, py - w * 0.03);
    ctx.lineTo(px, py + w * 0.03);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, w * 0.022, 0, Math.PI * 2);
    ctx.stroke();
  },

  'rule-stack'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    ctx.strokeStyle = rgba(p.ink, 0.4);
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      const yy = y + h * (0.18 + i * 0.155);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.06, yy);
      ctx.lineTo(x + w * 0.94, yy);
      ctx.stroke();
    }
  },

  'drop-cap'(ctx, g, p, scene) {
    // An oversized, low-contrast initial used as an editorial watermark. It is
    // deliberately faint so it reads as a graphic device behind the copy.
    const { x, y, w, h } = g.frame;
    const first = String(scene?.subheadline || scene?.headline || '').trim().charAt(0).toUpperCase();
    if (!first) return;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = rgba(p.accent, 0.3);
    ctx.font = `400 ${Math.round(w * 0.34)}px "DM Serif Display", Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // Sits in the left margin, level with the headline, as a watermark.
    ctx.fillText(first, x + w * 0.02, y + h * 0.2);
    ctx.restore();
  },

  'glass-panel'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const px = x + w * 0.055;
    const py = y + h * 0.53;
    const pw = w * 0.89;
    const ph = h * 0.4;
    ctx.save();
    roundRect(ctx, px, py, pw, ph, w * 0.045);
    ctx.fillStyle = rgba('#ffffff', 0.16);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.4);
    ctx.lineWidth = 2;
    ctx.stroke();
    const grad = linearGradient(ctx, px, py, px + pw, py + ph, [[0, rgba('#ffffff', 0.22)], [1, rgba('#ffffff', 0)]]);
    roundRect(ctx, px, py, pw, ph, w * 0.045);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  },

  'brush-swipe'(ctx, g, p, scene) {
    // A broad calligraphic stroke traced behind the headline. The stroke stays
    // inside `g.textBand` (provided by the layout) so it never crosses the copy.
    const { x, y, w } = g.frame;
    const band = g.textBand || { top: y + g.frame.h * 0.44, height: g.frame.h * 0.13 };
    const top = band.top;
    const bandH = Math.min(band.height, g.frame.h * 0.16);
    ctx.save();
    ctx.translate(x + w * 0.5, top + bandH * 0.72);
    ctx.rotate(-0.035);
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, -bandH * 0.13);
    ctx.bezierCurveTo(-w * 0.16, -bandH * 0.34, w * 0.18, -bandH * 0.24, w * 0.4, -bandH * 0.06);
    ctx.quadraticCurveTo(w * 0.2, bandH * 0.1, -w * 0.04, bandH * 0.05);
    ctx.quadraticCurveTo(-w * 0.24, bandH * 0.18, -w * 0.36, bandH * 0.02);
    ctx.closePath();
    ctx.fillStyle = rgba(p.accent, 0.28);
    ctx.fill();
    ctx.restore();
  },


  'spectrum-rule'(ctx, g, p) {
    const { x, y, w, h } = g.frame;
    const colors = ['#EF4444', '#F59E0B', '#FDE047', '#22C55E', '#3B82F6', '#8B5CF6'];
    colors.forEach((c, i) => {
      ctx.fillStyle = rgba(c, 0.9);
      ctx.fillRect(x + (w / colors.length) * i, y + h * 0.955, w / colors.length, h * 0.0055);
    });
  },
};

export function paintDecorations(ctx, names, g, palette) {
  for (const name of names || []) {
    const fn = DECORATIONS[name];
    if (fn) {
      ctx.save();
      fn(ctx, g, palette, g.scene);
      ctx.restore();
    }
  }
}
