-- Phase 2 (#365): Florilegium-owned Canonical Work layer.
-- One authored text is one Canonical_Work. Open Library work ids live underneath as members.
-- Bookshelf_Item.canonical_work_id stays nullable until backfill. Chosen edition remains book_id.
--
-- If leftover tables from the parked #342 experiment are present, reset that grouping layer first.
-- Shelf rows and chosen editions are preserved. A later re-run against the V1 schema is additive.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'Canonical_Work' AND column_name = 'status'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'Canonical_Work' AND column_name = 'anchor_ol_work_id'
  ) THEN
    ALTER TABLE "Bookshelf_Item" DROP CONSTRAINT IF EXISTS "Bookshelf_Item_canonical_work_id_fkey";
    UPDATE "Bookshelf_Item" SET canonical_work_id = NULL WHERE canonical_work_id IS NOT NULL;
    DROP TABLE IF EXISTS "Canonical_Work_Member";
    DROP TABLE IF EXISTS "Canonical_Work";
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Canonical_Work" (
  id VARCHAR(255) PRIMARY KEY,
  display_title TEXT,
  display_author TEXT,
  original_year INTEGER,
  anchor_ol_work_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "Canonical_Work_Member" (
  canonical_work_id VARCHAR(255) NOT NULL
    REFERENCES "Canonical_Work"(id) ON DELETE CASCADE,
  ol_work_id TEXT NOT NULL,
  is_anchor BOOLEAN NOT NULL DEFAULT FALSE,
  edition_count INTEGER,
  PRIMARY KEY (canonical_work_id, ol_work_id),
  UNIQUE (ol_work_id)
);

ALTER TABLE "Canonical_Work"
  ADD COLUMN IF NOT EXISTS display_title TEXT,
  ADD COLUMN IF NOT EXISTS display_author TEXT,
  ADD COLUMN IF NOT EXISTS original_year INTEGER,
  ADD COLUMN IF NOT EXISTS anchor_ol_work_id TEXT;

ALTER TABLE "Canonical_Work_Member"
  ADD COLUMN IF NOT EXISTS edition_count INTEGER;

ALTER TABLE "Bookshelf_Item"
  ADD COLUMN IF NOT EXISTS canonical_work_id VARCHAR(255);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Bookshelf_Item_canonical_work_id_fkey'
  ) THEN
    ALTER TABLE "Bookshelf_Item"
      ADD CONSTRAINT "Bookshelf_Item_canonical_work_id_fkey"
        FOREIGN KEY (canonical_work_id) REFERENCES "Canonical_Work"(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_canonical_work_member_canonical
  ON "Canonical_Work_Member" (canonical_work_id);

CREATE INDEX IF NOT EXISTS idx_bookshelf_item_canonical_work
  ON "Bookshelf_Item" (canonical_work_id);
