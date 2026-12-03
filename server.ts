// Local dev server: static public/ + /api/token, /api/card, mirroring vercel.json rewrites.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize } from 'node:path';
import token from './api/token.ts';
import card from './api/card.ts';

const PORT = Number(process.env.PORT ?? 8788);
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path.startsWith('/t/')) { req.url = `/api/token?mint=${encodeURIComponent(path.slice(3))}`; return token(req, res); }
  if (path.startsWith('/api/token')) return token(req, res);
  if (path.startsWith('/api/card')) return card(req, res);
  const file = path === '/' ? '/index.html' : path === '/methodology' ? '/methodology.html' : normalize(path);
  try {
    const body = await readFile(new URL(`./public${file}`, import.meta.url));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(PORT, () => console.log(`exit-value index on http://localhost:${PORT}`));
