-- Prepended to the first generated migration. PostGIS must exist before any
-- table declaring a geometry column is created.
CREATE EXTENSION IF NOT EXISTS postgis;
--> statement-breakpoint
