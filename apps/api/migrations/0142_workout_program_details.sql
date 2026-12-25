ALTER TABLE "health_workout_programs" ADD COLUMN IF NOT EXISTS "day" text NOT NULL DEFAULT '2025-01-01';
ALTER TABLE "health_workout_programs" ADD COLUMN IF NOT EXISTS "progress" integer NOT NULL DEFAULT 0;
