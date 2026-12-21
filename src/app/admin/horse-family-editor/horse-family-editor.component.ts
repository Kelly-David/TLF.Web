import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { V1HorseFamily } from '../../shared/models/v1.model';
import { HorseService } from '../../shared/services/horse.service';

@Component({
  selector: 'app-horse-family-editor',
  templateUrl: './horse-family-editor.component.html',
  styleUrls: ['./horse-family-editor.component.scss']
})
export class HorseFamilyEditorComponent implements OnInit, OnChanges, OnDestroy {
  @Input() horseId = '';
  @Input() horses: Array<{ Id?: string; Name?: string }> = [];
  families: V1HorseFamily[] = [];
  selection = new FormControl(null);
  form = this.fb.group({ description: ['', [Validators.required, Validators.maxLength(120)]], members: [[], Validators.required] });
  saving = false;
  message = '';
  error = '';
  private subscription?: Subscription;

  constructor(private fb: FormBuilder, private horseService: HorseService) { }

  ngOnInit(): void {
    this.subscription = this.horseService.V1GetFamilyCollection().subscribe({
      next: families => this.families = families,
      error: () => this.error = 'Could not load families. Please try again.'
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.horseId) this.newFamily();
  }

  newFamily(): void {
    this.selection.setValue(null);
    this.form.reset({ description: '', members: [] });
    this.message = '';
    this.error = '';
  }

  editFamily(family?: V1HorseFamily): void {
    this.message = '';
    this.error = '';
    this.form.reset({ description: family?.description || '', members: [...(family?.members || [])] });
  }

  get currentHorseAvailable(): boolean { return !!this.horseId && this.horses.some(horse => horse.Id === this.horseId); }
  get currentHorseIncluded(): boolean { return (this.form.get('members')?.value || []).includes(this.horseId); }

  addCurrentHorse(): void {
    if (!this.currentHorseAvailable || this.currentHorseIncluded) return;
    this.form.patchValue({ members: [...(this.form.get('members')?.value || []), this.horseId] });
    this.form.markAsDirty();
  }

  async save(): Promise<void> {
    if (this.form.invalid || this.saving) return;
    const value = this.form.value;
    const name = String(value.description || '').trim();
    if (!name) { this.error = 'Enter a family name.'; return; }
    if (this.families.some(f => f.id !== this.selection.value && f.description?.trim().toLowerCase() === name.toLowerCase())) {
      this.error = 'A family with this name already exists. Select it above to edit its members.';
      return;
    }
    this.saving = true;
    this.error = '';
    this.message = '';
    this.form.disable({ emitEvent: false });
    try {
      const id = await this.horseService.V1SaveFamily(this.selection.value, name, value.members || []);
      this.selection.setValue(id);
      this.form.markAsPristine();
      this.message = 'Family saved. Its members now show this family on their horse pages.';
    } catch {
      this.error = 'The family could not be saved. Your changes are still here; please try again.';
    } finally {
      this.form.enable({ emitEvent: false });
      this.saving = false;
    }
  }

  ngOnDestroy(): void { this.subscription?.unsubscribe(); }
}
