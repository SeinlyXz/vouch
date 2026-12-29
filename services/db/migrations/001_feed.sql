CREATE TABLE hotels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL,
  rooms INTEGER CHECK (rooms > 0),
  prose_text TEXT NOT NULL
) STRICT;

CREATE TABLE events (
  hotel_id TEXT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK (origin IN ('system', 'prose')),
  id TEXT NOT NULL,
  position INTEGER NOT NULL,
  timestamp TEXT,
  morning_date TEXT,
  type TEXT NOT NULL,
  room TEXT,
  guest TEXT,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','unresolved','resolved')),
  source_text TEXT,
  warnings TEXT NOT NULL CHECK (json_valid(warnings)),
  PRIMARY KEY (hotel_id, origin, id),
  CHECK (
    (origin = 'system' AND timestamp IS NOT NULL AND morning_date IS NULL AND source_text IS NULL)
    OR
    (origin = 'prose' AND timestamp IS NULL AND morning_date IS NOT NULL AND source_text IS NOT NULL)
  )
) STRICT;

CREATE UNIQUE INDEX events_feed_order ON events(hotel_id, origin, position);
