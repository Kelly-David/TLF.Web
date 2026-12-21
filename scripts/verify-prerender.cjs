const path = require('node:path');
require('./lib/prerender.cjs').verify(path.resolve('dist/tlfWeb')).then(manifest => {
  console.log(`Hosting build verified: ${manifest.pages.length} prerendered public pages.`);
}).catch(error => { console.error('Build with npm run build before deploying:', error.message); process.exitCode = 1; });
