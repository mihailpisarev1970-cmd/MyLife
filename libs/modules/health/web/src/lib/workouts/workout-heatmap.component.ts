import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import {addDays, LocalDate, toLocalDate} from '@pd/contracts';

interface Cell {
  day: LocalDate;
  count: number;
}

/** A year of workout entries, the same GitHub-style grid as in the diary. */
@Component({
  selector: 'pd-workout-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="scroll" #scroll>
      <div
        class="grid"
        role="grid"
        [attr.aria-label]="year()"
        [style.grid-template-columns]="'repeat(' + weeks().length + ', minmax(0, 1fr))'"
      >
        @for (week of weeks(); track $index) {
          <div class="week" role="row">
            @for (cell of week; track $index) {
              @if (cell) {
                <button
                  type="button"
                  role="gridcell"
                  class="cell"
                  [class.has-entry]="cell.count > 0"
                  [class.selected]="cell.day === selected()"
                  [class.today]="cell.day === today()"
                  [style.background]="cellColor(cell.count)"
                  [title]="cell.day + (cell.count ? ' · ' + cell.count : '')"
                  [attr.aria-label]="cell.day"
                  (click)="daySelect.emit(cell.day)"
                ></button>
              } @else {
                <span class="cell blank"></span>
              }
            }
          </div>
        }
      </div>
    </div>
    <div class="legend">
      <span class="swatch"></span>
      <span>Тренировка</span>
    </div>
  `,
  styles: `
    :host { display: block; }
    .scroll { overflow-x: auto; padding-bottom: 4px; }
    .grid { display: grid; gap: 3px; min-width: 560px; max-width: 1100px; }
    .week { display: grid; grid-template-rows: repeat(7, auto); gap: 3px; min-width: 0; }
    .cell {
      width: 100%; min-width: 0; aspect-ratio: 1; padding: 0; border: 0;
      border-radius: 3px; background: color-mix(in srgb, var(--mat-sys-on-surface) 7%, transparent);
      cursor: pointer;
    }
    .cell.blank { background: none; cursor: default; }
    .cell:hover, .cell:focus-visible { outline: 2px solid var(--mat-sys-on-surface); outline-offset: 1px; }
    .cell.today { box-shadow: inset 0 0 0 2px var(--mat-sys-primary); }
    .cell.selected { outline: 2px solid var(--mat-sys-primary); outline-offset: 1px; }
    .legend {
      display: flex; align-items: center; gap: 6px; margin-top: 10px;
      font: 0.75rem / 1 var(--pd-font); color: var(--mat-sys-on-surface-variant);
    }
    .swatch { width: 11px; height: 11px; border-radius: 3px; background: var(--mat-sys-primary); }
  `,
})
export class WorkoutHeatmapComponent {
  readonly year = input.required<number>();
  readonly days = input.required<Record<string, number>>();
  readonly selected = input<LocalDate | null>(null);
  readonly today = input<LocalDate | null>(null);
  readonly daySelect = output<LocalDate>();

  private readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  private rolledFor: number | null = null;

  constructor() {
    afterRenderEffect(() => {
      const element = this.scroll()?.nativeElement;
      const year = this.year();
      this.weeks();
      if (!element || this.rolledFor === year) {
        return;
      }
      this.rolledFor = year;
      const target =
        element.querySelector<HTMLElement>('.cell.selected') ??
        element.querySelector<HTMLElement>('.cell.today') ??
        [...element.querySelectorAll<HTMLElement>('.cell.has-entry')].pop();
      if (target && element.scrollWidth > element.clientWidth) {
        const offset =
          target.getBoundingClientRect().left - element.getBoundingClientRect().left + element.scrollLeft;
        element.scrollLeft = offset - element.clientWidth / 2;
      }
    });
  }

  protected cellColor(count: number): string {
    if (!count) {
      return colorMixSurface(7);
    }
    const percent = Math.min(100, 35 + count * 25);
    return `color-mix(in srgb, var(--mat-sys-primary) ${percent}%, transparent)`;
  }

  protected readonly weeks = computed(() => {
    const year = this.year();
    const counts = this.days();
    const first = new Date(Date.UTC(year, 0, 1));
    const offset = (first.getUTCDay() + 6) % 7;
    const cells: (Cell | null)[] = Array.from({length: offset}, () => null);
    for (let i = 0; ; i++) {
      const parts = addDays({year, month: 1, day: 1}, i);
      if (parts.year !== year) {
        break;
      }
      const day = toLocalDate(parts);
      cells.push({day, count: counts[day] ?? 0});
    }
    const weeks: (Cell | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  });
}

function colorMixSurface(percent: number): string {
  return `color-mix(in srgb, var(--mat-sys-on-surface) ${percent}%, transparent)`;
}
