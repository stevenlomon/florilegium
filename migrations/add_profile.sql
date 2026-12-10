-- Scalar profile fields on the existing User table
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS profile_image_url TEXT,
  ADD COLUMN IF NOT EXISTS profile_image_path TEXT,
  ADD COLUMN IF NOT EXISTS favorite_quote TEXT; -- Attribution not demanded. Those curious enough will look up where it's from 🌿

-- The three Taste & Lineage lists (Reading Experiences, Authors, Voices)
CREATE TABLE IF NOT EXISTS "Profile_Favorite" (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  category VARCHAR(30) NOT NULL CHECK (category IN ('reading_experience', 'author', 'content_creator')),
  display_order SMALLINT NOT NULL CHECK (display_order BETWEEN 1 AND 4),
  label TEXT NOT NULL,
  subtitle TEXT,
  bookshelf_item_id VARCHAR(255) REFERENCES "Bookshelf_Item"(id) ON DELETE SET NULL,
  UNIQUE (user_id, category, display_order)
);

CREATE INDEX IF NOT EXISTS idx_profile_favorite_user ON "Profile_Favorite"(user_id);
