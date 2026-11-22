ALTER TABLE "ride_reports" ADD COLUMN "written_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
-- Reports written before this column existed were last written when created.
UPDATE "ride_reports" SET "written_at" = "created_at";
