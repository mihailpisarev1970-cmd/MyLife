import {z} from 'zod';

/** Events of the personal Calendar module. */
export const calendarEventInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  day: z.iso.date(),
  start: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm'),
  end: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm'),
  link: z.url().nullish().transform(value => value || null),
  comment: z.string().trim().max(8000).nullish().transform(value => value || null),
});

export type CalendarEventInput = z.input<typeof calendarEventInputSchema>;
export type ValidCalendarEventInput = z.output<typeof calendarEventInputSchema>;

export interface CalendarEvent {
  id: string;
  title: string;
  day: string;
  start: string;
  end: string;
  link: string | null;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}
