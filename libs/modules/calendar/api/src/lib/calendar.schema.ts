import {users} from '@pd/api-core/schema';
import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const calendarEvents = pgTable(
  'calendar_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    title: text().notNull(),
    day: text().notNull(),
    start: text().notNull(),
    end: text().notNull(),
    link: text(),
    comment: text(),
    createdAt: timestamp({withTimezone: true}).notNull().defaultNow(),
    updatedAt: timestamp({withTimezone: true}).notNull().defaultNow(),
  },
  table => [index().on(table.userId), index().on(table.userId, table.day)],
);

export type CalendarEventRow = typeof calendarEvents.$inferSelect;
