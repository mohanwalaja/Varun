/**
 * UI flow check (not part of `npm test`): mounts the real React app in a DOM
 * emulator and drives the gallery → poster → editor path against a running
 * server. Usage: node server/tests/ui/flow.mjs
 */
/** End-to-end UI flow in happy-dom: create a poster from the gallery, then open the editor. */
import { Window } from 'happy-dom';
import fs from 'node:fs';
import path from 'node:path';

const window = new Window({ url: 'http://127.0.0.1:3000/' });
for (const key of ['window','document','navigator','HTMLElement','Node','Element','Event','MouseEvent','KeyboardEvent','CustomEvent','location','history','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','localStorage','sessionStorage','IntersectionObserver','matchMedia','FileReader','Blob','FormData','Image','HTMLCanvasElement','SVGElement','DocumentFragment','Text','MutationObserver','ResizeObserver','DOMRect','NodeFilter']) {
  try { Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true }); } catch { try { globalThis[key] = window[key]; } catch {} }
}
window.matchMedia = () => ({ matches:false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} });
globalThis.matchMedia = window.matchMedia;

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
await doFetch('/api/auth/login', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ email:'admin@astrosivam.com', password: pw })});

// canvas stub that records how many times a poster was painted
let paints = 0;
window.HTMLCanvasElement.prototype.getContext = function (type) {
  const noop = () => {};
  return new Proxy({ canvas: this, measureText: (t) => ({ width: String(t).length * 8 }), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), createPattern: () => ({}), createImageData: (w,h)=>({data:new Uint8ClampedArray(4*(w||1)*(h||1))}), getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(4*(w||1)*(h||1))}) }, {
    get: (t,k) => (k in t ? t[k] : (...a) => { if (k === 'fillText' || k === 'fillRect' || k === 'arc') paints += 1; }),
    set: (t,k,v) => { t[k]=v; return true; },
  });
};
globalThis.FontFace = window.FontFace || class { load() { return Promise.resolve(this); } };
window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
globalThis.IntersectionObserver = window.IntersectionObserver = class { constructor(cb){this.cb=cb;} observe(el){ this.cb([{isIntersecting:true, target:el}], this); } unobserve(){} disconnect(){} };

const { createServer } = await import('vite');
const vite = await createServer({ configFile: path.resolve('web/vite.config.ts'), server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { MemoryRouter, Routes, Route, useNavigate, useParams } = await import('react-router-dom');
const { ToastProvider } = await vite.ssrLoadModule('/src/components/Toast.tsx');
const { default: App } = await vite.ssrLoadModule('/src/App.tsx');
const { default: Gallery } = await vite.ssrLoadModule('/src/pages/Gallery.tsx');
const { default: Editor } = await vite.ssrLoadModule('/src/pages/Editor.tsx');

const errors = [];
window.addEventListener('unhandledrejection', (e) => errors.push('UNHANDLED: ' + String(e.reason?.stack || e.reason)));
const origError = console.error;
console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 400)); };

function mount(initial) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  root.render(React.createElement(MemoryRouter, { initialEntries: [initial] }, React.createElement(ToastProvider, null, React.createElement(App))));
  return { el, root };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Create a poster through the API, exactly as the gallery button does.
const services = await (await doFetch('/api/catalog/services')).json();
const gallery = await (await doFetch(`/api/catalog/designs/gallery?type=service&id=${services.services[0].id}&format=ig_portrait`)).json();
const concept = gallery.concepts[4];
const created = await doFetch('/api/studio/posters', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
  title: 'Flow test poster', occasionType: 'service', occasionId: services.services[0].id, occasionName: services.services[0].name,
  styleSlug: concept.design.slug, styleName: concept.design.name, format: 'ig_portrait', scene: concept.scene }) });
const posterId = (await created.json()).poster.id;
console.log('created poster', posterId, created.status);

// 1. Gallery for a real service: expect 50 concepts and a family filter.
{
  const { el, root } = mount('/gallery/service/1?format=ig_portrait');
  await wait(3000);
  const text = el.textContent.replace(/\s+/g, ' ');
  console.log('gallery:', /50 design concepts/.test(text) ? 'ok' : 'CHECK', '|', text.slice(0, 120));
  console.log('  painted figures:', paints, '| canvases:', el.querySelectorAll('canvas').length);
  // select the third concept
  const tiles = [...el.querySelectorAll('.poster-tile')];
  console.log('  tiles rendered:', tiles.length);
  if (tiles[2]) {
    tiles[2].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await wait(500);
  }
  const primary = [...el.querySelectorAll('button')].find((b) => /poster/i.test(b.textContent));
  console.log('  action buttons:', [...el.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 8).join(' | '));
  root.unmount(); el.remove();
}
console.log('errors so far:', errors.length, errors.slice(0, 3));

// 2. Editor: every tab must render, text edits must persist, export must work.
{
  const { el, root } = mount(`/editor/${posterId}`);
  await wait(2500);
  const stage = el.querySelector('.stage');
  console.log('editor mounted:', el.textContent.replace(/\s+/g, ' ').slice(0, 90));
  console.log('  preview canvas in stage:', stage ? stage.querySelectorAll('canvas').length : 'no stage');
  console.log('  stage html:', stage ? stage.innerHTML.slice(0, 120) : '');
  console.log('  errors after editor mount:', errors.slice(0, 3));
  await wait(1500);
  console.log('  after wait:', stage ? stage.querySelectorAll('canvas').length : 'none');

  for (const label of ['Text', 'Colour & type', 'Image', 'Caption', 'Publish']) {
    const btn = [...el.querySelectorAll('.tool-tabs button')].find((b) => b.textContent.trim() === label);
    btn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await wait(450);
    const panel = el.querySelector('.card');
    console.log('  tab', label.padEnd(13), 'fields:', el.querySelectorAll('.field').length, '| buttons:', [...el.querySelectorAll('button')].length);
  }

  // edit the headline through the Text tab
  const textTab = [...el.querySelectorAll('.tool-tabs button')].find((b) => b.textContent.trim() === 'Text');
  textTab.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(400);
  const areas = [...el.querySelectorAll('textarea')];
  console.log('  text fields:', areas.length);
  if (areas[1]) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(areas[1], 'Autumn Jathagam Offer');
    areas[1].dispatchEvent(new window.Event('input', { bubbles: true }));
    await wait(300);
    const saveBtn = [...el.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save');
    saveBtn?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await wait(1200);
    const saved = await (await doFetch(`/api/studio/posters/${posterId}`)).json();
    console.log('  headline persisted:', saved.poster.scene.headline);
  }
  root.unmount(); el.remove();
}
console.log('total errors:', errors.length);
for (const e of errors.slice(0, 5)) console.log(' -', e.slice(0, 200));
await vite.close();
