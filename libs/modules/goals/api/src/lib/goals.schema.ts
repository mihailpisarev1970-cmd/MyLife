import {encryptedBytes, registerEncryptedTables, users} from '@pd/api-core/schema';
import {GoalHorizon} from '@pd/contracts';
import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/** Personal goals, one row per goal; each belongs to one horizon tab. */
export const goals = pgTable(
  'goals',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    horizon: text().$type<GoalHorizon>().notNull(),
    title: text().notNull(),
    description: text(),
    progress: integer().notNull().default(0),
    dueDate: text(),
    sortOrder: integer().notNull().default(0),
    createdAt: timestamp({withTimezone: true}).notNull().defaultNow(),
    updatedAt: timestamp({withTimezone: true}).notNull().defaultNow(),
  },
  table => [index().on(table.userId), index().on(table.horizon)],
);

/** Up to three photos attached to a goal; bytes are encrypted at rest. */
export const goalPhotos = pgTable(
  'goal_photos',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    goalId: uuid()
      .notNull()
      .references(() => goals.id, {onDelete: 'cascade'}),
    mimeType: text().notNull(),
    size: integer().notNull(),
    data: encryptedBytes().notNull(),
    createdAt: timestamp({withTimezone: true}).notNull().defaultNow(),
  },
  table => [index().on(table.goalId), index().on(table.userId)],
);

registerEncryptedTables(goalPhotos);

export type GoalRow = typeof goals.$inferSelect;
export type GoalPhotoRow = typeof goalPhotos.$inferSelect;
