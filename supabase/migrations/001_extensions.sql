-- 001_extensions.sql
-- Enable PostGIS for geography(Point, 4326) spatial queries and clustering.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
