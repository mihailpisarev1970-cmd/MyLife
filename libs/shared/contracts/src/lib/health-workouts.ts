import {z} from 'zod';

/** Workout programs kept as text tiles in Health → My workouts. */
export const WORKOUT_PROGRAM_MAX_CHARS = 50_000;

export const workoutProgramInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  year: z.number().int().min(2025).max(2100),
  month: z.number().int().min(1).max(12),
  day: z.iso.date(),
  progress: z.number().int().min(0).max(100),
  note: z.string().trim().max(4000).nullish().transform(v => v || null),
  content: z.string().max(WORKOUT_PROGRAM_MAX_CHARS).default(''),
});

export type WorkoutProgramInput = z.input<typeof workoutProgramInputSchema>;
export type ValidWorkoutProgramInput = z.output<typeof workoutProgramInputSchema>;

/** JSON strings convert numbers; no multipart is used any more. */
export const workoutProgramMultipartSchema = workoutProgramInputSchema.extend({
  year: z.coerce.number().int().min(2025).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  progress: z.coerce.number().int().min(0).max(100),
});
export type WorkoutProgramMultipartInput = z.input<typeof workoutProgramMultipartSchema>;

export interface WorkoutProgram {
  id: string;
  title: string;
  year: number;
  month: number;
  day: string;
  progress: number;
  note: string | null;
  content: string;
  createdAt: string;
}

