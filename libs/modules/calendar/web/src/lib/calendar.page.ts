import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {CalendarEvent, CalendarEventInput} from '@pd/contracts';
import {firstValueFrom} from 'rxjs';
import {CalendarApi} from './calendar.api';

interface Day {
  key: string;
  weekday: string;
  day: number;
  month: string;
  today: boolean;
}

const HOURS = Array.from({length: 24}, (_, i) => i);

@Component({
  selector: 'pd-calendar-page',
  imports: [FormsModule],
  templateUrl: './calendar.page.html',
  styleUrl: './calendar.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPage {
  private readonly calendarApi = inject(CalendarApi);

  readonly hours = HOURS;
  readonly anchor = signal(this.localDay(new Date()));
  readonly days = computed(() => this.weekDays(this.anchor()));
  readonly range = computed(() => ({
    from: this.days()[0].key,
    to: this.days()[this.days().length - 1].key,
  }));
  readonly eventsResource = this.calendarApi.events(this.range);
  readonly events = computed(() => this.eventsResource.value() ?? []);

  readonly editorOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly form = signal<CalendarEventInput>(this.emptyForm());

  readonly title = computed(() => {
    const first = new Date(`${this.days()[0].key}T00:00:00`);
    const last = new Date(`${this.days()[6].key}T00:00:00`);
    const locale = this.locale();
    if (first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()) {
      return `${new Intl.DateTimeFormat(locale, {month: 'long', year: 'numeric'}).format(first)}`;
    }
    return `${new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'short'}).format(first)} — ${new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'long', year: 'numeric'}).format(last)}`;
  });

  shiftWeek(delta: number): void {
    const date = new Date(`${this.anchor()}T12:00:00`);
    date.setDate(date.getDate() + delta * 7);
    this.anchor.set(this.localDay(date));
  }

  today(): void {
    this.anchor.set(this.localDay(new Date()));
  }

  openNew(day?: string, hour?: number): void {
    this.editingId.set(null);
    const start = hour === undefined ? '09:00' : `${String(hour).padStart(2, '0')}:00`;
    const endHour = Math.min(23, (hour ?? 9) + 1);
    this.form.set({
      title: '',
      day: day ?? this.anchor(),
      start,
      end: `${String(endHour).padStart(2, '0')}:00`,
      link: null,
      comment: null,
    });
    this.editorOpen.set(true);
  }

  openEvent(event: CalendarEvent): void {
    this.editingId.set(event.id);
    this.form.set({
      title: event.title,
      day: event.day,
      start: event.start,
      end: event.end,
      link: event.link,
      comment: event.comment,
    });
    this.editorOpen.set(true);
  }

  close(): void {
    this.editorOpen.set(false);
    this.editingId.set(null);
  }

  patch<K extends keyof CalendarEventInput>(key: K, value: CalendarEventInput[K]): void {
    this.form.update(current => ({...current, [key]: value}));
  }

  async save(): Promise<void> {
    const input = this.form();
    if (!input.title.trim()) {
      return;
    }
    const id = this.editingId();
    if (id) {
      await firstValueFrom(this.calendarApi.update(id, input));
    } else {
      await firstValueFrom(this.calendarApi.create(input));
    }
    this.close();
    this.eventsResource.reload();
  }

  async remove(): Promise<void> {
    const id = this.editingId();
    if (id && confirm('Удалить событие?')) {
      await firstValueFrom(this.calendarApi.remove(id));
      this.close();
      this.eventsResource.reload();
    }
  }

  eventsFor(day: string, hour: number): CalendarEvent[] {
    return this.events().filter(event => {
      if (event.day !== day) {
        return false;
      }
      const startHour = Number(event.start.slice(0, 2));
      const endHour = Number(event.end.slice(0, 2));
      return hour >= startHour && hour < (endHour === 0 ? 24 : endHour);
    });
  }

  trackEvent(_: number, event: CalendarEvent): string {
    return event.id;
  }

  private weekDays(anchor: string): Day[] {
    const date = new Date(`${anchor}T12:00:00`);
    const mondayOffset = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - mondayOffset);
    const locale = this.locale();
    const today = this.localDay(new Date());
    return Array.from({length: 7}, (_, index) => {
      const d = new Date(date);
      d.setDate(date.getDate() + index);
      return {
        key: this.localDay(d),
        weekday: new Intl.DateTimeFormat(locale, {weekday: 'short'}).format(d),
        day: d.getDate(),
        month: new Intl.DateTimeFormat(locale, {month: 'short'}).format(d),
        today: this.localDay(d) === today,
      };
    });
  }

  private localDay(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private locale(): string {
    return navigator.language || 'ru-RU';
  }

  private emptyForm(): CalendarEventInput {
    return {
      title: '',
      day: this.localDay(new Date()),
      start: '09:00',
      end: '10:00',
      link: null,
      comment: null,
    };
  }
}
