import { type ProfileFavorite, type ProfileFavoriteCategory } from '@/lib/types';
import TasteColumn from './TasteColumn';

interface TasteLineageSectionProps {
  favorites: ProfileFavorite[];
  readOnly?: boolean;
}

const COLUMNS: {
  category: ProfileFavoriteCategory;
  title: string;
  emptyLabel: string;
  labelPlaceholder: string;
  subtitlePlaceholder: string;
}[] = [
  {
    category: 'reading_experience',
    title: 'Reading Experiences That Have Shaped Me',
    emptyLabel: 'No experiences chosen yet.',
    labelPlaceholder: 'A book or reading experience',
    subtitlePlaceholder: 'A note (optional)',
  },
  {
    category: 'author',
    title: 'Authors I Resonate With',
    emptyLabel: 'No authors chosen yet.',
    labelPlaceholder: 'Author name',
    subtitlePlaceholder: 'A note (optional)',
  },
  {
    category: 'content_creator',
    title: 'Voices I Follow',
    emptyLabel: 'No voices chosen yet.',
    labelPlaceholder: 'Name',
    subtitlePlaceholder: 'Where to find them (optional)',
  },
];

export default function TasteLineageSection({ favorites, readOnly = false }: TasteLineageSectionProps) {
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
        {COLUMNS.map(({ category, title, emptyLabel, labelPlaceholder, subtitlePlaceholder }) => {
          const items = favorites
            .filter((f) => f.category === category)
            .sort((a, b) => a.display_order - b.display_order);

          return (
            <TasteColumn
              key={category}
              category={category}
              title={title}
              emptyLabel={emptyLabel}
              labelPlaceholder={labelPlaceholder}
              subtitlePlaceholder={subtitlePlaceholder}
              initialItems={items}
              readOnly={readOnly}
            />
          );
        })}
      </div>
    </section>
  );
};
