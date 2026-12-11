ALTER TABLE "Book"
  -- These are complementary columns to first_publish_year, title, and author. They win only when set
  -- shown title = display_title ?? title ('The Brothers Karamazov' instead of 'Братья Карамазовы')
  -- shown author = display_author ?? author ('Dostoevsky, Fyodor' instead of 'Фёдор Достоевский')
  -- sort/shown year = original_year ?? first_publish_year
  -- The manually assigned editorial values are only  shown when the raw OL value is wrong. Like 
  -- Open Library having 1505 as the recorded value for The Iliad instead of -750 (shown as 750 BCE 
  -- on the Frontend UI)
  ADD COLUMN IF NOT EXISTS original_year  INTEGER,
  ADD COLUMN IF NOT EXISTS display_title  TEXT,
  ADD COLUMN IF NOT EXISTS display_author TEXT;