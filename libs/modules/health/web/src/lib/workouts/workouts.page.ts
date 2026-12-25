import {DatePipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MatButtonModule} from '@angular/material/button';
import {MatCardModule} from '@angular/material/card';
import {MatDialog} from '@angular/material/dialog';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatIconModule} from '@angular/material/icon';
import {MatInputModule} from '@angular/material/input';
import {MatProgressBarModule} from '@angular/material/progress-bar';
import {MatSelectModule} from '@angular/material/select';
import {TranslocoPipe} from '@jsverse/transloco';
import {LocalDate, parseLocalDate, WorkoutProgram, WorkoutProgramInput} from '@pd/contracts';
import {firstValueFrom} from 'rxjs';
import {HealthApi} from '../health.api';
import {WorkoutDialog, WorkoutDialogData} from './workout-dialog.component';
import {WorkoutHeatmapComponent} from './workout-heatmap.component';

@Component({
  selector: 'pd-health-workouts-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    TranslocoPipe,
    WorkoutHeatmapComponent,
  ],
  template: `
    <header class="page-header">
      <h1 class="page-title">{{ 'health.tabs.workouts' | transloco }}</h1>
      <button matButton="filled" (click)="add()">
        <mat-icon>add</mat-icon>
        {{ 'health.workouts.add' | transloco }}
      </button>
    </header>

    @if (busy()) { <mat-progress-bar mode="indeterminate" /> }
    @if (error()) { <p class="error" role="alert">{{ 'health.workouts.error' | transloco }}</p> }

    <div class="stats">
      <div class="tile">
        <span class="label">{{ 'health.workouts.stats.total' | transloco }}</span>
        <span class="value">{{ allPrograms().length }}</span>
      </div>
      <div class="tile">
        <span class="label">{{ 'health.workouts.stats.year' | transloco }}</span>
        <span class="value">{{ visible().length }}</span>
      </div>
      <div class="tile wide">
        <span class="label">{{ 'health.workouts.stats.last' | transloco }}</span>
        <span class="value small">{{ lastProgramTitle() }}</span>
      </div>
    </div>

    <mat-card appearance="outlined" class="calendar">
      <mat-card-header>
        <mat-card-title>{{ 'health.workouts.calendar' | transloco }}</mat-card-title>
        <span class="year-nav">
          <button matIconButton (click)="year.set(year() - 1)" aria-label="РџСЂРµРґС‹РґСѓС‰РёР№ РіРѕРґ">
            <mat-icon>chevron_left</mat-icon>
          </button>
          <span class="year">{{ year() }}</span>
          <button matIconButton (click)="year.set(year() + 1)" aria-label="РЎР»РµРґСѓСЋС‰РёР№ РіРѕРґ">
            <mat-icon>chevron_right</mat-icon>
          </button>
        </span>
      </mat-card-header>
      <mat-card-content>
        <pd-workout-heatmap
          [year]="year()"
          [days]="daysByDate()"
          [selected]="selectedDay()"
          [today]="today"
          (daySelect)="selectDay($event)"
        />
      </mat-card-content>
    </mat-card>

    <div class="layout">
      <section class="list">
        <label class="search">
          <mat-icon>search</mat-icon>
          <input [(ngModel)]="query" [placeholder]="'health.workouts.search' | transloco" />
        </label>
        <button matButton class="today" (click)="selectDay(today)">
          {{ 'health.workouts.today' | transloco }}
        </button>
        <div class="panel-title">{{ monthLabel() }}</div>
        @for (program of filtered(); track program.id) {
          <button type="button" class="entry" [class.active]="program.id === selectedId()" (click)="selectProgram(program)">
            <span class="entry-head">
              <span>{{ program.title }}</span>
              <span>{{ program.progress }}%</span>
            </span>
            <span class="entry-date small">{{ program.day | date: 'dd.MM.yyyy' }}</span>
            <span class="entry-preview">{{ snippet(program) }}</span>
          </button>
        } @empty {
          <p class="empty">{{ 'health.workouts.emptyMonth' | transloco }}</p>
        }
      </section>

      <section class="main">
        @if (current(); as program) {
          <mat-card appearance="outlined" class="editor">
            <mat-card-header>
              <mat-card-title>{{ program.title }}</mat-card-title>
              <mat-card-subtitle>{{ program.day | date: 'EEEE, d MMMM yyyy' }}</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              <mat-progress-bar mode="determinate" [value]="program.progress" />
              <p class="meta">{{ 'health.workouts.progressShort' | transloco: {value: program.progress} }}</p>
              <label class="field">
                <span>{{ 'health.workouts.content' | transloco }}</span>
                <textarea rows="16" [ngModel]="draft()" (ngModelChange)="draft.set($event)"></textarea>
              </label>
            </mat-card-content>
            <mat-card-actions align="end">
              <button matButton (click)="edit(program)">
                <mat-icon>edit</mat-icon>
                {{ 'health.workouts.edit' | transloco }}
              </button>
              <button matButton (click)="remove(program)">
                <mat-icon>delete</mat-icon>
                {{ 'health.workouts.delete' | transloco }}
              </button>
              <button matButton="filled" (click)="saveContent(program)">
                <mat-icon>save</mat-icon>
                {{ 'core.actions.save' | transloco }}
              </button>
            </mat-card-actions>
          </mat-card>
        } @else {
          <mat-card appearance="outlined" class="editor empty-editor">
            <mat-card-content>
              <h2>{{ selectedDay() | date: 'EEEE, d MMMM yyyy' }}</h2>
              <p class="empty">{{ 'health.workouts.emptyDay' | transloco }}</p>
              <button matButton="filled" (click)="addOnDay()">
                <mat-icon>add</mat-icon>
                {{ 'health.workouts.new' | transloco }}
              </button>
            </mat-card-content>
          </mat-card>
        }
      </section>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    .page-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .page-title { margin: 0; font: 700 1.7rem / 1.2 var(--pd-font-heading); }
    .stats { display: grid; grid-template-columns: repeat(3, minmax(140px, 1fr)); gap: 12px; }
    .tile { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid var(--pd-border); border-radius: var(--pd-radius); background: var(--pd-card); }
    .label { font: 600 0.7rem / 1.2 var(--pd-font); letter-spacing: 0.05em; text-transform: uppercase; color: var(--mat-sys-on-surface-variant); }
    .value { font: 800 1.5rem / 1 var(--pd-font-heading); }
    .value.small { font-size: 1rem; }
    .calendar mat-card-header { align-items: center; justify-content: space-between; }
    .year-nav { display: flex; align-items: center; margin-left: auto; }
    .year { font: 700 1rem / 1 var(--pd-font-heading); }
    .layout { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; gap: 16px; align-items: start; }
    .list { display: flex; flex-direction: column; gap: 4px; }
    .search { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px; border: 1px solid var(--pd-border); border-radius: 14px; background: var(--pd-card); }
    .search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--mat-sys-on-surface); font: 0.95rem / 1 var(--pd-font); }
    .panel-title { padding: 4px 4px 8px; font: 700 0.9rem / 1.3 var(--pd-font-heading); text-transform: capitalize; }
    .entry { display: flex; flex-direction: column; gap: 4px; width: 100%; padding: 10px 12px; border: 1px solid transparent; border-radius: 14px; background: none; color: inherit; text-align: left; font: inherit; cursor: pointer; }
    .entry:hover { background: color-mix(in srgb, var(--mat-sys-on-surface) 5%, transparent); }
    .entry.active { border-color: color-mix(in srgb, var(--mat-sys-primary) 40%, transparent); background: color-mix(in srgb, var(--mat-sys-primary) 14%, transparent); }
    .entry-head { display: flex; justify-content: space-between; gap: 8px; font: 600 0.9rem / 1.3 var(--pd-font); }
    .entry-date.small { font: 600 0.75rem / 1.2 var(--pd-font); color: var(--mat-sys-on-surface-variant); }
    .entry-preview { font: 0.8rem / 1.4 var(--pd-font); color: var(--mat-sys-on-surface-variant); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .main { min-width: 0; }
    .editor textarea { width: 100%; box-sizing: border-box; margin-top: 8px; padding: 12px; border: 1px solid var(--pd-border); border-radius: 12px; background: var(--pd-surface-1); color: var(--mat-sys-on-surface); font: 0.95rem / 1.5 var(--pd-font); resize: vertical; }
    .field { display: flex; flex-direction: column; gap: 4px; margin-top: 12px; font: 600 0.8rem / 1.2 var(--pd-font); }
    .meta, .empty { color: var(--mat-sys-on-surface-variant); }
    .error { color: var(--mat-sys-error); }
    @media (max-width: 800px) {
      .stats { grid-template-columns: repeat(3, 1fr); }
      .tile.wide { grid-column: 1 / -1; }
      .layout { grid-template-columns: 1fr; }
    }
  `,
})
export class WorkoutsPage {
  private readonly api = inject(HealthApi);
  private readonly dialog = inject(MatDialog);

  protected readonly today: LocalDate = this.localDay(new Date());
  protected readonly year = signal(parseLocalDate(this.today).year);
  protected readonly selectedDay = signal<LocalDate>(this.today);
  protected readonly query = signal('');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly draft = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal(false);

  protected readonly programs = this.api.workoutPrograms();
  protected readonly allPrograms = computed(() => this.programs.value() ?? []);
  protected readonly visible = computed(() =>
    this.allPrograms().filter(p => p.year === this.year()),
  );
  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.visible()
      .filter(p => !query || `${p.title} ${p.content}`.toLowerCase().includes(query))
      .sort((a, b) => b.day.localeCompare(a.day));
  });
  protected readonly daysByDate = computed(() => {
    const counts: Record<string, number> = {};
    for (const program of this.visible()) {
      counts[program.day] = (counts[program.day] ?? 0) + 1;
    }
    return counts;
  });
  protected readonly monthLabel = computed(() => {
    const {year, month} = parseLocalDate(this.selectedDay());
    return new Intl.DateTimeFormat(navigator.language || 'ru-RU', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, month - 1, 1));
  });
  protected readonly lastProgramTitle = computed(() => {
    const all = [...this.allPrograms()].sort((a, b) => b.day.localeCompare(a.day));
    return all[0]?.title ?? 'вЂ”';
  });

  constructor() {
    const dayPrograms = this.programsForDay(this.today);
    if (dayPrograms.length) {
      this.selectProgram(dayPrograms[0]);
    }
  }

  protected current(): WorkoutProgram | undefined {
    const id = this.selectedId();
    return id ? this.allPrograms().find(p => p.id === id) : undefined;
  }

  protected programsForDay(day: LocalDate): WorkoutProgram[] {
    return this.allPrograms().filter(p => p.day === day);
  }

  protected selectDay(day: LocalDate): void {
    this.selectedDay.set(day);
    this.year.set(parseLocalDate(day).year);
    const programs = this.programsForDay(day);
    if (programs.length) {
      this.selectProgram(programs[0]);
    } else {
      this.selectedId.set(null);
      this.draft.set('');
    }
  }

  protected selectProgram(program: WorkoutProgram): void {
    this.selectedId.set(program.id);
    this.draft.set(program.content ?? '');
    this.selectedDay.set(program.day);
    this.year.set(program.year);
  }

  protected snippet(program: WorkoutProgram): string {
    return program.content.trim().slice(0, 180) || 'вЂ”';
  }

  protected add(): void {
    void this.openDialog({year: this.year(), day: this.selectedDay()});
  }

  protected addOnDay(): void {
    void this.openDialog({year: this.year(), day: this.selectedDay()});
  }

  protected async saveContent(program: WorkoutProgram): Promise<void> {
    this.busy.set(true);
    this.error.set(false);
    try {
      await this.api.client.updateWorkoutProgram(program.id, {
        title: program.title,
        year: program.year,
        month: program.month,
        day: program.day,
        progress: program.progress,
        note: program.note,
        content: this.draft(),
      });
      this.programs.reload();
    } catch {
      this.error.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  protected edit(program: WorkoutProgram): void {
    void this.openDialog({program, year: program.year, day: program.day});
  }

  protected remove(program: WorkoutProgram): void {
    if (!confirm(`РЈРґР°Р»РёС‚СЊ В«${program.title}В»?`)) {
      return;
    }
    void this.api.client
      .removeWorkoutProgram(program.id)
      .then(() => {
        this.selectedId.set(null);
        this.programs.reload();
      })
      .catch(() => this.error.set(true));
  }

  private async openDialog(data: WorkoutDialogData & {day?: LocalDate}): Promise<void> {
    const input = await firstValueFrom(
      this.dialog
        .open<WorkoutDialog, WorkoutDialogData, WorkoutProgramInput>(WorkoutDialog, {data, autoFocus: false})
        .afterClosed(),
    );
    if (!input) {
      return;
    }
    this.busy.set(true);
    this.error.set(false);
    try {
      await this.api.client.saveWorkoutProgram(input);
      this.programs.reload();
      this.year.set(input.year);
      this.selectedDay.set(input.day);
    } catch {
      this.error.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  private localDay(date: Date): LocalDate {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}

