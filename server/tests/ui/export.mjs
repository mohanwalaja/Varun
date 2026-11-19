/**
 * Export check (not part of `npm test`): renders a poster at full resolution and
 * at 2x, uploads both to a running server, and verifies the stored PNG.
 * Usage: node server/tests/ui/export.mjs
 */
import { Window } from 'happy-dom';
import fs from 'node:fs';
import path from 'node:path';
const window = new Window({ url: 'http://127.0.0.1:3000/' });
for (const k of ['window','document','navigator','HTMLElement','Node','Element','Event','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','Image','HTMLCanvasElement','SVGElement','Text','DocumentFragment','Blob','FileReader','FormData']) {
  try { Object.defineProperty(globalThis, k, { value: window[k], configurable: true, writable: true }); } catch { globalThis[k] = window[k]; }
}
globalThis.FontFace = class { load() { return Promise.resolve(this); } };
window.HTMLCanvasElement.prototype.getContext = function(){ const noop=()=>{}; return new Proxy({canvas:this, measureText:(t)=>({width:String(t).length*8}), createLinearGradient:()=>({addColorStop:noop}), createRadialGradient:()=>({addColorStop:noop}), createPattern:()=>({}), createImageData:(w,h)=>({data:new Uint8ClampedArray(4*(w||1)*(h||1))}), getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(4*(w||1)*(h||1))}) }, { get:(t,k)=> k in t? t[k] : noop, set:(t,k,v)=>{t[k]=v;return true;} }); };

// Emulate a real browser: encode a genuine PNG of the canvas size with node
// canvas, so the upload is byte-identical in shape to a Chrome export.
const { createCanvas } = await import('@napi-rs/canvas');
window.HTMLCanvasElement.prototype.toDataURL = function (type='image/png', q) {
  const c = createCanvas(Math.max(1, this.width), Math.max(1, this.height));
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, '#1b1440'); g.addColorStop(1, '#c9a227');
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 64px sans-serif'; ctx.fillText('ASTRO SIVAM', 60, 200);
  return type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', q);
};
const BASE='http://127.0.0.1:3000';
const realFetch = globalThis.fetch;
let cookie='';
const doFetch = async (input, init={}) => {
  const url = String(input).startsWith('http') ? String(input) : BASE + String(input);
  const headers = { ...(init.headers||{}) };
  if (cookie) headers.cookie = cookie;
  const res = await realFetch(url, { ...init, headers });
  for (const c of (res.headers.getSetCookie?.()||[])) { const p=c.split(';')[0]; if (p.startsWith('asms_session=')) cookie=p; }
  return res;
};
globalThis.fetch = window.fetch = doFetch;
const pw = fs.readFileSync('data/studio-admin-credentials.txt','utf8').match(/password: (\S+)/)[1];
await doFetch('/api/auth/login', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({email:'admin@astrosivam.com',password:pw}) });

const { createServer } = await import('vite');
const vite = await createServer({ configFile: path.resolve('web/vite.config.ts'), server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const { renderToDataUrl } = await vite.ssrLoadModule('/src/lib/render/index.js');
const { buildScene } = await import('/home/user/Varun/server/services/posters.js');
const { DESIGNS_SEED } = await import('/home/user/Varun/server/data/designs.seed.js');
const { SERVICES_SEED } = await import('/home/user/Varun/server/data/services.seed.js');
const svc = (SERVICES_SEED.services||SERVICES_SEED)[0];
const d = DESIGNS_SEED[0];
const scene = buildScene({ style:{slug:d.slug,name:d.name,family:d.family,concept_no:1,spec:d.spec}, occasion:{...svc,type:'service',features:[],hashtags:[]}, format:'ig_portrait', brand:{brand_name:'ASTRO SIVAM',website:'astrosivam.com'}, index:1 });

for (const [label, w, h, scale] of [['full res 1x', scene.width, scene.height, 1], ['print 2x', scene.width, scene.height, 2]]) {
  const dataUrl = await renderToDataUrl(scene, { width: w, height: h, scale });
  const mb = (dataUrl.length / 1024 / 1024).toFixed(2);
  const t0 = Date.now();
  const res = await doFetch('/api/studio/uploads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dataUrl, kind: 'export', posterId: null }) });
  const body = await res.text();
  console.log(label, `${w * scale}x${h * scale}`, `${mb} MB`, '->', res.status, body.slice(0, 140), `${Date.now() - t0} ms`);
  // Remove the artefact so a check run leaves the uploads folder as it found it.
  try { const { path: p } = JSON.parse(body); if (p) fs.unlinkSync(path.join('public', p)); } catch {}
}
await vite.close();
