-- E1.2 — PostGIS geo columns + trigger + GiST indexes.
-- Idempotent: safe to re-run.

-- The postgis extension is declared in schema.prisma; this statement is a
-- no-op when prisma/Supabase have already enabled it.
CREATE EXTENSION IF NOT EXISTS postgis;

-- The Prisma schema declares `location` as `Unsupported("geography(Point, 4326)")`,
-- so the column itself already exists. We only need to ensure the GiST indexes
-- and the trigger that keeps the geography column in sync with the float lat/lng
-- columns are present.

-- Trigger function — populates `location` from `currentLat` / `currentLng`.
-- Both must be present; if either is NULL we clear `location` to NULL so
-- ST_DWithin queries naturally exclude the row.
CREATE OR REPLACE FUNCTION bigbros_sync_geo() RETURNS trigger AS $$
BEGIN
  IF NEW."currentLat" IS NOT NULL AND NEW."currentLng" IS NOT NULL THEN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW."currentLng", NEW."currentLat"), 4326)::geography;
  ELSE
    NEW.location := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop-and-recreate is the simplest "idempotent" pattern for triggers in postgres.
DROP TRIGGER IF EXISTS guard_sync_geo ON "Guard";
CREATE TRIGGER guard_sync_geo
  BEFORE INSERT OR UPDATE OF "currentLat", "currentLng" ON "Guard"
  FOR EACH ROW EXECUTE FUNCTION bigbros_sync_geo();

DROP TRIGGER IF EXISTS vehicle_sync_geo ON "Vehicle";
CREATE TRIGGER vehicle_sync_geo
  BEFORE INSERT OR UPDATE OF "currentLat", "currentLng" ON "Vehicle"
  FOR EACH ROW EXECUTE FUNCTION bigbros_sync_geo();

-- GiST indexes for ST_DWithin radius queries used by the dispatch engine (E5).
CREATE INDEX IF NOT EXISTS idx_guard_location   ON "Guard"   USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_vehicle_location ON "Vehicle" USING GIST (location);
