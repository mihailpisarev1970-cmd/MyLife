import {users} from '@pd/api-core/schema';
import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/** A workout program file for one month of one year, stored encrypted. */
export const healthWorkoutPrograms = pgTable(
  'health_workout_programs',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    title: text().notNull(),
    year: integer().notNull(),
    month: integer().notNull(),
    day: text().notNull(),
    progress: integer().notNull().default(0),
    note: text(),
    content: text().notNull().default(''),
    createdAt: timestamp({withTimezone: true}).notNull().defaultNow(),
  },
  table => [
    index().on(table.userId),
    index().on(table.userId, table.year, table.month),
  ],
);

export type HealthWorkoutProgramRow = typeof healthWorkoutPrograms.$inferSelect;
