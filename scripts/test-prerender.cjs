const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { startServer, launchBrowser, verify, horseRoutes, canonicalPath } = require('./lib/prerender.cjs');

async function main() {
  const root = path.resolve('dist/tlfWeb');
  const manifest = await verify(root);
  assert.equal(canonicalPath('/home'), '/');
  const horse = { name: 'horse/id', fields: { name: { stringValue: 'H & Hs Echos Luck' } } };
  assert.deepEqual(horseRoutes([horse], [
    { name: 'horseroute/h & hs echos luck', fields: { id: { stringValue: 'id' } } },
    { name: 'horseroute/h-&-hs-echos-luck', fields: { id: { stringValue: 'id' } } },
    { name: 'horseroute/missing', fields: { id: { stringValue: 'deleted' } } }
  ]), ['/horse/h-&-hs-echos-luck']);
  const server = await startServer(root, { snapshots: true });
  let browser;
  try {
    browser = await launchBrowser();
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.route('**/*', route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
    const horsePage = manifest.pages.find(item => item.route.startsWith('/horse/') && item.cards > 0);
    for (const route of ['/', '/home', '/our-farm', '/contact', '/breeding/expected-foals', horsePage.route]) {
      await page.goto(server.origin + route);
      assert.equal(await page.locator('app-root').count(), 1);
      assert.ok((await page.locator('app-root').innerText()).trim().length > 200, route);
      assert.equal(await page.locator('app-root').getAttribute('data-prerendered'), 'true');
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://turralodgefarm.com' + canonicalPath(route));
    }
    await page.goto(server.origin + '/');
    assert.ok(await page.locator('a.mh-card').count() > 0);
    assert.equal(await page.locator('h1').count(), 1);
    assert.ok(await page.getByText('About the Farm', { exact: true }).count());
    await page.goto(server.origin + '/horses');
    assert.ok(await page.locator('a.horse-photo-card').count() > 0);
    assert.equal(await page.locator('.collection-option.selected').count(), 1);
    await page.goto(server.origin + horsePage.route);
    assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), await page.locator('img.horse-portrait').getAttribute('src'));
    const horseName = (await page.locator('.horse-summary h1').innerText()).trim();
    assert.ok((await page.locator('meta[name="Description"]').getAttribute('content')).startsWith(`${horseName}, a`), 'horse description');
    assert.equal(await page.locator('.horse-biography').count(), 0);
    // Sensitive and newly-created routes get a clean Angular shell, never a home snapshot.
    for (const route of ['/login', '/dashboard', '/horse/not-in-snapshot']) {
      const html = await (await fetch(server.origin + route)).text();
      assert.ok(!html.includes('data-prerendered="true"'), route);
      assert.ok(html.includes('<app-root></app-root>'), route);
    }
    await context.close();

    const live = await browser.newContext();
    const app = await live.newPage();
    const errors = [];
    app.on('pageerror', error => errors.push(error.message));
    await app.route('**/*', route => ['image', 'font', 'media'].includes(route.request().resourceType()) ? route.abort() : route.continue());
    await app.goto(server.origin + '/horses');
    await app.waitForFunction(() => window.getAllAngularTestabilities?.().length === 1);
    await app.locator('a.horse-photo-card').first().waitFor();
    await app.getByRole('button', { name: 'Foals', exact: true }).click();
    await app.waitForFunction(() => !document.querySelector('.spinner-border') && document.querySelector('a.horse-photo-card'));
    assert.equal(await app.getByRole('button', { name: 'Foals', exact: true }).getAttribute('aria-pressed'), 'true');
    await app.locator('a.horse-photo-card').first().click();
    await app.locator('.horse-summary h1').waitFor();
    assert.equal(await app.locator('app-root').count(), 1);
    await app.goto(server.origin + horsePage.route);
    await app.waitForFunction(() => window.getAllAngularTestabilities?.().length === 1);
    await app.locator('.horse-summary h1').waitFor();
    assert.equal(await app.locator('.horse-summary h1').count(), 1);
    await app.goto(server.origin + '/dashboard');
    await app.waitForURL('**/login');
    assert.deepEqual(errors, []);
    await live.close();
    console.log(`Prerender checks passed: ${manifest.pages.length} snapshot hashes; no-JS content, canonicals, punctuation, app-shell fallbacks, live filters, horse navigation, reload and admin guard.`);
  } finally { if (browser) await browser.close(); await server.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
