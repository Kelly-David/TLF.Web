const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');

const site = 'https://turralodgefarm.com';
const publicRoutes = ['/', '/home', '/horses', '/our-farm', '/pygmy-goats', '/breeding',
  '/breeding/the-miniature-horse', '/breeding/our-program', '/breeding/expected-foals',
  '/showing', '/show-results', '/past-champions', '/sales', '/recent-sales', '/contact', '/links'];
const digest = text => crypto.createHash('sha256').update(text).digest('hex');
const outputFile = route => route === '/' ? 'index.html' : `${route.slice(1)}/index.html`;
const canonicalPath = route => ['/', '/home'].includes(route) ? '/' :
  route === '/breeding' ? '/breeding/the-miniature-horse' : route;

async function documents(collection) {
  // Public reads use the same Firestore security rules as an anonymous site visitor.
  const response = await fetch('https://firestore.googleapis.com/v1/projects/project-64c2c/databases/(default)/documents:runQuery', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }] } }),
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error(`Cannot discover public ${collection}: HTTP ${response.status}`);
  return (await response.json()).filter(row => row.document).map(row => row.document);
}

function horseRoutes(horses, routes) {
  const result = [];
  for (const horse of horses) {
    const name = horse.fields?.name?.stringValue;
    if (!name) continue;
    const id = horse.name.split('/').pop();
    const candidates = routes.filter(route => route.fields?.id?.stringValue === id)
      .map(route => route.name.split('/').pop());
    const preferred = name.split(' ').join('-').toLowerCase();
    const slug = candidates.find(route => route === preferred) ||
      candidates.find(route => !/\s/.test(route)) || candidates[0];
    if (!slug) continue;
    if (/[\\/\?#%\x00-\x1f]/.test(slug) || ['.', '..'].includes(slug)) throw new Error(`Unsupported horse route: ${slug}`);
    result.push(`/horse/${slug}`);
  }
  return [...new Set(result)].sort();
}

async function startServer(root, { snapshots = false } = {}) {
  const shell = await fs.readFile(path.join(root, 'app-shell.html'));
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.resolve(root, `.${pathname}`);
      if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
      let data, ext = path.extname(file);
      if (!ext || ext === '.html') {
        if (snapshots) {
          try { data = await fs.readFile(path.join(root, outputFile(pathname.replace(/\/$/, '') || '/'))); } catch {}
        }
        data ||= shell; ext = '.html';
      } else {
        try { data = await fs.readFile(file); } catch { res.writeHead(404).end(); return; }
      }
      res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    } catch { res.writeHead(500).end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(resolve => server.close(resolve)) };
}

async function launchBrowser() {
  const { chromium } = require('playwright');
  // Installed Chrome avoids a second browser download on developer machines.
  // CI can use `npx playwright install --with-deps chromium` instead.
  if (process.env.PRERENDER_BROWSER_PATH) return chromium.launch({ executablePath: process.env.PRERENDER_BROWSER_PATH });
  if (process.platform === 'darwin') {
    const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    try { await fs.access(chrome); return chromium.launch({ executablePath: chrome }); } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return chromium.launch();
}

async function verify(root) {
  const manifest = JSON.parse(await fs.readFile(path.join(root, '.prerender-manifest.json'), 'utf8'));
  if (!publicRoutes.every(route => manifest.pages.some(page => page.route === route))) throw new Error('Missing public snapshots');
  if (!manifest.pages.some(page => page.route.startsWith('/horse/'))) throw new Error('Missing horse snapshots');
  for (const page of manifest.pages) {
    const html = await fs.readFile(path.join(root, outputFile(page.route)), 'utf8');
    if (digest(html) !== page.hash || !html.includes('data-prerendered="true"')) throw new Error(`Invalid snapshot: ${page.route}`);
  }
  if (digest(await fs.readFile(path.join(root, 'app-shell.html'))) !== manifest.shellHash) throw new Error('App shell changed; rebuild');
  return manifest;
}
module.exports = { site, publicRoutes, digest, outputFile, canonicalPath, documents, horseRoutes, startServer, launchBrowser, verify };
