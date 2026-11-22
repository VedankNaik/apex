CREATE TABLE "ride_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ride_id" uuid NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ride_reports_ride_id_unique" UNIQUE("ride_id"),
	CONSTRAINT "ride_reports_text_length" CHECK (char_length("ride_reports"."text") BETWEEN 1 AND 500)
);
--> statement-breakpoint
ALTER TABLE "ride_reports" ADD CONSTRAINT "ride_reports_ride_id_rides_id_fk" FOREIGN KEY ("ride_id") REFERENCES "public"."rides"("id") ON DELETE cascade ON UPDATE no action;