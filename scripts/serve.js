// Tiny static file server (ES modules will not load from file://).
// Usage: npm start   ->   http://localhost:5173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT) || 5173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = resolve(join(root, normalize(path === '/' ? '/index.html' : path)));
  // Only serve the game itself, never Drafts/, .git/ or scripts/.
  const allowed = ['index.html', 'sw.js', 'manifest.webmanifest', 'css', 'src', 'icons'].some((p) => file === join(root, p) || file.startsWith(join(root, p) + '\\') || file.startsWith(join(root, p) + '/'));
  if (!file.startsWith(root) || !allowed) {
    res.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`TankRush running at http://localhost:${port}`));
