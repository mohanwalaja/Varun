#!/usr/bin/env node
/**
 * Development runner: starts the API (Express) and the Vite dev server together
 * and keeps them alive. The API listens on PORT (default 3000); Vite listens on
 * WEB_PORT (default 5173) and proxies /api, /uploads, /brand and /fonts.
 *
 * Ctrl+C stops both. If either child exits unexpectedly the other is stopped too
 * so you never end up with a half-running stack.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const API_PORT = process.env.PORT || '3000';
const WEB_PORT = process.env.WEB_PORT || '5173';

const env = {
  ...process.env,
  PORT: API_PORT,
  WEB_PORT,
  API_ORIGIN: process.env.API_ORIGIN || `http://127.0.0.1:${API_PORT}`,
};

const children = [];
let shuttingDown = false;

function run(name, command, args, colour) {
  const child = spawn(command, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  const prefix = `\x1b[${colour}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) out.write(prefix + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.error(`${prefix}exited (${signal || code}) — stopping the other process`);
    shutdown(code || 1);
  });
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 400).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log(`\n  ASTRO SIVAM Marketing Studio — development\n  API  http://127.0.0.1:${API_PORT}\n  App  http://127.0.0.1:${WEB_PORT}\n`);

run('api', process.execPath, ['server/index.js'], '36');
run('web', process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--config', 'web/vite.config.ts'], '35');
