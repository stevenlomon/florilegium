import { notFound } from 'next/navigation';
import BookshelfClient from '@/components/bookshelf/BookshelfClient';
import { getCurrentUser } from '@/lib/auth';
import { getPublicBookshelfByUsername } from '@/lib/db/bookshelf';
import { getUserTagsForUser } from '@/lib/db/tags';

export const dynamic = 'force-dynamic';

export default async function PublicBookshelfPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const viewer = await getCurrentUser();
  const shelf = await getPublicBookshelfByUsername(
    decodeURIComponent(username),
    viewer?.id ?? null
  );

  if (!shelf) {
    notFound();
  }

  const allUserTags = await getUserTagsForUser(shelf.id);
  const displayName = shelf.first_name || shelf.username;

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12">
      <header className="mb-12 border-b border-[#E5E0D8] pb-6">
        <h1 className="text-4xl font-heading text-[#2C302E] mb-2">{displayName}&apos;s Bookshelf</h1>
        <p className="text-[#5C613E] font-serif italic text-lg">
          A read-only look at their library and reading history.
        </p>
      </header>

      <BookshelfClient initialBooks={shelf.books} allUserTags={allUserTags} readOnly />
    </div>
  );
}
