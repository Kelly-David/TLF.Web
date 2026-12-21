const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const rx = require('rxjs');
const ops = require('rxjs/operators');

class Control {
  constructor(value) { this.value = value; }
  setValue(value) { this.value = value; }
}
function load(file, className) {
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, experimentalDecorators: true }
  }).outputText;
  const context = { exports: {}, console, require: name => {
    if (name.endsWith('/prerender-readiness')) return { trackPrerenderRead: source => source };
    if (name === 'rxjs') return rx;
    if (name === 'rxjs/operators') return ops;
    if (name === '@angular/core') return { Injectable: () => type => type, Component: () => type => type, Input: () => () => {} };
    if (name === '@angular/forms') return { FormControl: Control, Validators: { required: () => {}, maxLength: () => () => {} } };
    if (name.endsWith('/strings')) return { Strings: { V1groupCollection: 'family' } };
    return {};
  }};
  vm.runInNewContext(output, context);
  return context.exports[className];
}

async function main() {
  const HorseService = load('src/app/shared/services/horse.service.ts', 'HorseService');
  const writes = [];
  let query;
  const firestore = {
    NewUid: () => 'new-family', timeStamp: 'server-time',
    doc: path => ({ set: async (data, options) => writes.push({ path, data, options }) }),
    col: (path, fn) => {
      if (fn) fn({ where: (...args) => { query = args; } });
      return { valueChanges: () => rx.of([]) };
    }
  };
  const service = new HorseService(firestore);
  assert.equal(await service.V1SaveFamily(null, '  Affair family  ', ['mare-a', 'mare-a', 'mare-b']), 'new-family');
  assert.equal(writes[0].path, 'family/new-family');
  assert.equal(writes[0].data.description, 'Affair family');
  assert.equal(writes[0].data.members.join(','), 'mare-a,mare-b');
  await service.V1SaveFamily('existing', 'Renamed', ['mare-c']);
  assert.equal(writes[1].path, 'family/existing');
  assert.equal(writes[1].options.merge, true);
  await assert.rejects(service.V1SaveFamily(null, ' ', ['a']));
  await assert.rejects(service.V1SaveFamily(null, 'Empty family', []));
  assert.equal(writes.length, 2);
  service.V1GetFamiliesForHorse('mare-b').subscribe();
  assert.equal(query.join(','), 'members,array-contains,mare-b');

  const Groups = load('src/app/horse/horse-groups/horse-groups.component.ts', 'HorseGroupsComponent');
  const first = new rx.BehaviorSubject({ members: ['mare-a', 'mare-b'] });
  const second = new rx.BehaviorSubject({ members: ['mare-b', 'mare-c'] });
  const groupService = { V1GetHorseFamilyGroupById: id => id === 'one' ? first : second };
  const a = new Groups(groupService), b = new Groups(groupService);
  a.horseId = 'mare-a'; b.horseId = 'mare-b';
  a.familyList = ['one', 'two']; b.familyList = ['one'];
  a.ngOnChanges(); b.ngOnChanges();
  assert.equal(a.horses.join(','), 'mare-b,mare-c');
  assert.equal(b.horses.join(','), 'mare-a');
  first.next({ members: ['mare-a', 'mare-b', 'mare-d'] });
  assert.equal(a.horses.join(','), 'mare-b,mare-d,mare-c');
  assert.equal(b.horses.join(','), 'mare-a,mare-d');
  second.next(null);
  assert.equal(a.horses.join(','), 'mare-b,mare-d');
  a.familyList = []; a.ngOnChanges();
  assert.equal(a.horses.length, 0);
  a.ngOnDestroy(); b.ngOnDestroy();
  assert.equal(first.observers.length, 0);
  assert.equal(second.observers.length, 0);

  const Horse = load('src/app/horse/horse/horse.component.ts', 'HorseComponent');
  const horseRecord = new rx.BehaviorSubject({ id: 'mare-a', family: ['legacy', 'one'] });
  const membership = new rx.BehaviorSubject([{ id: 'one' }]);
  const page = new Horse({
    V1GetHorseById: () => horseRecord,
    V1GetFamiliesForHorse: () => membership,
    V1GetImagesByHorseId: () => rx.of([])
  });
  page.horseID = 'mare-a'; page.ngOnChanges();
  let visibleIds;
  const pageSub = page.familyIds$.subscribe(ids => visibleIds = ids);
  assert.equal(visibleIds.join(','), 'legacy,one');
  membership.next([{ id: 'one' }, { id: 'two' }]);
  assert.equal(visibleIds.join(','), 'legacy,one,two');
  horseRecord.next({ id: 'mare-a', family: [] });
  assert.equal(visibleIds.join(','), 'one,two');
  membership.next([]);
  assert.equal(visibleIds.length, 0);
  pageSub.unsubscribe(); page.ngOnDestroy();

  const Editor = load('src/app/admin/horse-family-editor/horse-family-editor.component.ts', 'HorseFamilyEditorComponent');
  const form = {
    value: { description: 'Family', members: ['mare-b'] }, invalid: false,
    get(key) { return { value: this.value[key] }; },
    patchValue(value) { this.value = { ...this.value, ...value }; },
    reset(value) { this.value = value; },
    markAsDirty() {}, markAsPristine() {}, disable() {}, enable() {}
  };
  const editor = new Editor({ group: () => form }, { V1SaveFamily: async () => { throw new Error('permission denied'); } });
  editor.horseId = 'mare-a'; editor.horses = [{ Id: 'mare-a' }];
  editor.addCurrentHorse(); editor.addCurrentHorse();
  assert.equal(form.value.members.join(','), 'mare-b,mare-a');
  await editor.save();
  assert.equal(editor.saving, false);
  assert.ok(editor.error);
  assert.equal(form.value.members.join(','), 'mare-b,mare-a');
  console.log('Family checks passed: canonical saves, validation, membership query, live updates across members, deduplication, missing groups, teardown and failed-save recovery.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
