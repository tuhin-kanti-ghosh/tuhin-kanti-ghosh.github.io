import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, listPublicFiles } from './data.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.pdf': 'application/pdf'
};

export function createStaticServer({ host = '127.0.0.1', log = false, port = 0 } = {}) {
  return http.createServer((req, res) => {
    const publicFiles = new Set(listPublicFiles());
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
    catch { res.writeHead(400).end('Bad request'); return; }
    let rel = pathname.replace(/^\/+/, '') || 'index.html';
    if (rel.includes('..') || rel.startsWith('_local-admin/') || rel.startsWith('.git/') || !publicFiles.has(rel)) {
      res.writeHead(404).end('Not found'); return;
    }
    const full = path.join(ROOT, rel);
    if (!full.startsWith(ROOT + path.sep) && full !== ROOT) { res.writeHead(404).end('Not found'); return; }
    try {
      const data = fs.readFileSync(full);
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': rel.endsWith('.json') ? 'no-cache' : 'public, max-age=60',
        'X-Content-Type-Options': 'nosniff'
      });
      if (req.method === 'HEAD') res.end(); else res.end(data);
      if (log) console.log(`200 ${rel}`);
    } catch { res.writeHead(404).end('Not found'); }
  }).listen(port, host);
}
