import { pool } from '@/lib/db';

export async function getProfileFavorites(userId: string) {
  const query = {
    text: `
      SELECT
        pf.id,
        pf.category,
        pf.display_order,
        pf.label,
        pf.subtitle,
        pf.bookshelf_item_id,
        b.external_id,
        b.cover_image_url,
        bi.custom_cover_url
      FROM "Profile_Favorite" pf
      LEFT JOIN "Bookshelf_Item" bi ON pf.bookshelf_item_id = bi.id
      LEFT JOIN "Book" b ON bi.book_id = b.id
      WHERE pf.user_id = $1
      ORDER BY pf.category, pf.display_order
    `,
    values: [userId]
  };

  const res = await pool.query(query);
  return res.rows;
};
