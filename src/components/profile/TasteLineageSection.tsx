import Link from 'next/link';
import Image from 'next/image';
import { type ProfileFavorite, type ProfileFavoriteCategory } from '@/lib/types';

interface TasteLineageSectionProps {
  favorites: ProfileFavorite[];
}

const COLUMNS: { category: ProfileFavoriteCategory; title: string; emptyLabel: string }[] = [
  { category: 'reading_experience', title: 'Reading Experiences That Have Shaped Me', emptyLabel: 'No experiences chosen yet.' },
  { category: 'author', title: 'Authors I Resonate With', emptyLabel: 'No authors chosen yet.' },
  { category: 'content_creator', title: 'Voices I Follow', emptyLabel: 'No voices chosen yet.' },
];

function ReadingExperienceCard({ item }: { item: ProfileFavorite }) {
  const cover = item.custom_cover_url || item.cover_image_url;

  return (
    <Link
      href={item.external_id ? `/book/${item.external_id}` : '#'}
      className="group flex gap-3 items-start"
    >
      <div className="relative shrink-0 w-14 aspect-2/3 rounded overflow-hidden border border-[#E5E0D8] shadow-sm bg-[#FCF9F2]">
        {cover ? (
          <>
            <div className="absolute inset-0 skeleton-shimmer" />
            <Image
              src={cover}
              alt={`Cover of ${item.label}`}
              fill
              sizes="56px"
              className="object-cover"
            />
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#EFEBE1]/50 p-1">
            <span className="font-heading text-[10px] text-[#2C302E] text-center leading-tight line-clamp-4">
              {item.label}
            </span>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="font-heading text-base text-[#2C302E] leading-tight group-hover:text-[#424B2E] transition-colors">
          {item.label}
        </p>
        {item.subtitle && (
          <p className="font-serif text-sm text-[#5C613E]/80 mt-0.5 italic">
            {item.subtitle}
          </p>
        )}
      </div>
    </Link>
  );
}

export default function TasteLineageSection({ favorites }: TasteLineageSectionProps) {
  return (
    <section className="mb-14">
      <div className="mb-6">
        <h2 className="text-2xl font-heading font-normal text-[#2C302E]">
          Taste &amp; Lineage
        </h2>
        <p className="text-[#5C613E] mt-1 font-serif">
          The experiences, kindred authors, and voices that shape how I read.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {COLUMNS.map(({ category, title, emptyLabel }) => {
          const items = favorites
            .filter((f) => f.category === category)
            .sort((a, b) => a.display_order - b.display_order);

          return (
            <div key={category}>
              <h3 className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] mb-4 leading-relaxed">
                {title}
              </h3>

              {items.length === 0 ? (
                <p className="font-serif italic text-[#5C613E]/60 text-sm">
                  {emptyLabel}
                </p>
              ) : category === 'reading_experience' ? (
                <ul className="space-y-4">
                  {items.map((item) => (
                    <li key={item.id}>
                      <ReadingExperienceCard item={item} />
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li key={item.id} className="border-l-2 border-[#E5E0D8] pl-3">
                      <p className="font-heading text-lg text-[#2C302E] leading-tight">
                        {item.label}
                      </p>
                      {item.subtitle && (
                        <p className="font-serif text-sm text-[#5C613E]/80 mt-0.5">
                          {item.subtitle}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
