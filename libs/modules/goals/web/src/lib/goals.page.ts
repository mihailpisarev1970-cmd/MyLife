import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {CdkDragDrop, DragDropModule, moveItemInArray} from '@angular/cdk/drag-drop';
import {MatButtonModule} from '@angular/material/button';
import {MatButtonToggleModule} from '@angular/material/button-toggle';
import {MatCardModule} from '@angular/material/card';
import {MatDialog} from '@angular/material/dialog';
import {MatIconModule} from '@angular/material/icon';
import {MatProgressBarModule} from '@angular/material/progress-bar';
import {EmptyStateComponent} from '@pd/web-core';
import {TranslocoPipe, TranslocoService} from '@jsverse/transloco';
import {firstValueFrom, Observable} from 'rxjs';
import {Goal, GoalInput, GOAL_HORIZONS} from '@pd/contracts';
import {GoalDialog, GoalDialogData, GoalDialogResult} from './goal-dialog.component';
import {GoalPhotosDialog} from './goal-photos-dialog.component';
import {GoalsApi} from './goals.api';

/** My goals: four independent tabs with editable cards. */
@Component({
  selector: 'pd-goals-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DragDropModule,
    EmptyStateComponent,
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    TranslocoPipe,
  ],
  template: `
    <h1 class="page-title">{{ 'goals.title' | transloco }}</h1>
    <p class="intro">{{ 'goals.intro' | transloco }}</p>

    <div class="toolbar">
      <mat-button-toggle-group
        [value]="horizon()"
        (change)="horizon.set($event.value)"
        [hideSingleSelectionIndicator]="true"
      >
        @for (h of horizons; track h) {
          <mat-button-toggle [value]="h">
            {{ 'goals.tabs.' + h | transloco }}
          </mat-button-toggle>
        }
      </mat-button-toggle-group>
      <button matButton="filled" (click)="add()">
        <mat-icon>add</mat-icon>
        {{ 'goals.add' | transloco }}
      </button>
    </div>

    @if (goals.isLoading()) {
      <mat-progress-bar mode="indeterminate" />
    }
    @if (goals.error()) {
      <p class="error" role="alert">{{ 'goals.errors.load' | transloco }}</p>
    }

    <div class="grid" cdkDropList [cdkDropListData]="visible()" (cdkDropListDropped)="drop($event)">
      @for (goal of visible(); track goal.id) {
        <mat-card appearance="outlined" class="goal" cdkDrag>
          @if (goal.photos.length) {
            <button mat-icon-button class="photos-badge" (click)="showPhotos(goal)" [attr.aria-label]="'goals.photos' | transloco">
              <mat-icon>photo_camera</mat-icon>
            </button>
          }
          <mat-card-header>
            <mat-card-title>{{ goal.title }}</mat-card-title>
            <mat-card-subtitle>
              @if (goal.dueDate) {
                {{ 'goals.due' | transloco: {date: goal.dueDate} }}
              }
            </mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            @if (goal.description) {
              <p class="description">{{ goal.description }}</p>
            }
            <p class="progress">{{ 'goals.progress' | transloco: {value: goal.progress} }}</p>
            <mat-progress-bar mode="determinate" [value]="goal.progress" />
          </mat-card-content>
          <mat-card-actions align="end">
            <button matButton (click)="edit(goal)">
              <mat-icon>edit</mat-icon>
              {{ 'goals.edit' | transloco }}
            </button>
            <button matButton (click)="remove(goal)">
              <mat-icon>delete</mat-icon>
              {{ 'goals.delete' | transloco }}
            </button>
          </mat-card-actions>
        </mat-card>
      }
    </div>

    @if (!goals.isLoading() && !goals.error() && !visible().length) {
      <pd-empty-state
        icon="flag"
        [title]="'goals.title' | transloco"
        [text]="'goals.empty' | transloco"
      />
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .intro {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(360px, 100%), 1fr));
      gap: 16px;
      align-items: start;
    }
    .goal {
      border-radius: 18px;
      position: relative;
    }
    .photos-badge {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 2;
    }
    .goal { cursor: grab; }
    .goal:active, .goal.cdk-drag-dragging { cursor: grabbing; }
    .goal button { cursor: pointer; }
    .grid { touch-action: pan-y; }
    .cdk-drag-preview { box-shadow: 0 8px 24px rgba(0,0,0,.18); border-radius: 18px; }
    .cdk-drag-placeholder { opacity: .35; }
    .cdk-drag-animating { transition: transform 180ms cubic-bezier(0, 0, .2, 1); }
    .grid.cdk-drop-list-dragging .goal:not(.cdk-drag-placeholder) { transition: transform 180ms cubic-bezier(0, 0, .2, 1); }
    .description {
      white-space: pre-wrap;
      margin-bottom: 12px;
    }
    .progress {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
})
export class GoalsPage {
  private readonly api = inject(GoalsApi);
  private readonly dialog = inject(MatDialog);
  private readonly transloco = inject(TranslocoService);

  protected readonly horizons = GOAL_HORIZONS;
  protected readonly horizon = signal<Goal['horizon']>('month');
  protected readonly goals = this.api.list();
  protected readonly visible = computed(() =>
    (this.goals.value() ?? []).filter(goal => goal.horizon === this.horizon()),
  );

  protected async add(): Promise<void> {
    const result = await this.open({horizon: this.horizon()});
    if (!result) {
      return;
    }
    const created = await firstValueFrom(this.api.create(result.input));
    await this.applyPhotos(created.id, result);
    this.goals.reload();
  }

  protected async edit(goal: Goal): Promise<void> {
    const result = await this.open({goal, horizon: goal.horizon});
    if (!result) {
      return;
    }
    await firstValueFrom(this.api.update(goal.id, result.input));
    await this.applyPhotos(goal.id, result);
    this.goals.reload();
  }

  protected async drop(event: CdkDragDrop<Goal[]>): Promise<void> {
    const current = this.visible();
    const previous = [...current];
    moveItemInArray(current, event.previousIndex, event.currentIndex);
    const ordered = current.map((goal, index) => ({...goal, sortOrder: index}));
    const others = (this.goals.value() ?? []).filter(goal => goal.horizon !== this.horizon());
    this.goals.set([...others, ...ordered]);
    try {
      await firstValueFrom(this.api.reorder(ordered.map(goal => goal.id)));
    } catch {
      this.goals.set([...others, ...previous]);
      this.goals.reload();
    }
  }

  protected showPhotos(goal: Goal): void {
    this.dialog.open<GoalPhotosDialog, {goal: Goal}>(GoalPhotosDialog, {
      data: {goal},
      autoFocus: false,
    });
  }

  private async applyPhotos(goalId: string, result: GoalDialogResult): Promise<void> {
    for (const photoId of result.removedPhotoIds) {
      await firstValueFrom(this.api.removePhoto(goalId, photoId));
    }
    for (const file of result.files) {
      await firstValueFrom(this.api.addPhoto(goalId, file));
    }
  }

  protected async remove(goal: Goal): Promise<void> {
    const title = this.transloco.translate('goals.confirmDelete', {title: goal.title});
    if (confirm(title)) {
      await this.run(this.api.remove(goal.id));
    }
  }

  private open(data: GoalDialogData): Promise<GoalDialogResult | undefined> {
    return firstValueFrom(
      this.dialog
        .open<GoalDialog, GoalDialogData, GoalDialogResult>(GoalDialog, {data, autoFocus: false})
        .afterClosed(),
    );
  }

  private async run(request: Observable<unknown>): Promise<void> {
    await firstValueFrom(request);
    this.goals.reload();
  }
}
