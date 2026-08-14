-- Appended to the first generated migration. Keeps `updated_at` honest no matter
-- how a row is written — ORM, seed script, or psql (ADR-0009).
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = clock_timestamp();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON "users"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE TRIGGER routes_set_updated_at BEFORE UPDATE ON "routes"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE TRIGGER tag_categories_set_updated_at BEFORE UPDATE ON "tag_categories"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE TRIGGER tag_values_set_updated_at BEFORE UPDATE ON "tag_values"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
