ALTER TABLE "health_workout_programs" ADD COLUMN IF NOT EXISTS "content" text NOT NULL DEFAULT '';
ALTER TABLE "health_workout_programs" DROP COLUMN IF EXISTS "file_name";
ALTER TABLE "health_workout_programs" DROP COLUMN IF EXISTS "mime_type";
ALTER TABLE "health_workout_programs" DROP COLUMN IF EXISTS "size";
ALTER TABLE "health_workout_programs" DROP COLUMN IF EXISTS "data";
