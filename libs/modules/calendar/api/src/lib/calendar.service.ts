import {Inject, Injectable, NotFoundException} from '@nestjs/common';
import {DB, Database} from '@pd/api-core';
import {CalendarEvent, ValidCalendarEventInput} from '@pd/contracts';
import {and, asc, eq, gte, lte} from 'drizzle-orm';
import {CalendarEventRow, calendarEvents} from './calendar.schema';

@Injectable()
export class CalendarService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(userId: string, from?: string, to?: string): Promise<CalendarEvent[]> {
    const filters = [eq(calendarEvents.userId, userId)];
    if (from) {
      filters.push(gte(calendarEvents.day, from));
    }
    if (to) {
      filters.push(lte(calendarEvents.day, to));
    }
    const rows = await this.db
      .select()
      .from(calendarEvents)
      .where(and(...filters))
      .orderBy(asc(calendarEvents.day), asc(calendarEvents.start));
    return rows.map(toEvent);
  }

  async create(userId: string, input: ValidCalendarEventInput): Promise<CalendarEvent> {
    const [row] = await this.db
      .insert(calendarEvents)
      .values({userId, ...input})
      .returning();
    return toEvent(row);
  }

  async update(
    userId: string,
    id: string,
    input: ValidCalendarEventInput,
  ): Promise<CalendarEvent> {
    const [row] = await this.db
      .update(calendarEvents)
      .set({...input, updatedAt: new Date()})
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
      .returning();
    if (!row) {
      throw new NotFoundException('Calendar event not found');
    }
    return toEvent(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const deleted = await this.db
      .delete(calendarEvents)
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
      .returning({id: calendarEvents.id});
    if (!deleted.length) {
      throw new NotFoundException('Calendar event not found');
    }
  }
}

function toEvent(row: CalendarEventRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    day: row.day,
    start: row.start,
    end: row.end,
    link: row.link,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
