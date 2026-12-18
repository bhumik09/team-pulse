-- Relational database schema for Team Pulse (Team Availability Tracker).
-- Mirrors the JSON store structure and API validation rules.

CREATE TABLE members (
  id TEXT PRIMARY KEY, -- e.g. 'sneha-kulkarni'
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  team TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'busy', 'away')),
  note TEXT NOT NULL DEFAULT ''
    CHECK (length(note) <= 80),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX members_status_team ON members (status, team);
