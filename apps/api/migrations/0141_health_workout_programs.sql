CREATE TABLE IF NOT EXISTS "health_workout_programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"note" text,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"data" bytea NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "health_workout_programs" ADD CONSTRAINT "health_workout_programs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "health_workout_programs_user_id_index" ON "health_workout_programs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "health_workout_programs_user_id_year_month_index" ON "health_workout_programs" USING btree ("user_id","year","month");
