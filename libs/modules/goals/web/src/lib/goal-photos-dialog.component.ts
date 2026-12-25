import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {MatButtonModule} from '@angular/material/button';
import {MAT_DIALOG_DATA, MatDialogModule, MatDialogRef} from '@angular/material/dialog';
import {MatIconModule} from '@angular/material/icon';
import {Goal} from '@pd/contracts';
import {GoalsApi} from './goals.api';

/** A lightbox with the goal's photos, opened from the camera icon on a tile. */
@Component({
  selector: 'pd-goal-photos-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatDialogModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>{{ data.goal.title }}</h2>
    <mat-dialog-content class="viewer">
      @if (url()) {
        <img [src]="url()" alt="Goal photo" />
      } @else {
        <p>Загрузка…</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions class="viewer-actions">
      <div>
        @for (photo of data.goal.photos; track photo.id; let i = $index) {
          <button matButton [disabled]="i === index()" (click)="show(i)">{{ i + 1 }}</button>
        }
      </div>
      <button matButton mat-dialog-close>Закрыть</button>
    </mat-dialog-actions>
  `,
  styles: `
    .viewer {
      width: 100%;
      max-width: min(1920px, calc(100vw - 48px));
      max-height: calc(100vh - 180px);
      padding: 0;
      margin: 0;
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .viewer-actions {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding-top: 12px;
    }
    :host { display: block; width: 100%; overflow-x: hidden; }
    mat-dialog-content { overflow-x: hidden !important; }
    img {
      display: block;
      max-width: 100%;
      max-height: calc(100vh - 180px);
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 12px;
    }
    @media (max-width: 600px) {
      .viewer { max-width: 100vw; max-height: calc(100vh - 150px); }
      img { max-height: calc(100vh - 150px); border-radius: 8px; }
      .viewer-actions { flex-wrap: wrap; }
    }
  `,
})
export class GoalPhotosDialog {
  readonly data = inject<{goal: Goal}>(MAT_DIALOG_DATA);
  private readonly api = inject(GoalsApi);
  private readonly ref = inject(MatDialogRef<GoalPhotosDialog>);
  protected readonly index = signal(0);
  protected readonly url = signal('');

  constructor() {
    this.show(0);
  }

  protected async show(index: number): Promise<void> {
    this.index.set(index);
    const photo = this.data.goal.photos[index];
    if (!photo) {
      return;
    }
    const blob = await firstValueFrom(this.api.photo(photo.id));
    this.url.set(URL.createObjectURL(blob));
  }
}
