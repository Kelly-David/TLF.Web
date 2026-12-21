const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const rx = require('rxjs');
const ops = require('rxjs/operators');
class Emitter {
  constructor() { this.listeners = []; }
  emit(value) { this.listeners.forEach(fn => fn(value)); }
  subscribe(fn) { this.listeners.push(fn); }
}
class Control {
  constructor(value) { this.value = value?.value ?? value; }
  setValue(value) { this.value = value; }
  markAsDirty() { this.dirty = true; }
}
class ArrayControl {
  constructor() { this.controls = []; }
  clear() { this.controls = []; }
  push(value) { this.controls.push(value); }
  get length() { return this.controls.length; }
  get value() { return this.controls.map(item => item.value); }
}
const builder = {
  array: () => new ArrayControl(),
  group(config) {
    const controls = Object.fromEntries(Object.entries(config).map(([key, value]) => [key,
      value instanceof ArrayControl ? value : new Control(Array.isArray(value) ? value[0] : value)]));
    return { invalid: false, get: key => controls[key], patchValue: values => {
      Object.entries(values).forEach(([key, value]) => controls[key]?.setValue(value));
    } };
  }
};
function load(file, name) {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, experimentalDecorators: true }
  }).outputText;
  const context = { exports: {}, console, confirm: () => true, require: name => {
    if (name === 'rxjs') return rx;
    if (name === 'rxjs/operators') return ops;
    if (name === '@angular/core') return { Component: () => type => type, Input: () => () => {}, Output: () => () => {}, EventEmitter: Emitter };
    if (name === '@angular/forms') return { Validators: { required: () => {} } };
    if (name.endsWith('/web.models')) return { ActionType: { Add: 1, Update: 2 } };
    return {};
  }};
  vm.runInNewContext(compiled, context);
  return context.exports[name];
}
async function main() {
  const Parents = load('src/app/horse/horse-parents/horse-parents.component.ts', 'HorseParentsComponent');
  const card = new Parents();
  card.horse = { sire: 'Sire', dam: 'Dam', sireProfile: 'sire.jpg', damProfile: 'dam.jpg',
    pedigree: { sire: 'Fallback sire', dam: 'Fallback dam', gsiretop: 'Paternal grandsire', gdamtop: 'Paternal granddam',
      gsirebtm: 'Maternal grandsire', gdambtm: 'Maternal granddam' } };
  assert.equal(card.parents[0].sire, 'Paternal grandsire');
  assert.equal(card.parents[0].dam, 'Paternal granddam');
  assert.equal(card.parents[1].sire, 'Maternal grandsire');
  assert.equal(card.parents[1].dam, 'Maternal granddam');
  assert.equal(card.parents[0].image, 'sire.jpg');
  assert.equal(card.parents[1].image, 'dam.jpg');
  delete card.horse.sire; assert.equal(card.parents[0].name, 'Fallback sire');
  card.horse = {}; assert.equal(card.parents.length, 2);

  const Editor = load('src/app/admin/horse-edit/horse-edit.component.ts', 'HorseEditComponent');
  const writes = [];
  const service = { V1GetFamilyCollection: () => rx.of([]), V1GetImagesByHorseId: () => rx.of([]),
    V1UpdateHorse: (id, horse) => writes.push({ id, horse }), V1AddHorse: horse => writes.push({ horse }) };
  const editor = new Editor(service, builder, {});
  editor.PatchForm({ id: 'test', name: 'Horse', sireProfile: 'old-sire.jpg', damProfile: 'old-dam.jpg' });
  assert.equal(editor.FormSireProfile, 'old-sire.jpg');
  editor.UpdateParentProfile('Sire', 'new-sire.jpg');
  assert.equal(editor.form.get('FormSireProfile').dirty, true);
  editor.input = { Type: 2 };
  editor.SetImageUploadState('sire', true);
  editor.SaveForm(); assert.equal(writes.length, 0, 'Save must wait for uploads');
  editor.SetImageUploadState('dam', true); editor.SetImageUploadState('sire', false);
  editor.SaveForm(); assert.equal(writes.length, 0, 'Parallel dam upload must still block save');
  editor.SetImageUploadState('dam', false);
  editor.SaveForm();
  assert.equal(writes[0].horse.sireProfile, 'new-sire.jpg');
  assert.equal(writes[0].horse.damProfile, 'old-dam.jpg');
  editor.UpdateParentProfile('Dam', ''); editor.SaveForm();
  assert.equal(writes[1].horse.damProfile, '', 'Removal must clear a previously saved URL');
  editor.PatchForm({ id: 'other', name: 'Other horse' });
  assert.equal(editor.FormSireProfile, ''); assert.equal(editor.FormDamProfile, '', 'Switching horses must clear old photos');
  editor.input = { Type: 1 }; editor.UpdateParentProfile('Dam', 'add-dam.jpg'); editor.SaveForm();
  assert.equal(writes[2].horse.damProfile, 'add-dam.jpg');
  editor.ngOnDestroy();

  const Upload = load('src/app/shared/components/form-controls/image-upload/image-upload.component.ts', 'ImageUploadComponent');
  let resolveUpload, rejectUpload, uploads = 0;
  const media = { NewUid: () => 'photo-id', UploadAsync: () => {
    uploads++; return new Promise((resolve, reject) => { resolveUpload = resolve; rejectUpload = reject; });
  } };
  const uploader = new Upload(media), changes = [], statuses = [];
  uploader.changes.subscribe(value => changes.push(value)); uploader.uploadingChange.subscribe(value => statuses.push(value));
  uploader.imageUrl = 'existing.jpg';
  const event = type => ({ target: { files: [{ type }], value: 'chosen' } });
  await uploader.Upload(event('text/plain')); assert.equal(uploads, 0); assert.ok(uploader.error);
  const task = uploader.Upload(event('image/jpeg'));
  assert.equal(uploader.uploading, true); uploader.Remove(); assert.equal(uploader.imageUrl, 'existing.jpg');
  resolveUpload({ Url: 'uploaded.jpg' }); await task;
  assert.equal(changes.join(','), 'uploaded.jpg'); assert.equal(statuses.join(','), 'true,false');
  const failed = uploader.Upload(event('image/png')); rejectUpload(new Error('network')); await failed;
  assert.equal(uploader.imageUrl, 'uploaded.jpg'); assert.ok(uploader.error); assert.equal(uploader.uploading, false);
  uploader.Remove(); assert.equal(changes.at(-1), '');
  const stale = uploader.Upload(event('image/webp')); uploader.ngOnDestroy();
  resolveUpload({ Url: 'stale.jpg' }); await stale;
  assert.equal(changes.at(-1), '', 'A destroyed uploader must not emit into another horse');
  console.log('Parent checks passed: both grandparent mappings, missing fields, load/save/add/clear, dirty state, concurrent upload save guard, validation, upload errors and stale-upload protection.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
