// Plain Node server for Replit (or any always-on host): serves the built web app from dist/
// and the same /api handler the Netlify function uses. Text streams straight to the reader,
// so no background functions are needed here.
//
//   npm run build && npm run build:server && npm start
//
// Saves go to Supabase when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set; otherwise to a
// JSON file store in DATA_DIR (fine for a Replit workspace, but a Replit *deployment* does not
// keep files between publishes, so set the Supabase secrets before you deploy).
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { handleApi } from './http';
import { makeService } from './factory';
import type { StoryService } from './service';

const PORT = Number(process.env.PORT) || 5000;
const ROOT = resolve(process.env.STATIC_DIR || 'dist');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const usingSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const servicePromise: Promise<StoryService> = makeService(process.env as Record<string, string>, { local: !usingSupabase });

async function api(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  const request = new Request(`http://localhost${req.url}`, {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
  });
  const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const response = await handleApi(request, await servicePromise, ip);
  res.statusCode = response.status;
  response.headers.forEach((v, k) => res.setHeader(k, v));
  if (!response.body) return res.end();
  const reader = response.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    res.write(value);
  }
  res.end();
}

async function file(path: string) {
  try {
    const s = await stat(path);
    return s.isFile() ? await readFile(path) : null;
  } catch {
    return null;
  }
}

async function statics(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  const target = resolve(join(ROOT, rel));
  let body = target.startsWith(ROOT) ? await file(target) : null;
  let type = TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream';
  if (!body) {
    // Single-page app: unknown paths get index.html.
    body = await file(join(ROOT, 'index.html'));
    type = TYPES['.html'];
    if (!body) {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('The web app has not been built yet. Run: npm run build');
    }
  }
  res.writeHead(200, {
    'content-type': type,
    'cache-control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  try {
    if (req.url?.startsWith('/api/')) return await api(req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      return res.end();
    }
    return await statics(req, res);
  } catch (e) {
    console.error('[audio-odessy] request failed:', e instanceof Error ? e.message : 'unknown');
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Something went wrong on the server.');
  }
}).listen(PORT, '0.0.0.0', async () => {
  const service = await servicePromise.catch((e: Error) => {
    console.error('[audio-odessy] configuration error:', e.message);
    return null;
  });
  console.log(`[audio-odessy] listening on :${PORT} · Story Master: ${service?.providerName ?? 'not configured'} · saves: ${usingSupabase ? 'Supabase' : `files in ${process.env.DATA_DIR || '.data'}`}`);
  if (!usingSupabase && process.env.REPLIT_DEPLOYMENT) {
    console.warn('[audio-odessy] WARNING: no Supabase secrets on this deployment — stories will be lost when it republishes.');
  }
});
