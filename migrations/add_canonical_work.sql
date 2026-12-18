-- Phase 2 (#342): Florilegium-local FRBR Canonical Work layer.
-- Synthetic id (never an OL id). Member OL work ids live in Canonical_Work_Member.
-- Editorial fields (display_*, original_year) own labels/year at the work level going forward.
-- Bookshelf_Item.canonical_work_id is nullable until backfill later. We then tighten to NOT NULL.

-- This is the *idea* of a book. The *idea* of The Iliad
CREATE TABLE IF NOT EXISTS "Canonical_Work" (
  id VARCHAR(255) PRIMARY KEY,
  wikidata_qid TEXT, -- Will be integrated in future Issues! Not in this first scope
  status VARCHAR(32) NOT NULL DEFAULT 'provisional'
    CHECK (status IN ('confirmed', 'provisional')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Our three Editiorial Override columns!
  display_title TEXT,
  display_author TEXT,
  original_year INTEGER
);

-- These are Open Library *Works* that belong to the idea. Under the hood they stay works but
-- the user-facing Edition Switcher presents their printings as Editions of this Canonical Work.
CREATE TABLE IF NOT EXISTS "Canonical_Work_Member" (
  canonical_work_id VARCHAR(255) NOT NULL
    REFERENCES "Canonical_Work"(id) ON DELETE CASCADE,
  ol_work_id TEXT NOT NULL,
  is_anchor BOOLEAN NOT NULL DEFAULT FALSE, -- "Is this the Representative OL work?" (usually highest edition_count)
  PRIMARY KEY (canonical_work_id, ol_work_id),
  UNIQUE (ol_work_id)
);

ALTER TABLE "Bookshelf_Item"
  ADD COLUMN IF NOT EXISTS canonical_work_id VARCHAR(255)
    REFERENCES "Canonical_Work"(id) ON DELETE SET NULL;

-- "Given this Canonical Work, list its members fast" Will be used when building the edition pool
CREATE INDEX IF NOT EXISTS idx_canonical_work_member_canonical
  ON "Canonical_Work_Member" (canonical_work_id);

-- "Who has this canonical on their shelf?"
CREATE INDEX IF NOT EXISTS idx_bookshelf_item_canonical_work
  ON "Bookshelf_Item" (canonical_work_id);
