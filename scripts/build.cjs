const { spawnSync } = require('node:child_process');
const args = process.argv.slice(2);
function run(script, argv = []) {
  const result = spawnSync(process.execPath, [script, ...argv], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run(require.resolve('@angular/cli/bin/ng'), ['build', ...args]);
const config = args.find(arg => arg.startsWith('--configuration='))?.split('=')[1] ||
  args[args.findIndex(arg => ['--configuration', '-c'].includes(arg)) + 1];
if (config !== 'development') run(require.resolve('./prerender.cjs'));
