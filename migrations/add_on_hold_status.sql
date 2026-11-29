-- Add the "On Hold" status (id 5) to the Status table
INSERT INTO "Status" (id, name) VALUES (5, 'On Hold');

-- Migrate existing books that were shelved mid-read back to "Intend to Read" (status_id 1)
-- but actually belong in "On Hold": they have an open Reading Journey with progress > 0
UPDATE "Bookshelf_Item" bi
SET status_id = 5
FROM "Book" b
WHERE bi.book_id = b.id
  AND bi.status_id = 1
  AND bi.id IN (
    SELECT DISTINCT rj.bookshelf_item_id
    FROM "Reading_Journey" rj
    WHERE rj.finished_at IS NULL
      AND rj.current_page > 0
  )
RETURNING b.title, b.author, bi.id AS bookshelf_item_id;
