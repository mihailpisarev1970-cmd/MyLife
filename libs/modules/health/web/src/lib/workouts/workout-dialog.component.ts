import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {NonNullableFormBuilder, ReactiveFormsModule} from '@angular/forms';
import {MatButtonModule} from '@angular/material/button';
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatProgressBarModule} from '@angular/material/progress-bar';
import {MatSelectModule} from '@angular/material/select';
import {TranslocoPipe} from '@jsverse/transloco';
import {WorkoutProgram, WorkoutProgramInput, WORKOUT_PROGRAM_MAX_CHARS} from '@pd/contracts';

export interface WorkoutDialogData {
  program?: WorkoutProgram;
  year: number;
}

const FIRST_YEAR = 2025;
const LAST_YEAR = Math.max(new Date().getFullYear() + 2, FIRST_YEAR);
const YEARS = Array.from({length: LAST_YEAR - FIRST_YEAR + 1}, (_, i) => FIRST_YEAR + i);
const MONTHS = Array.from({length: 12}, (_, i) => i + 1);

@Component({
  selector: 'pd-workout-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    ReactiveFormsModule,
    TranslocoPipe,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ (data.program ? 'health.workouts.edit' : 'health.workouts.new') | transloco }}
    </h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="form">
        <mat-form-field>
          <mat-label>{{ 'health.workouts.title' | transloco }}</mat-label>
          <input matInput formControlName="title" maxlength="200" required cdkFocusInitial />
        </mat-form-field>
        <div class="row">
          <mat-form-field>
            <mat-label>{{ 'health.workouts.year' | transloco }}</mat-label>
            <mat-select formControlName="year" required>
              @for (y of years; track y) {
                <mat-option [value]="y">{{ y }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>{{ 'health.workouts.month' | transloco }}</mat-label>
            <mat-select formControlName="month" required>
              @for (m of months; track m) {
                <mat-option [value]="m">{{ ('health.workouts.months.' + m) | transloco }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <mat-form-field>
          <mat-label>{{ 'health.workouts.day' | transloco }}</mat-label>
          <input matInput type="date" formControlName="day" required />
        </mat-form-field>
        <mat-form-field>
          <mat-label>{{ 'health.workouts.progress' | transloco }}</mat-label>
          <input matInput type="number" min="0" max="100" formControlName="progress" required />
        </mat-form-field>
        <mat-progress-bar mode="determinate" [value]="form.controls.progress.value || 0" />
        <mat-form-field class="content">
          <mat-label>{{ 'health.workouts.content' | transloco }}</mat-label>
          <textarea matInput rows="12" [maxlength]="maxChars" formControlName="content" placeholder="Например:&#10;Понедельник — грудь и трицепс&#10;Среда — спина и бицепс&#10;Пятница — ноги"></textarea>
          <mat-hint>{{ 'health.workouts.contentHint' | transloco }}</mat-hint>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>{{ 'core.actions.cancel' | transloco }}</button>
        <button matButton="filled" type="submit" [disabled]="form.invalid">{{ 'core.actions.save' | transloco }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: 6px; min-width: min(520px, 82vw); }
    .row { display: flex; gap: 12px; }
    .row > * { flex: 1; }
    .content { width: 100%; }
  `,
})
export class WorkoutDialog {
  protected readonly data = inject<WorkoutDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<WorkoutDialog, WorkoutProgramInput>);
  protected readonly years = YEARS;
  protected readonly months = MONTHS;
  protected readonly maxChars = WORKOUT_PROGRAM_MAX_CHARS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: this.data.program?.title ?? '',
    year: this.data.program?.year ?? this.data.year,
    month: this.data.program?.month ?? 1,
    day: this.data.program?.day ?? '',
    progress: this.data.program?.progress ?? 0,
    content: this.data.program?.content ?? '',
  });

  protected save(): void {
    if (this.form.invalid) {
      return;
    }
    const value = this.form.getRawValue();
    this.ref.close({
      title: value.title,
      year: Number(value.year),
      month: Number(value.month),
      day: value.day,
      progress: Number(value.progress),
      note: '',
      content: value.content,
    });
  }
}
