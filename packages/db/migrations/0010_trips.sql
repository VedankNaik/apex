CREATE TABLE "trip_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"route_id" uuid NOT NULL,
	"day" integer NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "trip_entries_trip_id_day_position_unique" UNIQUE("trip_id","day","position"),
	CONSTRAINT "trip_entries_day_positive" CHECK ("trip_entries"."day" >= 1),
	CONSTRAINT "trip_entries_position_non_negative" CHECK ("trip_entries"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trip_entries" ADD CONSTRAINT "trip_entries_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_entries" ADD CONSTRAINT "trip_entries_route_id_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_entries_route_id_idx" ON "trip_entries" USING btree ("route_id");--> statement-breakpoint
CREATE INDEX "trips_user_id_updated_at_idx" ON "trips" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE TRIGGER trips_set_updated_at BEFORE UPDATE ON "trips"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
