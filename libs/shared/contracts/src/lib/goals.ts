import {z} from 'zod';

/**
 * Personal goals for a month, a year, three years or five years.
 * Each goal belongs to exactly one horizon and keeps its own progress.
 */
export const GOAL_HORIZONS = ['month', 'year', 'threeYears', 'fiveYears'] as const;
export type GoalHorizon = (typeof GOAL_HORIZONS)[number];

export const goalInputSchema = z.object({
  horizon: z.enum(GOAL_HORIZONS),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(4000).nullable().transform(v => v || null),
  progress: z.number().int().min(0).max(100),
  dueDate: z.iso.date().nullable(),
});

export type GoalInput = z.input<typeof goalInputSchema>;
export type ValidGoalInput = z.output<typeof goalInputSchema>;

export const GOAL_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const GOAL_PHOTO_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const GOAL_PHOTOS_MAX = 3;

export interface GoalPhoto {
  id: string;
  mimeType: string;
  size: number;
}

export interface Goal {
  id: string;
  horizon: GoalHorizon;
  title: string;
  description: string | null;
  progress: number;
  dueDate: string | null;
  photos: GoalPhoto[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
