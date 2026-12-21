const fs = require('node:fs/promises');
const path = require('node:path');
const { site, publicRoutes, digest, outputFile, canonicalPath, documents, horseRoutes, startServer, launchBrowser, verify } = require('./lib/prerender.cjs');

async function main() {
  const root = path.resolve('dist/tlfWeb');
  const index = await fs.readFile(path.join(root, 'index.html'), 'utf8');
  if (!index.includes('data-prerendered="true"')) await fs.writeFile(path.join(root, 'app-shell.html'), index);
  await fs.rm(path.join(root, '.prerender-manifest.json'), { force: true });
  const [horses, routes] = await Promise.all([documents('horse'), documents('horseroute')]);
  const allRoutes = [...publicRoutes, ...horseRoutes(horses, routes)];
  const server = await startServer(root);
  let browser;
  try {
    browser = await launchBrowser();
    const pages = [];
    // Two isolated, anonymous pages at a time. No shared auth, saved filters or cookies.
    let next = 0;
    async function worker() {
      while (next < allRoutes.length) {
        const route = allRoutes[next++];
        const blockedWrites = [];
        const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
        try {
          await context.addInitScript(() => {
            window.__tlfPrerender = { pending: 0, changedAt: Date.now(), errors: [], domChangedAt: Date.now() };
            new MutationObserver(() => { window.__tlfPrerender.domChangedAt = Date.now(); })
              .observe(document, { childList: true, characterData: true, subtree: true });
          });
          await context.route('**/*', requestRoute => {
            const request = requestRoute.request();
            const url = new URL(request.url());
            if (/\/documents(?::commit|:batchWrite|\/)/.test(url.pathname) && ['PATCH', 'DELETE', 'POST'].includes(request.method())) {
              blockedWrites.push('Blocked a Firestore write');
              return requestRoute.abort();
            }
            if (['image', 'media', 'font'].includes(request.resourceType()) ||
                !(url.origin === server.origin || ['firestore.googleapis.com', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com'].includes(url.hostname))) {
              return requestRoute.abort();
            }
            return requestRoute.continue();
          });
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          await page.goto(server.origin + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
          await page.waitForFunction(() => {
            const state = window.__tlfPrerender;
            return state.errors.length || (document.querySelector('app-root[ng-version]') &&
              document.querySelector('.collection-toolbar h1, .collection-toolbar h2, .horse-summary h1, .mh-h1') &&
              state.pending === 0 && Date.now() - Math.max(state.changedAt, state.domChangedAt) > 1500);
          }, null, { timeout: 45000 });
          const state = await page.evaluate(() => window.__tlfPrerender);
          if (state.errors.length || errors.length || blockedWrites.length) throw new Error(`Rendering failed: ${[...state.errors, ...errors, ...blockedWrites].join('; ')}`);
          const result = await page.evaluate(({ canonical, route }) => {
            const root = document.querySelector('app-root');
            const heading = document.querySelector('.horse-summary h1, .collection-toolbar h1, .collection-toolbar h2, .mh-h1');
            if (!heading || root.innerText.trim().length < 200) throw new Error('Missing public page content');
            if (root.querySelector('.spinner-border') || /Loading progeny/.test(root.innerText)) throw new Error('Data still loading');
            if (route === '/horses' && !root.querySelector('a.horse-photo-card')) throw new Error('Horse collection is empty');
            if (['/', '/home'].includes(route) && !root.querySelector('a.mh-card')) throw new Error('Home page is missing featured horses');
            if (route.startsWith('/horse/') && !root.querySelector('.horse-summary h1')) throw new Error('Missing horse details');
            const title = ['/', '/home'].includes(route) ? 'Turra Lodge Farm | American Miniature Horses' : `${heading.textContent.trim()} | Turra Lodge Farm`;
            document.title = title;
            // Horse pages: "TLF Marvel, a 2021 bay American Miniature stallion by X out of Y. Bred by Z."
            const fact = label => [...root.querySelectorAll('.horse-summary dl > div')]
              .find(row => row.querySelector('dt')?.textContent.trim().toLowerCase() === label)?.querySelector('dd')?.textContent.replace(/\s+/g, ' ').trim() || '';
            const horseDescription = () => {
              const name = heading.textContent.trim();
              const [year, , gender] = (root.querySelector('.horse-subtitle')?.textContent || '').split('·').map(part => part.trim());
              const colour = fact('colour').toLowerCase();
              const kind = [/^\d{4}$/.test(year || '') ? year : '', colour, 'American Miniature', (gender || 'horse').toLowerCase()].filter(Boolean).join(' ');
              const article = /^[aeiou8]|^11|^18/i.test(kind) ? 'an' : 'a';
              const sire = fact('sire'), dam = fact('dam'), breeder = fact('bred by');
              const parents = (sire ? ` by ${sire}` : '') + (dam ? ` out of ${dam}` : '');
              return `${name}, ${article} ${kind}${parents}.` + (breeder ? ` Bred by ${breeder}.` : '');
            };
            const description = route.startsWith('/horse/') ? horseDescription() :
              document.querySelector('meta[name="Description"]').content;
            const setMeta = (property, content) => {
              let node = document.head.querySelector(`meta[property="${property}"]`);
              if (!node) { node = document.createElement('meta'); node.setAttribute('property', property); document.head.append(node); }
              node.content = content;
            };
            document.querySelector('meta[name="Description"]').content = description;
            // Horse pages share that horse's own portrait instead of the site-wide default image.
            const portrait = route.startsWith('/horse/') && root.querySelector('img.horse-portrait')?.src;
            if (portrait && /^https:/.test(portrait)) {
              setMeta('og:image', portrait); setMeta('og:image:secure_url', portrait);
              setMeta('og:image:alt', heading.textContent.trim());
              ['og:image:width', 'og:image:height', 'og:image:type'].forEach(property => document.head.querySelector(`meta[property="${property}"]`)?.remove());
              let card = document.head.querySelector('meta[name="twitter:card"]');
              if (!card) { card = document.createElement('meta'); card.setAttribute('name', 'twitter:card'); document.head.append(card); }
              card.content = 'summary_large_image';
              let image = document.head.querySelector('meta[name="twitter:image"]');
              if (!image) { image = document.createElement('meta'); image.setAttribute('name', 'twitter:image'); document.head.append(image); }
              image.content = portrait;
            }
            setMeta('og:title', title); setMeta('og:description', description); setMeta('og:url', canonical);
            let link = document.head.querySelector('link[rel="canonical"]');
            if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link); }
            link.href = canonical;
            root.setAttribute('data-prerendered', 'true');
            // Angular's serialized listeners aren't carried over; bootstrap replaces this root normally.
            // Component styles stay in the snapshot so the initial page also looks correct without JS.
            root.querySelectorAll('iframe').forEach(frame => frame.setAttribute('loading', 'lazy'));
            return { title, characters: root.innerText.trim().length, cards: root.querySelectorAll('a.horse-photo-card').length };
          }, { canonical: site + canonicalPath(route), route });
          const html = await page.content();
          const file = path.join(root, outputFile(route));
          await fs.mkdir(path.dirname(file), { recursive: true });
          await fs.writeFile(file, html);
          pages.push({ route, ...result, hash: digest(html) });
          console.log(`Prerendered ${route} (${result.characters} characters, ${result.cards} horse cards)`);
        } catch (error) { next = allRoutes.length; throw new Error(`${route}: ${error.message}`); }
        finally { await context.close(); }
      }
    }
    // Wait for both workers to stop before closing the shared server/browser.
    const workers = await Promise.allSettled([worker(), worker()]);
    const failed = workers.find(worker => worker.status === 'rejected');
    if (failed) throw failed.reason;
    pages.sort((a, b) => a.route.localeCompare(b.route));
    await fs.writeFile(path.join(root, '.prerender-manifest.json'), JSON.stringify({
      generatedAt: new Date().toISOString(), shellHash: digest(await fs.readFile(path.join(root, 'app-shell.html'))), pages
    }, null, 2));
    await verify(root);
    console.log(`Verified ${pages.length} public snapshots. Login and admin routes use the original app shell.`);
  } finally { if (browser) await browser.close(); await server.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
