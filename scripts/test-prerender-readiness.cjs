const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const rx = require('rxjs');
const ts = require('typescript');
const operators = require('rxjs/operators');
const load = (file, requireFn) => {
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }
  }).outputText;
  const context = { exports: {}, window: {}, require: requireFn };
  vm.runInNewContext(output, context);
  return context;
};
const loading = load('src/app/shared/services/data-loading.ts', name => name === 'rxjs/operators' ? operators : rx).exports;
const context = load('src/app/shared/services/prerender-readiness.ts', name => name === './data-loading' ? loading : rx);
const track = context.exports.trackPrerenderRead;
const stream = new rx.Subject();
// Normal visitors: reads drive the loading indicator until their first value.
let shown = [];
const watch = loading.dataLoading$.subscribe(v => shown.push(v));
const seen = [];
const n = track(stream, 'normal').subscribe(v => seen.push(v));
stream.next(['x']); stream.next(['y']); n.unsubscribe(); watch.unsubscribe();
assert.deepEqual(seen, [['x'], ['y']]);
assert.deepEqual(shown, [false, true, false]);
const state = context.window.__tlfPrerender = { pending: 0, changedAt: 0, errors: [] };
const a = track(stream, 'a').subscribe();
assert.equal(state.pending, 1);
stream.next([]); assert.equal(state.pending, 0);
stream.next([]); assert.equal(state.pending, 0);
a.unsubscribe(); assert.equal(state.pending, 0);
const slow = new rx.Subject();
const b = track(slow, 'cancelled').subscribe();
assert.equal(state.pending, 1); b.unsubscribe(); assert.equal(state.pending, 0);
track(rx.throwError(new Error('denied')), 'failed read').subscribe({ error: () => {} });
assert.equal(state.pending, 0); assert.equal(state.errors.join(','), 'failed read');
track(rx.of([]), 'empty collection').subscribe(); assert.equal(state.pending, 0);
console.log('Prerender readiness checks passed: normal visitors drive the loading indicator, first data, repeated emissions, cancellation, errors and empty collections.');
