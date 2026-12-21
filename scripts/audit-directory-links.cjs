/* Read-only audit. Requires Node 18+. No Firebase credentials or writes are used.
   node scripts/audit-directory-links.cjs --project=PROJECT_ID --output=/path/to/report
*/
const fs = require('node:fs/promises');
const path = require('node:path');
const dns = require('node:dns/promises');
const net = require('node:net');

function publicAddress(address) {
  if (net.isIP(address) === 6) return !/^(::|f[cd]|fe[89ab])/i.test(address);
  const [a, b] = address.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127));
}

async function inspectURL(original) {
  let current = new URL(/^https?:\/\//i.test(original) ? original : `https://${original}`);
  for (let redirects = 0; redirects <= 8; redirects++) {
    if (!['http:', 'https:'].includes(current.protocol) || current.username || current.password) throw new Error('Unsupported URL');
    const addresses = await dns.lookup(current.hostname, { all: true });
    if (!addresses.length || addresses.some(a => !publicAddress(a.address))) throw new Error('Non-public address; skipped');
    const response = await fetch(current, {
      method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { 'User-Agent': 'TLF-Directory-Link-Audit/1.0', Accept: 'text/html,*/*;q=0.8' }
    });
    await response.body?.cancel();
    if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.get('location')) {
      current = new URL(response.headers.get('location'), current);
      continue;
    }
    return { status: response.status, finalURL: current.href, redirects };
  }
  throw new Error('Too many redirects');
}

async function checkLink(link) {
  const attempts = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await inspectURL(String(link.url || '').trim());
      attempts.push(result);
      if (result.status >= 200 && result.status < 300) {
        const parked = /(^|\.)(sedo\.com|afternic\.com|hugedomains\.com|dan\.com|parkingcrew\.net|bodis\.com)$/i.test(new URL(result.finalURL).hostname);
        return { ...link, category: parked ? 'needs-review' : 'responding',
          ...(parked ? { note: 'Redirects to domain parking or sales service' } : {}), attempts };
      }
    } catch (error) {
      attempts.push({ error: error.cause?.code || error.code || error.message });
    }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 1500));
  }
  const broken = attempts.every(result => [404, 410].includes(result.status));
  return { ...link, category: broken ? 'confirmed-404-or-410' : 'needs-review', attempts };
}

function decode(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key,
    value.stringValue ?? value.booleanValue ?? value.integerValue ?? null]));
}
const escapeMD = value => String(value ?? '').replace(/[|\r\n]/g, ' ');

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, '').split(/=(.*)/s).slice(0, 2)));
  if (!args.project || !args.output) throw new Error('Provide --project=PROJECT_ID --output=REPORT_DIRECTORY');
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(args.project)}/databases/(default)/documents:runQuery`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'link' }],
      where: { compositeFilter: { op: 'AND', filters: [
        { fieldFilter: { field: { fieldPath: 'type' }, op: 'EQUAL', value: { stringValue: 'FARM' } } },
        { fieldFilter: { field: { fieldPath: 'active' }, op: 'EQUAL', value: { booleanValue: true } } }
      ] } }, orderBy: [{ field: { fieldPath: 'description' }, direction: 'ASCENDING' }]
    } })
  });
  if (!response.ok) throw new Error(`Directory read failed: HTTP ${response.status} ${await response.text()}`);
  const records = (await response.json()).filter(row => row.document).map(row => ({ id: row.document.name.split('/').pop(), ...decode(row.document.fields) }));
  await fs.mkdir(args.output, { recursive: true });
  await fs.writeFile(path.join(args.output, 'directory-snapshot.json'), JSON.stringify(records, null, 2));
  console.log(`Read ${records.length} active FARM directory entries. Starting read-only HTTP audit.`);
  const results = [];
  let index = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (index < records.length) {
      const link = records[index++];
      const result = await checkLink(link);
      results.push(result);
      await fs.appendFile(path.join(args.output, 'progress.jsonl'), JSON.stringify(result) + '\n');
      if (results.length % 10 === 0 || result.category !== 'responding') {
        console.log(`${results.length}/${records.length}: ${result.category} — ${link.description}: ${JSON.stringify(result.attempts)}`);
      }
    }
  }));
  results.sort((a, b) => String(a.description).localeCompare(String(b.description)));
  const categories = ['responding', 'confirmed-404-or-410', 'needs-review'];
  const totals = Object.fromEntries(categories.map(category => [category, results.filter(row => row.category === category).length]));
  await fs.writeFile(path.join(args.output, 'results.json'), JSON.stringify({ project: args.project, auditedAt: new Date().toISOString(), totals, results }, null, 2));
  const report = ['# Directory link audit', '', `Project: ${args.project}. Read-only audit; no database records changed.`, '',
    ...Object.entries(totals).map(([category, count]) => `- ${category}: ${count}`), '',
    'HTTP responses establish reachability only. A responding site may still be outdated, parked or unrelated. Temporary failures and automated-access blocks require review.', ''];
  for (const category of ['confirmed-404-or-410', 'needs-review', 'responding']) {
    report.push(`## ${category}`, '', '| Listing | Country | Original URL | Checks | Final URL |', '| --- | --- | --- | --- | --- |');
    for (const row of results.filter(item => item.category === category)) {
      report.push(`| ${escapeMD(row.description)} | ${escapeMD(row.location)} | ${escapeMD(row.url)} | ${escapeMD(row.attempts.map(a => a.status || a.error).join(', '))} | ${escapeMD(row.attempts.at(-1).finalURL || '')} |`);
    }
    report.push('');
  }
  await fs.writeFile(path.join(args.output, 'report.md'), report.join('\n'));
  console.log('Audit complete:', JSON.stringify(totals));
  console.log(path.join(args.output, 'report.md'));
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { publicAddress, checkLink, inspectURL };
