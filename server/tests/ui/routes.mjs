/**
 * Route smoke check (not part of `npm test`): renders every page in a DOM
 * emulator and reports any that throw. Usage: ROUTES="/,/designs" node server/tests/ui/routes.mjs
 */
import { Window } from 'happy-dom';
import fs from 'node:fs';
import path from 'node:path';

const window = new Window({ url: 'http://127.0.0.1:3000/' });
for (const key of ['window','document','navigator','HTMLElement','Node','Event','CustomEvent','location','history','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','localStorage','sessionStorage','IntersectionObserver','matchMedia','FileReader','Blob','FormData','Image']) {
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
const login = await doFetch('/api/auth/login', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ email:'admin@astrosivam.com', password: pw })});
console.log('login', login.status);

const { createServer } = await import('vite');
const vite = await createServer({ configFile: path.resolve('web/vite.config.ts'), server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { MemoryRouter } = await import('react-router-dom');
const App = (await vite.ssrLoadModule('/src/App.tsx')).default;
const { ToastProvider } = await vite.ssrLoadModule('/src/components/Toast.tsx');

const routes = (process.env.ROUTES || '/').split(',');

const errs = [
];
console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 300)); };
for (const route of routes) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(ToastProvider, null, React.createElement(App))));
  await new Promise((r) => setTimeout(r, 1500));
  const text = (container.textContent || '').replace(/\s+/g, ' ');
  const broken = /Something went wrong|Cannot read|is not a function|undefined is not|Minified React error/.test(text + errs.join(' '));
  console.log(route.padEnd(20), broken ? 'BROKEN' : 'ok', String(container.querySelectorAll('*').length).padStart(4), '|', text.slice(0, 76));
  if (broken) console.log('   errs:', errs.slice(0, 2));
  root.unmount();
  container.remove();
  errs.length = 0;
}
await vite.close();
