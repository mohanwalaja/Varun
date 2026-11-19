import { rgba, seeded, lighten, darken, mix, linearGradient, radialGradient, softGlow, star, sparkles, dots } from './primitives.js';

/**
 * Procedural artwork. Every illustration is drawn with vectors at the final
 * resolution, so posters stay crisp at 1080×1350 and beyond — no clip art,
 * no bitmap placeholders. Each family uses different primitives, which is what
 * makes the concepts read as separately art-directed.
 */
export const ARTWORK = {
  mandala(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const R = Math.min(w, h) * 0.46;
    ctx.save();
    ctx.translate(cx, cy);
    const rings = 5;
    for (let r = rings; r >= 1; r -= 1) {
      const rr = (R * r) / rings;
      const petals = 6 + r * 3;
      ctx.beginPath();
      for (let i = 0; i <= petals; i += 1) {
        const a = (Math.PI * 2 * i) / petals;
        const a2 = (Math.PI * 2 * (i - 0.5)) / petals;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.quadraticCurveTo(Math.cos(a2) * rr * 1.22, Math.sin(a2) * rr * 1.22, px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = rgba(r % 2 ? p.accent : p.ink, 0.16 + r * 0.05);
      ctx.lineWidth = 1.4 + r * 0.3;
      ctx.stroke();
      ctx.fillStyle = rgba(r % 2 ? p.accent : p.bg2, 0.05);
      ctx.fill();
    }
    // inner star
    star(ctx, 0, 0, R * 0.22, p.accent, 8, 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.fill();
    ctx.restore();
  },

  constellation(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const nodes = [];
    for (let i = 0; i < 16; i += 1) {
      nodes.push({ x: x + w * (0.08 + rnd() * 0.84), y: y + h * (0.08 + rnd() * 0.84), r: 1.4 + rnd() * 2.6 });
    }
    ctx.save();
    for (let i = 0; i < nodes.length - 1; i += 1) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist > Math.min(w, h) * 0.5) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = rgba(p.accent, 0.28);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    for (const n of nodes) {
      softGlow(ctx, n.x, n.y, n.r * 12, p.accent, 0.3);
      ctx.beginPath();
      ctx.fillStyle = rgba('#ffffff', 0.9);
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  lotus(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h * 0.62;
    const R = Math.min(w, h) * 0.42;
    ctx.save();
    // layered petals
    for (let layer = 3; layer >= 1; layer -= 1) {
      const petals = 5 + layer * 2;
      const rr = R * (0.5 + layer * 0.22);
      for (let i = 0; i < petals; i += 1) {
        const a = -Math.PI / 2 + (Math.PI * 2 * i) / petals + layer * 0.2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(rr * 0.28, -rr * 0.5, -rr * 0.28, -rr * 0.92, 0, -rr);
        ctx.bezierCurveTo(rr * 0.28, -rr * 0.92, -rr * 0.28, -rr * 0.5, 0, 0);
        ctx.fillStyle = rgba(layer === 1 ? p.accent : p.ink, layer === 1 ? 0.85 : 0.16 + layer * 0.06);
        ctx.fill();
        ctx.strokeStyle = rgba(p.accent, 0.45);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }
    softGlow(ctx, cx, cy - R * 0.3, R * 1.2, p.accent, 0.25);
    ctx.restore();
  },

  planets(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    ctx.save();
    for (let i = 0; i < 7; i += 1) {
      const rx = Math.min(w, h) * (0.14 + i * 0.06);
      const ry = rx * (0.34 + rnd() * 0.3);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.35 + i * 0.12, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(p.accent, 0.14 + i * 0.045);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const a = rnd() * Math.PI * 2;
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      ctx.beginPath();
      ctx.arc(px, py, 2.5 + rnd() * 3.5, 0, Math.PI * 2);
      ctx.fillStyle = rgba(i % 2 ? p.accent : '#ffffff', 0.8);
      ctx.fill();
    }
    softGlow(ctx, cx, cy, Math.min(w, h) * 0.28, p.accent, 0.25);
    ctx.restore();
  },

  'line-sun'(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.52;
    const R = Math.min(w, h) * 0.3;
    ctx.save();
    ctx.strokeStyle = rgba(p.ink, 0.75);
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 14; i += 1) {
      const a = (Math.PI * 2 * i) / 14;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 1.16, cy + Math.sin(a) * R * 1.16);
      ctx.lineTo(cx + Math.cos(a) * R * 1.42, cy + Math.sin(a) * R * 1.42);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - R * 2.2, cy + R * 2.6);
    ctx.quadraticCurveTo(cx, cy + R * 1.6, cx + R * 2.2, cy + R * 2.6);
    ctx.strokeStyle = rgba(p.ink, 0.4);
    ctx.stroke();
    ctx.restore();
  },

  'brush-circle'(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const R = Math.min(w, h) * 0.3;
    ctx.save();
    for (let ring = 0; ring < 3; ring += 1) {
      ctx.beginPath();
      const segs = 26;
      for (let i = 0; i <= segs; i += 1) {
        const a = (Math.PI * 2 * i) / segs;
        const rr = R * (1 + ring * 0.06) + (rnd() - 0.5) * R * 0.08;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = rgba(ring === 1 ? p.accent : p.ink, ring === 1 ? 0.85 : 0.3);
      ctx.lineWidth = Math.max(3, w * 0.012) * (1 - ring * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  },

  paisley(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const s = Math.min(w, h) * 0.3;
    ctx.save();
    // A mehndi paisley: a teardrop that curls back on itself, drawn three times.
    for (let layer = 0; layer < 3; layer += 1) {
      const scale = 1 - layer * 0.24;
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * scale);
      ctx.bezierCurveTo(cx - s * 1.5 * scale, cy + s * 0.1 * scale, cx - s * 0.2 * scale, cy - s * 1.5 * scale, cx + s * 0.75 * scale, cy - s * 0.6 * scale);
      ctx.bezierCurveTo(cx + s * 1.35 * scale, cy - s * 0.1 * scale, cx + s * 0.55 * scale, cy + s * 0.85 * scale, cx, cy + s * scale);
      ctx.closePath();
      ctx.fillStyle = rgba(p.accent, layer === 0 ? 0.14 : 0.1);
      ctx.fill();
      ctx.strokeStyle = rgba(p.ink, 0.85 - layer * 0.15);
      ctx.lineWidth = Math.max(2, s * 0.02);
      ctx.stroke();
    }
    for (let i = 0; i < 22; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = s * (0.5 + rnd() * 0.75);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.6 + rnd() * 3.4, 0, Math.PI * 2);
      ctx.fillStyle = rgba(p.ink, 0.35);
      ctx.fill();
    }
    ctx.restore();
  },

  kolam(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const grid = 5;
    const step = Math.min(w, h) * 0.11;
    const ox = x + w / 2 - (step * (grid - 1)) / 2;
    const oy = y + h / 2 - (step * (grid - 1)) / 2;
    ctx.save();
    ctx.lineCap = 'round';
    // dot grid
    for (let i = 0; i < grid; i += 1) {
      for (let j = 0; j < grid; j += 1) {
        ctx.beginPath();
        ctx.arc(ox + i * step, oy + j * step, Math.max(2, step * 0.055), 0, Math.PI * 2);
        ctx.fillStyle = rgba(p.ink, 0.85);
        ctx.fill();
      }
    }
    // looping curves around every dot (the classic kolam stitch)
    ctx.strokeStyle = rgba(p.ink, 0.9);
    ctx.lineWidth = Math.max(2, step * 0.05);
    for (let i = 0; i < grid - 1; i += 1) {
      for (let j = 0; j < grid - 1; j += 1) {
        const sx = ox + i * step;
        const sy = oy + j * step;
        ctx.beginPath();
        ctx.moveTo(sx + step * 0.5, sy);
        ctx.quadraticCurveTo(sx + step, sy + step * 0.5, sx + step * 0.5, sy + step);
        ctx.quadraticCurveTo(sx, sy + step * 0.5, sx + step * 0.5, sy);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = rgba(p.accent, 0.6);
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - step * 0.6, oy - step * 0.6, step * (grid + 0.2), step * (grid + 0.2));
    ctx.restore();
  },

  bauhaus(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    ctx.save();
    const unit = Math.min(w, h) * 0.24;
    ctx.fillStyle = rgba(p.accent, 0.92);
    ctx.beginPath();
    ctx.arc(x + w * 0.3, y + h * 0.34, unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(p.soft, 0.92);
    ctx.fillRect(x + w * 0.55, y + h * 0.18, unit * 1.1, unit * 1.1);
    ctx.strokeStyle = rgba(p.ink, 0.85);
    ctx.lineWidth = Math.max(3, w * 0.008);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y + h * 0.76);
    ctx.lineTo(x + w * 0.82, y + h * 0.76);
    ctx.stroke();
    ctx.fillStyle = rgba(p.ink, 0.85);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + h * 0.62);
    ctx.lineTo(x + w * 0.62, y + h * 0.74);
    ctx.lineTo(x + w * 0.38, y + h * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  'iso-cube'(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const s = Math.min(w, h) * 0.22;
    const drawCube = (ox, oy, size, alpha) => {
      const top = [[0, -size], [size * 0.87, -size * 0.5], [0, 0], [-size * 0.87, -size * 0.5]];
      const left = [[-size * 0.87, -size * 0.5], [0, 0], [0, size], [-size * 0.87, size * 0.5]];
      const right = [[size * 0.87, -size * 0.5], [0, 0], [0, size], [size * 0.87, size * 0.5]];
      const poly = (pts, color) => {
        ctx.beginPath();
        pts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(ox + px, oy + py);
          else ctx.lineTo(ox + px, oy + py);
        });
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = rgba(p.accent, alpha + 0.15);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      };
      poly(top, rgba(p.accent, alpha + 0.3));
      poly(left, rgba(mix(p.accent, p.bg1, 0.5), alpha + 0.12));
      poly(right, rgba(mix(p.accent, p.bg2, 0.4), alpha));
    };
    drawCube(cx, cy - s * 0.4, s, 0.35);
    drawCube(cx - s * 1.1, cy + s * 0.7, s * 0.7, 0.25);
    drawCube(cx + s * 1.1, cy + s * 0.8, s * 0.55, 0.2);
    ctx.restore?.();
  },

  'halftone-sphere'(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const R = Math.min(w, h) * 0.34;
    ctx.save();
    const step = Math.max(6, R / 22);
    for (let gy = -R; gy < R; gy += step) {
      for (let gx = -R; gx < R; gx += step) {
        const d = Math.hypot(gx, gy);
        if (d > R) continue;
        const shade = 1 - d / R;
        const r = step * 0.16 + shade * step * 0.42;
        ctx.fillStyle = rgba(shade > 0.55 ? p.accent : '#ffffff', 0.15 + shade * 0.7);
        ctx.beginPath();
        ctx.arc(cx + gx, cy + gy * 0.92, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  },

  rings(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.save();
    for (let i = 1; i <= 9; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w, h) * 0.05 * i, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(p.accent, 0.5 - i * 0.04);
      ctx.lineWidth = i % 3 === 0 ? 3 : 1.2;
      ctx.stroke();
    }
    softGlow(ctx, cx, cy, Math.min(w, h) * 0.3, p.accent, 0.3);
    ctx.restore();
  },

  diya(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h * 0.62;
    const s = Math.min(w, h) * 0.24;
    ctx.save();
    // brass lamp
    ctx.fillStyle = rgba('#a86a1a', 0.95);
    ctx.beginPath();
    ctx.ellipse(cx, cy, s, s * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#d99b3c', 0.9);
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.06, s * 0.82, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // wick + flame
    ctx.strokeStyle = rgba('#3a2408', 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.2);
    ctx.lineTo(cx, cy - s * 0.55);
    ctx.stroke();
    softGlow(ctx, cx, cy - s * 0.85, s * 1.6, '#ffb347', 0.55);
    const flame = (ox, oy, fs, alpha) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy - fs);
      ctx.bezierCurveTo(ox + fs * 0.55, oy - fs * 0.35, ox + fs * 0.3, oy + fs * 0.12, ox, oy + fs * 0.12);
      ctx.bezierCurveTo(ox - fs * 0.3, oy + fs * 0.12, ox - fs * 0.55, oy - fs * 0.35, ox, oy - fs);
      ctx.fillStyle = rgba('#ffd98a', alpha);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ox, oy - fs * 0.55);
      ctx.bezierCurveTo(ox + fs * 0.24, oy - fs * 0.2, ox + fs * 0.14, oy + fs * 0.06, ox, oy + fs * 0.06);
      ctx.bezierCurveTo(ox - fs * 0.14, oy + fs * 0.06, ox - fs * 0.24, oy - fs * 0.2, ox, oy - fs * 0.55);
      ctx.fillStyle = rgba('#fff6d8', 0.95);
      ctx.fill();
    };
    flame(cx, cy - s * 0.6, s * 0.62, 0.95);
    flame(cx - s * 1.35, cy + s * 0.1, s * 0.34, 0.7);
    flame(cx + s * 1.35, cy + s * 0.1, s * 0.34, 0.7);
    ctx.restore();
  },

  rangoli(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const R = Math.min(w, h) * 0.42;
    ctx.save();
    for (let layer = 4; layer >= 1; layer -= 1) {
      const petals = 6 + layer * 3;
      for (let i = 0; i < petals; i += 1) {
        const a = (Math.PI * 2 * i) / petals + layer * 0.35;
        const rr = R * (layer / 4);
        ctx.save();
        ctx.translate(cx + Math.cos(a) * rr * 0.6, cy + Math.sin(a) * rr * 0.6);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, rr * 0.24, rr * 0.1, 0, 0, Math.PI * 2);
        ctx.fillStyle = rgba(layer % 2 ? p.accent : p.soft, 0.6 + layer * 0.06);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, R * (layer / 4), 0, Math.PI * 2);
      ctx.strokeStyle = rgba(p.ink, 0.18);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    star(ctx, cx, cy, R * 0.18, p.accent, 8, 0.95);
    ctx.restore();
  },

  gopuram(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const baseY = y + h * 0.92;
    const cx = x + w / 2;
    const tiers = 7;
    ctx.save();
    for (let t = 0; t < tiers; t += 1) {
      const tw = w * (0.7 - t * 0.082);
      const th = h * 0.1;
      const ty = baseY - th * (t + 1);
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2, ty + th);
      ctx.lineTo(cx - tw / 2 + tw * 0.06, ty);
      ctx.lineTo(cx + tw / 2 - tw * 0.06, ty);
      ctx.lineTo(cx + tw / 2, ty + th);
      ctx.closePath();
      ctx.fillStyle = rgba(t % 2 ? darken(p.ink, 0.1) : p.ink, 0.9);
      ctx.fill();
      // niches
      const niches = 3 + t;
      for (let n = 1; n < niches; n += 1) {
        const nx = cx - tw / 2 + (tw / niches) * n;
        ctx.fillStyle = rgba(p.accent, 0.35);
        ctx.fillRect(nx - tw * 0.008, ty + th * 0.24, tw * 0.016, th * 0.5);
      }
    }
    // kalasam
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h * 0.1 * tiers - h * 0.06);
    ctx.lineTo(cx + w * 0.018, baseY - h * 0.1 * tiers - h * 0.02);
    ctx.lineTo(cx - w * 0.018, baseY - h * 0.1 * tiers - h * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  peacock(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h * 0.55;
    ctx.save();
    // fanned feathers
    const n = 11;
    for (let i = 0; i < n; i += 1) {
      const a = -Math.PI * 0.95 + (Math.PI * 0.9 * i) / (n - 1);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const len = Math.min(w, h) * (0.42 + (i % 2) * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.4, -len * 0.2, len, 0);
      ctx.quadraticCurveTo(len * 0.4, len * 0.2, 0, 0);
      ctx.fillStyle = rgba(mix(p.accent, p.soft, 0.4), 0.28);
      ctx.fill();
      ctx.strokeStyle = rgba(p.accent, 0.55);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(len * 0.88, 0, len * 0.09, len * 0.055, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(p.accent, 0.75);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(len * 0.88, 0, len * 0.045, len * 0.028, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba('#0b3d2e', 0.85);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  },

  dancer(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const baseY = y + h * 0.95;
    const s = Math.min(w, h);
    ctx.save();
    ctx.strokeStyle = rgba(p.ink, 0.92);
    ctx.lineWidth = Math.max(4, s * 0.008);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // head
    ctx.beginPath();
    ctx.arc(cx, baseY - s * 0.62, s * 0.06, 0, Math.PI * 2);
    ctx.stroke();
    // torso
    ctx.beginPath();
    ctx.moveTo(cx, baseY - s * 0.56);
    ctx.quadraticCurveTo(cx - s * 0.03, baseY - s * 0.44, cx + s * 0.02, baseY - s * 0.32);
    ctx.stroke();
    // arms in a mudra
    ctx.beginPath();
    ctx.moveTo(cx, baseY - s * 0.52);
    ctx.quadraticCurveTo(cx + s * 0.2, baseY - s * 0.56, cx + s * 0.26, baseY - s * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.01, baseY - s * 0.52);
    ctx.quadraticCurveTo(cx - s * 0.18, baseY - s * 0.5, cx - s * 0.24, baseY - s * 0.36);
    ctx.stroke();
    // bent legs (aramandi)
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.02, baseY - s * 0.32);
    ctx.quadraticCurveTo(cx + s * 0.16, baseY - s * 0.24, cx + s * 0.14, baseY - s * 0.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, baseY - s * 0.32);
    ctx.quadraticCurveTo(cx - s * 0.16, baseY - s * 0.22, cx - s * 0.2, baseY - s * 0.02);
    ctx.stroke();
    // skirt sweep
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.02, baseY - s * 0.34);
    ctx.quadraticCurveTo(cx + s * 0.26, baseY - s * 0.2, cx + s * 0.3, baseY - s * 0.02);
    ctx.strokeStyle = rgba(p.accent, 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.02, baseY - s * 0.34);
    ctx.quadraticCurveTo(cx - s * 0.28, baseY - s * 0.18, cx - s * 0.34, baseY - s * 0.02);
    ctx.stroke();
    ctx.restore();
  },

  kalasam(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w / 2;
    const cy = y + h * 0.6;
    const s = Math.min(w, h) * 0.2;
    ctx.save();
    // pot
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.7, cy - s * 0.2);
    ctx.bezierCurveTo(cx - s * 1.05, cy + s * 0.4, cx - s * 0.5, cy + s, cx, cy + s);
    ctx.bezierCurveTo(cx + s * 0.5, cy + s, cx + s * 1.05, cy + s * 0.4, cx + s * 0.7, cy - s * 0.2);
    ctx.closePath();
    ctx.fillStyle = rgba(p.accent, 0.85);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.4);
    ctx.lineWidth = 2;
    ctx.stroke();
    // coconut trio
    for (const dx of [-0.34, 0, 0.34]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * dx, cy - s * 0.34, s * 0.2, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba('#6b4a1f', 0.9);
      ctx.fill();
    }
    // mango leaves
    for (let i = 0; i < 8; i += 1) {
      const a = Math.PI + (Math.PI * i) / 7;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * s * 0.9, cy - s * 0.2 + Math.sin(a) * s * 0.3);
      ctx.rotate(a - Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.24, s * 0.11, s * 0.32, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba('#1f6b45', 0.85);
      ctx.fill();
      ctx.restore();
    }
    softGlow(ctx, cx, cy, s * 2, p.accent, 0.18);
    ctx.restore();
  },

  'planet-arc'(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.98;
    ctx.save();
    const R = w * 0.86;
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, Math.PI * 2);
    ctx.strokeStyle = rgba(p.accent, 0.55);
    ctx.lineWidth = 3;
    ctx.stroke();
    const g = linearGradient(ctx, 0, cy - R * 0.5, 0, cy, [[0, rgba(p.accent, 0.18)], [1, rgba(p.accent, 0.02)]]);
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // tiny rising planet
    softGlow(ctx, cx, cy - R * 0.55, w * 0.2, p.accent, 0.4);
    ctx.beginPath();
    ctx.arc(cx, cy - R * 0.55, w * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = rgba(p.accent, 0.95);
    ctx.fill();
    ctx.restore();
  },

  flame(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const baseY = y + h * 0.92;
    ctx.save();
    for (let i = 0; i < 4; i += 1) {
      const s = Math.min(w, h) * (0.5 - i * 0.09);
      ctx.beginPath();
      ctx.moveTo(cx, baseY - s * 1.5);
      ctx.bezierCurveTo(cx + s * 0.55, baseY - s * 0.9, cx + s * 0.34, baseY - s * 0.3, cx, baseY);
      ctx.bezierCurveTo(cx - s * 0.34, baseY - s * 0.3, cx - s * 0.55, baseY - s * 0.9, cx, baseY - s * 1.5);
      ctx.fillStyle = rgba(i === 0 ? p.accent : mix(p.accent, '#ffffff', 0.35 * (4 - i)), 0.28 + i * 0.14);
      ctx.fill();
    }
    softGlow(ctx, cx, baseY - Math.min(w, h) * 0.3, Math.min(w, h) * 0.7, p.accent, 0.28);
    ctx.restore();
  },

  orb(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const R = Math.min(w, h) * 0.3;
    ctx.save();
    // shadow
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 1.25, R * 0.95, R * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba('#000000', 0.18);
    ctx.fill();
    const g = radialGradient(ctx, cx - R * 0.35, cy - R * 0.4, R * 0.1, R * 1.15, [
      [0, rgba('#ffffff', 0.98)], [0.35, rgba(lighten(p.accent, 0.35), 0.95)], [1, rgba(darken(p.accent, 0.35), 0.98)],
    ]);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // specular
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.34, cy - R * 0.42, R * 0.22, R * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = rgba('#ffffff', 0.65);
    ctx.fill();
    softGlow(ctx, cx, cy, R * 2, p.accent, 0.16);
    ctx.restore();
  },

  'extrude-cube'(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const s = Math.min(w, h) * 0.2;
    ctx.save();
    for (let i = 9; i >= 0; i -= 1) {
      const off = i * s * 0.06;
      ctx.save();
      ctx.translate(cx + off, cy + off);
      ctx.rotate(0.35);
      ctx.fillStyle = rgba(mix(p.accent, '#000000', i / 12), 0.55);
      ctx.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.35);
    const gg = linearGradient(ctx, -s * 0.6, -s * 0.6, s * 0.6, s * 0.6, [[0, lighten(p.accent, 0.5)], [1, p.accent]]);
    ctx.fillStyle = gg;
    ctx.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2);
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = 2;
    ctx.strokeRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2);
    ctx.restore();
    softGlow(ctx, cx, cy, s * 3, p.accent, 0.2);
    ctx.restore();
  },

  'clay-blob'(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const cy = y + h * 0.55;
    const s = Math.min(w, h) * 0.3;
    ctx.save();
    for (let layer = 0; layer < 3; layer += 1) {
      ctx.beginPath();
      const pts = 9;
      for (let i = 0; i <= pts; i += 1) {
        const a = (Math.PI * 2 * i) / pts;
        const rr = s * (0.8 + Math.sin(a * 3 + layer) * 0.12);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr * 0.9 + layer * s * 0.12;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const ma = a - Math.PI / pts;
          ctx.quadraticCurveTo(cx + Math.cos(ma) * rr * 1.1, cy + Math.sin(ma) * rr + layer * s * 0.12, px, py);
        }
      }
      ctx.closePath();
      const g = radialGradient(ctx, cx - s * 0.3, cy - s * 0.4, s * 0.2, s * 1.6, [
        [0, rgba(lighten(p.accent, 0.6), 0.95)], [1, rgba(mix(p.accent, p.bg2, 0.3), 0.85)],
      ]);
      ctx.fillStyle = g;
      ctx.fill();
    }
    softGlow(ctx, cx, cy + s, s * 1.4, p.accent, 0.18);
    ctx.restore();
  },

  'neon-grid'(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.5;
    const horizon = y + h * 0.55;
    ctx.save();
    for (let i = 0; i <= 16; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx, horizon);
      ctx.lineTo(x + (w * i) / 16, y + h);
      ctx.strokeStyle = rgba(p.accent, 0.3);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    for (let i = 0; i < 10; i += 1) {
      const t = i / 10;
      const yy = horizon + Math.pow(t, 2) * (h * 0.45);
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + w, yy);
      ctx.strokeStyle = rgba(p.accent, 0.15 + t * 0.4);
      ctx.stroke();
    }
    softGlow(ctx, cx, horizon, w * 0.4, p.accent, 0.35);
    ctx.restore();
  },

  'chrome-ribbon'(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    const cy = y + h * 0.5;
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - w * 0.1, cy + i * h * 0.12);
      ctx.bezierCurveTo(x + w * 0.3, cy - h * (0.35 - i * 0.1), x + w * 0.7, cy + h * (0.35 + i * 0.06), x + w * 1.1, cy - h * 0.1 + i * h * 0.08);
      const g = linearGradient(ctx, x, cy - h * 0.3, x + w, cy + h * 0.3, [
        [0, rgba(p.bg1, 0)], [0.3, rgba('#ffffff', 0.5)], [0.5, rgba(p.accent, 0.75)], [0.7, rgba('#ffffff', 0.5)], [1, rgba(p.bg1, 0)],
      ]);
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(8, h * 0.02);
      ctx.stroke();
    }
    softGlow(ctx, x + w * 0.5, cy, w * 0.5, p.accent, 0.16);
    ctx.restore();
  },

  contour(ctx, box, p, rnd) {
    const { x, y, w, h } = box;
    ctx.save();
    for (let i = 0; i < 12; i += 1) {
      ctx.beginPath();
      const baseY = y + h * 0.3 + i * (h * 0.05);
      ctx.moveTo(x, baseY);
      for (let px = 0; px <= w; px += w / 10) {
        const py = baseY + Math.sin((px / w) * Math.PI * 2 + i) * (h * 0.03);
        ctx.lineTo(x + px, py);
      }
      ctx.strokeStyle = rgba(p.accent, 0.15 + i * 0.04);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  },

  prism(ctx, box, p) {
    const { x, y, w, h } = box;
    const cx = x + w * 0.4;
    const cy = y + h * 0.45;
    const s = Math.min(w, h) * 0.22;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.9, cy + s * 0.7);
    ctx.lineTo(cx - s * 0.9, cy + s * 0.7);
    ctx.closePath();
    ctx.fillStyle = rgba('#ffffff', 0.08);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
    const colors = ['#EF4444', '#F59E0B', '#FDE047', '#22C55E', '#3B82F6', '#8B5CF6'];
    colors.forEach((c, i) => {
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.2, cy + s * 0.2);
      ctx.lineTo(cx + s * 3.4, cy + s * (0.2 + i * 0.22) - s);
      ctx.strokeStyle = rgba(c, 0.55);
      ctx.lineWidth = Math.max(3, s * 0.08);
      ctx.stroke();
    });
    softGlow(ctx, cx, cy, s * 2.5, '#ffffff', 0.18);
    ctx.restore();
  },
};

export function paintArtwork(ctx, name, box, palette, seed) {
  const fn = ARTWORK[name];
  if (!fn) return false;
  ctx.save();
  fn(ctx, box, palette, seeded(`${seed}:${name}`));
  ctx.restore();
  return true;
}

export const ARTWORK_KEYS = Object.keys(ARTWORK);
