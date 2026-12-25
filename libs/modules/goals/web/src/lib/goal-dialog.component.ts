import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatButtonModule} from '@angular/material/button';
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatSelectModule} from '@angular/material/select';
import {TranslocoPipe} from '@jsverse/transloco';
import {Goal, GoalInput, GOAL_HORIZONS} from '@pd/contracts';
import {NonNullableFormBuilder, ReactiveFormsModule} from '@angular/forms';

export interface GoalDialogResult {
  input: GoalInput;
  files: File[];
  removedPhotoIds: string[];
}

export interface GoalDialogData {
  goal?: Goal;
  horizon: Goal['horizon'];
}

/** Create or edit one goal. */
@Component({
  selector: 'pd-goal-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
    TranslocoPipe,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ (data.goal ? 'goals.dialog.edit' : 'goals.dialog.create') | transloco }}
    </h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="form">
        <mat-form-field>
          <mat-label>{{ 'goals.dialog.title' | transloco }}</mat-label>
          <input matInput formControlName="title" maxlength="120" required cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>{{ 'goals.dialog.description' | transloco }}</mat-label>
          <textarea matInput formControlName="description" rows="6" maxlength="4000"></textarea>
        </mat-form-field>
        <mat-form-field>
          <mat-label>{{ 'goals.dialog.horizon' | transloco }}</mat-label>
          <mat-select formControlName="horizon">
            @for (h of horizons; track h) {
              <mat-option [value]="h">{{ 'goals.tabs.' + h | transloco }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>{{ 'goals.dialog.progress' | transloco }}</mat-label>
          <input matInput type="number" min="0" max="100" formControlName="progress" required />
        </mat-form-field>
        <mat-form-field>
          <mat-label>{{ 'goals.dialog.dueDate' | transloco }}</mat-label>
          <input matInput type="date" formControlName="dueDate" />
        </mat-form-field>
        <div class="photos">
          <div class="file-row">
            <button matButton="tonal" type="button" (click)="pick.click()">
              {{ 'goals.dialog.photos' | transloco }} ({{ files().length + keptPhotos().length }}/3)
            </button>
            <input #pick type="file" hidden multiple accept="image/jpeg,image/png,image/webp" (change)="choose($any($event.target).files)" />
          </div>
          @for (photo of data.goal?.photos ?? []; track photo.id) {
            <span class="chip" (click)="removeKept(photo.id)">📷 ×</span>
          }
          @for (file of files(); track file.name) {
            <span class="chip">{{ file.name }} ×</span>
          }
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>
          {{ 'core.actions.cancel' | transloco }}
        </button>
        <button matButton="filled" type="submit" [disabled]="form.invalid">
          {{ 'goals.dialog.save' | transloco }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .form {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: min(520px, 80vw);
    }
    .photos { display: flex; flex-wrap: wrap; gap: 8px; }
    .file-row { flex-basis: 100%; }
    .chip { padding: 4px 8px; border-radius: 999px; background: var(--mat-sys-surface-container); cursor: pointer; }
  `,
})
export class GoalDialog {
  protected readonly data = inject<GoalDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<GoalDialog, GoalDialogResult>);
  protected readonly horizons = GOAL_HORIZONS;
  protected readonly files = signal<File[]>([]);
  protected readonly keptPhotos = signal<string[]>(
    this.data.goal?.photos.map(photo => photo.id) ?? [],
  );
  protected readonly removedPhotoIds = signal<string[]>([]);

  protected choose(list: FileList | null): void {
    const picked = Array.from(list ?? []).slice(0, 3 - this.keptPhotos().length);
    this.files.set(picked);
  }

  protected removeKept(id: string): void {
    this.keptPhotos.update(ids => ids.filter(photoId => photoId !== id));
    this.removedPhotoIds.update(ids => [...ids, id]);
  }

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: this.data.goal?.title ?? '',
    description: this.data.goal?.description ?? '',
    horizon: this.data.goal?.horizon ?? this.data.horizon,
    progress: this.data.goal?.progress ?? 0,
    dueDate: this.data.goal?.dueDate ?? '',
  });

  protected save(): void {
    if (this.form.invalid) {
      return;
    }
    const value = this.form.getRawValue();
    this.ref.close({
      input: {
        horizon: value.horizon,
        title: value.title,
        description: value.description || null,
        progress: Number(value.progress),
        dueDate: value.dueDate || null,
      },
      files: this.files(),
      removedPhotoIds: this.removedPhotoIds(),
    });
  }
}
