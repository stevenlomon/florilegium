import Link from 'next/link';
import Image from 'next/image';
import { type TrackBook } from '@/lib/types';
import { primaryFirstLastAuthor } from '@/lib/formatAuthor';

interface CurrentlyReadingSectionProps {
  books: TrackBook[];
}

export default function CurrentlyReadingSection({ books }: CurrentlyReadingSectionProps) {
  return (
    <section className="mb-14">
      <div className="mb-6">
        <h2 className="text-2xl font-heading font-normal text-[#2C302E]">
          Currently Reading
        </h2>
        <p className="text-[#5C613E] mt-1 font-serif">
          What&apos;s open on the desk right now.
        </p>
      </div>

      {books.length === 0 ? (
        <p className="font-serif italic text-[#5C613E]/70">
          Nothing on the desk right now.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {books.map((book) => (
            <Link
              key={book.bookshelf_item_id}
              href={`/book/${book.external_id}`}
              className="group flex items-center gap-4 p-3 rounded-md border border-[#E5E0D8] bg-[#FCF9F2] hover:border-[#5C613E] hover:shadow-md transition-all shadow-sm"
            >
              <div className="relative shrink-0 w-24 sm:w-32 lg:w-40 aspect-2/3 rounded overflow-hidden border border-[#E5E0D8] bg-[#FCF9F2]">
                {(book.custom_cover_url || book.cover_image_url) ? (
                  <>
                    <div className="absolute inset-0 skeleton-shimmer" />
                    <Image
                      src={(book.custom_cover_url || book.cover_image_url)!}
                      alt={`Cover of ${book.title}`}
                      fill
                      sizes="(min-width: 1024px) 160px, (min-width: 640px) 128px, 96px"
                      loading="eager"
                      className="object-cover w-full h-full"
                    />
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#EFEBE1]/50 p-2 text-center">
                    <span className="font-heading text-sm text-[#2C302E] leading-tight line-clamp-5">
                      {book.title}
                    </span>
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <h3 className="font-heading text-lg text-[#2C302E] leading-tight line-clamp-2 group-hover:text-[#424B2E] transition-colors">
                  {book.title}
                </h3>
                <p className="font-sans text-xs text-[#5C613E] line-clamp-1 mt-1">
                  {primaryFirstLastAuthor(book.author)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};
