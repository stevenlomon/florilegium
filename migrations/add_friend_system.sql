-- Friend system v1 (#385).
-- Mutual friendships only. One unordered pair per two users.
-- bookshelf_visibility gains 'friends' alongside the existing private/public states.

CREATE TABLE IF NOT EXISTS "Friendship" (
  id VARCHAR(255) PRIMARY KEY,
  requester_id VARCHAR(255) NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  addressee_id VARCHAR(255) NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  CHECK (requester_id <> addressee_id) -- Not sure if I've ever seen this? Questioning my basic SQL now haha; it's "not equal". We should be able to send a friend request to ourselves!
);

-- We keep *one friendship row per pair of people*, no matter who sent the friend request
-- This is what stops A→B and B→A from existing as two separate friendships at once.
CREATE UNIQUE INDEX IF NOT EXISTS friendship_unordered_pair_idx
  ON "Friendship" (
    LEAST(requester_id, addressee_id),
    GREATEST(requester_id, addressee_id)
  );

CREATE INDEX IF NOT EXISTS friendship_addressee_status_idx
  ON "Friendship" (addressee_id, status);

CREATE INDEX IF NOT EXISTS friendship_requester_status_idx
  ON "Friendship" (requester_id, status);

-- DROP, then ADD. Apparently Postgres *has* `ALTER CONSTRAINT` but it wouldn't work here
ALTER TABLE "User"
  DROP CONSTRAINT IF EXISTS user_bookshelf_visibility_check;

ALTER TABLE "User"
  ADD CONSTRAINT user_bookshelf_visibility_check
  CHECK (bookshelf_visibility IN ('private', 'friends', 'public'));
