import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {MatButtonModule} from '@angular/material/button';
import {MatDialog} from '@angular/material/dialog';
import {MatIconModule} from '@angular/material/icon';
import {MatProgressBarModule} from '@angular/material/progress-bar';
import {TranslocoPipe} from '@jsverse/transloco';
import {WorkoutProgram, WorkoutProgramInput} from '@pd/contracts';
import {firstValueFrom, switchMap} from 'rxjs';
import {HealthApi} from '../health.api';
import {WorkoutDialog, WorkoutDialogData} from './workout-dialog.component';

/** Full workout program, opened by clicking its tile. */
@Component({
  selector: 'pd-workout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, TranslocoPipe],
  template: `
    <button matButton (click)="back()">
      <mat-icon>arrow_back</mat-icon>
      {{ 'health.workouts.back' | transloco }}
    </button>
    @if (program(); as p) {
      <h1 class="page-title">{{ p.title }}</h1>
      <p class="meta">{{ p.year }} · {{ ('health.workouts.months.' + p.month) | transloco }} · {{ p.day }}</p>
      <mat-progress-bar mode="determinate" [value]="p.progress" />
      <p class="meta">{{ 'health.workouts.progressShort' | transloco: {value: p.progress} }}</p>
      <section class="content">{{ p.content }}</section>
      <div class="actions">
        <button matButton="filled" (click)="edit(p)">
          <mat-icon>edit</mat-icon>
          {{ 'health.workouts.edit' | transloco }}
        </button>
        <button matButton (click)="remove(p)">
          <mat-icon>delete</mat-icon>
          {{ 'health.workouts.delete' | transloco }}
        </button>
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .meta { color: var(--mat-sys-on-surface-variant); }
    .content { white-space: pre-wrap; padding: 20px; border: 1px solid var(--mat-sys-outline-variant); border-radius: 16px; min-height: 360px; }
    .actions { display: flex; gap: 8px; }
  `,
})
export class WorkoutPage {
  private readonly api = inject(HealthApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  protected readonly program = signal<WorkoutProgram | null>(null);

  constructor() {
    this.route.paramMap
      .pipe(switchMap(params => this.api.workoutProgram(params.get('id') ?? '')))
      .subscribe(program => this.program.set(program));
  }

  protected back(): void {
    void this.router.navigate(['/health/workouts']);
  }

  protected async edit(program: WorkoutProgram): Promise<void> {
    const input = await firstValueFrom(
      this.dialog
        .open<WorkoutDialog, WorkoutDialogData, WorkoutProgramInput>(WorkoutDialog, {
          data: {program, year: program.year},
          autoFocus: false,
        })
        .afterClosed(),
    );
    if (input) {
      const updated = await this.api.client.updateWorkoutProgram(program.id, input);
      this.program.set(updated);
    }
  }

  protected async remove(program: WorkoutProgram): Promise<void> {
    if (confirm(`Удалить «${program.title}»?`)) {
      await this.api.client.removeWorkoutProgram(program.id);
      await this.back();
    }
  }
}
