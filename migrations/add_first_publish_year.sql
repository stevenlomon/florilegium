-- Add first_publish_year to the Book table for sorting by release date
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS first_publish_year INTEGER;
