import { Component, Input, Output, EventEmitter, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { MediaService } from '../../../services/media.service';
import { FileUpload } from '../../../models/web.models';

let nextUploadId = 0;

@Component({
  selector: 'app-image-upload',
  templateUrl: './image-upload.component.html',
  styleUrls: ['./image-upload.component.scss']
})
export class ImageUploadComponent implements OnChanges, OnDestroy {
  @Input() imageUrl = '';
  @Input() label = 'Profile image';
  @Input() allowRemove = false;
  @Output() changes = new EventEmitter<string>();
  @Output() uploadingChange = new EventEmitter<boolean>();
  public readonly inputId = `image-upload-${nextUploadId++}`;
  public edit = false;
  public uploading = false;
  public error = '';
  private version = 0;

  constructor(private mediaService: MediaService) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.imageUrl) {
      this.version++;
      this.error = '';
      this.setUploading(false);
    }
  }

  ngOnDestroy(): void { this.version++; this.setUploading(false); }

  public async Upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || this.uploading) return;
    input.value = '';
    this.error = '';
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      this.error = 'Please choose a JPG, PNG, WebP or GIF image.';
      return;
    }
    const version = ++this.version;
    this.setUploading(true);
    try {
      const result = await this.mediaService.UploadAsync({ FileName: this.mediaService.NewUid(), File: file } as FileUpload);
      if (version !== this.version) return;
      if (!result.Url) throw new Error('No image URL returned');
      this.imageUrl = result.Url;
      this.edit = false;
      this.changes.emit(result.Url);
    } catch {
      if (version === this.version) this.error = 'Photo upload failed. Please try again.';
    } finally {
      if (version === this.version) this.setUploading(false);
    }
  }

  public Remove(): void {
    if (this.uploading) return;
    this.imageUrl = '';
    this.edit = false;
    this.error = '';
    this.changes.emit('');
  }

  private setUploading(value: boolean): void {
    if (this.uploading === value) return;
    this.uploading = value;
    this.uploadingChange.emit(value);
  }
}
