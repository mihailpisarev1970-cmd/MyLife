import {CalendarEvent, CalendarEventInput} from '@pd/contracts';
import {ApiClient, apiRequest} from '../api-client';

const BASE = '/api/calendar';

export const CALENDAR_READS = {
  list: (from?: string, to?: string) =>
    apiRequest(BASE, {from, to}),
};

export function calendarApi(api: ApiClient) {
  return {
    list: (from?: string, to?: string) =>
      api.read<CalendarEvent[]>(CALENDAR_READS.list(from, to)),
    create: (input: CalendarEventInput) =>
      api.post<CalendarEvent>(BASE, input),
    update: (id: string, input: CalendarEventInput) =>
      api.put<CalendarEvent>(`${BASE}/${id}`, input),
    remove: (id: string) => api.delete(`${BASE}/${id}`),
  };
}
