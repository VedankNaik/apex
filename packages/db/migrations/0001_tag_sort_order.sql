ALTER TABLE "tag_categories" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tag_values" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;