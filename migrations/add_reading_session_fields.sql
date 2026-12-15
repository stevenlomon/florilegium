-- Reading Sessions (#331): User default preset + log-post minute fields

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS default_session_minutes integer NOT NULL DEFAULT 10
    CHECK (default_session_minutes IN (5, 10, 20, 25));

ALTER TABLE "Reading_Log_Post"
  ADD COLUMN IF NOT EXISTS intended_minutes integer;
  ADD COLUMN IF NOT EXISTS minutes_logged integer,
  -- Intentionally no `ADD COLUMN IF NOT EXISTS intended_pages integer;` and
  -- `ADD COLUMN IF NOT EXISTS pages_read integer`!