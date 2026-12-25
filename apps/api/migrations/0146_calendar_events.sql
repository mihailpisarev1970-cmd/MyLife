CREATE TABLE IF NOT EXISTS "calendar_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "title" text NOT NULL,
  "day" text NOT NULL,
  "start" text NOT NULL,
  "end" text NOT NULL,
  "link" text,
  "comment" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "calendar_events_user_id_idx" ON "calendar_events" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "calendar_events_user_id_day_idx" ON "calendar_events" USING btree ("user_id","day");
