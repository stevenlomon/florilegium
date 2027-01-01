-- Public bookshelf visibility (#384).
-- v1 values: 'private' (default) and 'public'.
-- 'friends' is reserved for a later Friends-only state and is not allowed yet.

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS bookshelf_visibility TEXT NOT NULL DEFAULT 'private';

ALTER TABLE "User"
  DROP CONSTRAINT IF EXISTS user_bookshelf_visibility_check;

ALTER TABLE "User"
  ADD CONSTRAINT user_bookshelf_visibility_check
  CHECK (bookshelf_visibility IN ('private', 'public'));
