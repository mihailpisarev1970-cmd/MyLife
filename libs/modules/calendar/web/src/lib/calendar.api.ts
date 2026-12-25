import {httpResource} from '@angular/common/http';
import {inject, Injectable, Signal} from '@angular/core';
import {CALENDAR_READS, calendarApi} from '@pd/client-core';
import {CalendarEvent, CalendarEventInput} from '@pd/contracts';
import {DASHBOARD_CLIENT, fromCore} from '@pd/web-core';

export interface CalendarRange {
  from: string;
  to: string;
}

@Injectable({providedIn: 'root'})
export class CalendarApi {
  private readonly client = calendarApi(inject(DASHBOARD_CLIENT).api);

  events(range: Signal<CalendarRange>) {
    return httpResource<CalendarEvent[]>(
      () => CALENDAR_READS.list(range().from, range().to),
      {defaultValue: []},
    );
  }

  create(input: CalendarEventInput) {
    return fromCore(() => this.client.create(input));
  }

  update(id: string, input: CalendarEventInput) {
    return fromCore(() => this.client.update(id, input));
  }

  remove(id: string) {
    return fromCore(() => this.client.remove(id));
  }
}
