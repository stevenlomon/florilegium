// Curated Tier 2 seeds for Phase 2 (#342).
// We're building a curated little data library! I LOVE THIS 📚️
// These bypass the confidence gate: we pin member OL *work* ids by hand.
// Members stay OL works under the hood; the Edition Switcher later presents their printings together.
// Retellings, graphic novels, study guides, and omnibus records are left out on purpose.

export type CanonicalSeed = {
  slug: string;
  display_title: string;
  display_author: string;
  original_year: number; // Negative = BCE
  anchor_ol_work_id: string;
  member_ol_work_ids: string[];
};

export function findClassicSeedByOlWorkId(olWorkId: string): CanonicalSeed | undefined {
  return CLASSIC_SEEDS.find((seed) => seed.member_ol_work_ids.includes(olWorkId));
}

export const CLASSIC_SEEDS: CanonicalSeed[] = [
  {
    slug: 'iliad',
    display_title: 'The Iliad',
    display_author: 'Homer',
    original_year: -750,
    anchor_ol_work_id: 'OL61981W', // Ἰλιάς — highest edition_count cluster
    member_ol_work_ids: [
      'OL61981W',
      'OL36997893W', // Emily Wilson 2023 stub
      'OL28034293W', // Lattimore cluster
      'OL43062233W', // Lattimore stub
      'OL25650880W', // Fagles / Butler cluster
      'OL34701068W', // Fagles stub
      'OL34350313W',
      'OL27292338W',
      'OL29269338W',
    ],
  },
  {
    slug: 'odyssey',
    display_title: 'The Odyssey',
    display_author: 'Homer',
    original_year: -800,
    anchor_ol_work_id: 'OL61982W', // Ὀδύσσεια
    member_ol_work_ids: [
      'OL61982W',
      'OL17812254W', // Wilson Odyssey cluster
      'OL2423198W', // Armitage translation
      'OL26446888W',
      'OL26784440W',
    ],
  },
  {
    slug: 'meditations',
    display_title: 'Meditations',
    display_author: 'Marcus Aurelius',
    original_year: 180,
    anchor_ol_work_id: 'OL1317211W', // 647 editions — not the 2003 72-edition relevance #1
    member_ol_work_ids: [
      'OL1317211W',
      'OL28521353W',
      'OL24348156W', // Waterfield
      'OL24429090W', // Collier
      'OL25605325W', // Casaubon
    ],
  },
  {
    slug: 'beowulf',
    display_title: 'Beowulf',
    display_author: 'Anonymous',
    original_year: 1000,
    anchor_ol_work_id: 'OL254325W',
    member_ol_work_ids: [
      'OL254325W',
      'OL1810107W', // Heaney translation
      'OL20819405W', // Headley translation
    ],
  },
  {
    slug: 'tao-te-ching',
    display_title: 'Tao Te Ching',
    display_author: 'Laozi',
    original_year: -400,
    anchor_ol_work_id: 'OL45499W',
    member_ol_work_ids: [
      'OL45499W',
      'OL4301674W', // Mitchell
      'OL27418724W',
      'OL14988395W', // Le Guin rendition
    ],
  },
  {
    slug: 'crime-and-punishment',
    display_title: 'Crime and Punishment',
    display_author: 'Dostoevsky, Fyodor',
    original_year: 1866,
    anchor_ol_work_id: 'OL166894W',
    member_ol_work_ids: [
      'OL166894W',
      'OL45018229W',
      'OL32525579W', // Katz translation
    ],
  },
  {
    slug: 'brothers-karamazov',
    display_title: 'The Brothers Karamazov',
    display_author: 'Dostoevsky, Fyodor',
    original_year: 1880,
    anchor_ol_work_id: 'OL10432709W',
    member_ol_work_ids: [
      'OL10432709W',
      'OL40753043W',
      'OL24600223W', // Garnett
      'OL28570167W',
      'OL166975W',
    ],
  },
  {
    slug: 'pride-and-prejudice',
    display_title: 'Pride and Prejudice',
    display_author: 'Austen, Jane',
    original_year: 1813,
    anchor_ol_work_id: 'OL66554W',
    member_ol_work_ids: [
      'OL66554W',
      'OL15165350W',
    ],
  },
  {
    slug: 'don-quixote',
    display_title: 'Don Quixote',
    display_author: 'Cervantes, Miguel de',
    original_year: 1605,
    anchor_ol_work_id: 'OL503666W',
    member_ol_work_ids: [
      'OL503666W',
      'OL43058679W', // Putnam
    ],
  },
  {
    slug: 'divine-comedy',
    display_title: 'The Divine Comedy',
    display_author: 'Alighieri, Dante',
    original_year: 1320,
    anchor_ol_work_id: 'OL93082W',
    // Inferno / Purgatorio / Paradiso stay their own works — they are parts, not translation stubs
    member_ol_work_ids: [
      'OL93082W',
      'OL40125240W',
      'OL41432179W',
    ],
  },
  {
    slug: 'war-and-peace',
    display_title: 'War and Peace',
    display_author: 'Tolstoy, Leo',
    original_year: 1869,
    anchor_ol_work_id: 'OL267171W',
    member_ol_work_ids: [
      'OL267171W',
      'OL36765642W',
      'OL45017724W',
    ],
  },
  // Seminal-work shelf pass — works already on the library that were not in the first eleven.
  {
    slug: 'nineteen-eighty-four',
    display_title: '1984',
    display_author: 'Orwell, George',
    original_year: 1949,
    anchor_ol_work_id: 'OL1168083W',
    member_ol_work_ids: [
      'OL1168083W',
      'OL46229784W', // Vuonna 1984
      'OL34324649W', // Rok 1984
    ],
  },
  {
    slug: 'ben-hur',
    display_title: 'Ben-Hur',
    display_author: 'Wallace, Lew',
    original_year: 1880,
    anchor_ol_work_id: 'OL240210W',
    member_ol_work_ids: [
      'OL240210W',
      'OL11841475W',
      'OL35529340W',
      'OL25649164W',
      'OL28610866W',
    ],
  },
  {
    slug: 'brave-new-world',
    display_title: 'Brave New World',
    display_author: 'Huxley, Aldous',
    original_year: 1932,
    anchor_ol_work_id: 'OL64365W',
    // Brave New World Revisited stays its own work
    member_ol_work_ids: [
      'OL64365W',
      'OL46213347W', // Uljas uusi maailma
    ],
  },
  {
    slug: 'chronicles-of-robin-hood',
    display_title: 'The Chronicles of Robin Hood',
    display_author: 'Sutcliff, Rosemary',
    original_year: 1950,
    anchor_ol_work_id: 'OL1417717W',
    member_ol_work_ids: [
      'OL1417717W',
      'OL31687264W',
      'OL27071381W',
      'OL12341741W',
    ],
  },
  {
    slug: 'dracula',
    display_title: 'Dracula',
    display_author: 'Stoker, Bram',
    original_year: 1897,
    anchor_ol_work_id: 'OL85892W',
    // Dracula's Guest and Powers of Darkness stay their own works
    member_ol_work_ids: [
      'OL85892W',
      'OL35956226W',
    ],
  },
  {
    slug: 'frankenstein',
    display_title: 'Frankenstein',
    display_author: 'Shelley, Mary',
    original_year: 1818,
    anchor_ol_work_id: 'OL450063W',
    member_ol_work_ids: [
      'OL450063W',
      'OL25595002W', // 1818 text
      'OL26860869W',
      'OL36141872W',
    ],
  },
  {
    slug: 'notre-dame-de-paris',
    display_title: 'Notre-Dame de Paris',
    display_author: 'Hugo, Victor',
    original_year: 1831,
    anchor_ol_work_id: 'OL15202030W',
    member_ol_work_ids: [
      'OL15202030W',
      'OL40507902W', // Hapgood, Hunchback of Notre Dame
      'OL40510660W',
      'OL15202026W',
      'OL21980819W',
    ],
  },
  {
    slug: 'paradise-lost',
    display_title: 'Paradise Lost',
    display_author: 'Milton, John',
    original_year: 1667,
    anchor_ol_work_id: 'OL810991W',
    member_ol_work_ids: [
      'OL810991W',
      'OL29609413W',
      'OL26291041W',
      'OL35787841W',
      'OL37609708W',
    ],
  },
  {
    slug: 'the-bell-jar',
    display_title: 'The Bell Jar',
    display_author: 'Plath, Sylvia',
    original_year: 1963,
    anchor_ol_work_id: 'OL1865528W',
    member_ol_work_ids: [
      'OL1865528W',
      'OL46708967W',
      'OL46342829W', // Lasikellon alla
      'OL46342828W', // Glaskupan
    ],
  },
  {
    slug: 'call-of-cthulhu',
    display_title: 'The Call of Cthulhu',
    display_author: 'Lovecraft, H. P.',
    original_year: 1928,
    anchor_ol_work_id: 'OL30037596W', // 42-edition cluster; shelf copy is the OL20804234W stub
    member_ol_work_ids: [
      'OL30037596W',
      'OL36101666W',
      'OL40904544W',
      'OL29964428W',
      'OL35834992W',
      'OL41158650W',
      'OL20804234W',
    ],
  },
  {
    slug: 'murders-in-the-rue-morgue',
    display_title: 'The Murders in the Rue Morgue',
    display_author: 'Poe, Edgar Allan',
    original_year: 1841,
    anchor_ol_work_id: 'OL41072W',
    member_ol_work_ids: [
      'OL41072W',
    ],
  },
  {
    slug: 'phantom-of-the-opera',
    display_title: 'The Phantom of the Opera',
    display_author: 'Leroux, Gaston',
    original_year: 1910,
    anchor_ol_work_id: 'OL1833989W', // Le fantôme de l'opéra
    member_ol_work_ids: [
      'OL1833989W',
      'OL41333312W',
      'OL40281528W',
      'OL29954624W',
      'OL40706031W',
      'OL25316562W',
    ],
  },
  {
    slug: 'picture-of-dorian-gray',
    display_title: 'The Picture of Dorian Gray',
    display_author: 'Wilde, Oscar',
    original_year: 1890,
    anchor_ol_work_id: 'OL8193416W',
    member_ol_work_ids: [
      'OL8193416W',
      'OL44194163W',
      'OL36174422W', // O Retrato de Dorian Gray
    ],
  },
  {
    slug: 'jekyll-and-hyde',
    display_title: 'The Strange Case of Dr Jekyll and Mr Hyde',
    display_author: 'Stevenson, Robert Louis',
    original_year: 1886,
    anchor_ol_work_id: 'OL24156W',
    member_ol_work_ids: [
      'OL24156W',
      'OL24120W',
      'OL41143357W',
      'OL40396393W',
    ],
  },
  {
    slug: 'the-time-machine',
    display_title: 'The Time Machine',
    display_author: 'Wells, H. G.',
    original_year: 1895,
    anchor_ol_work_id: 'OL52267W',
    member_ol_work_ids: [
      'OL52267W',
      'OL40717320W',
      'OL26042043W', // 时间机器
    ],
  },
  {
    slug: 'war-of-the-worlds',
    display_title: 'The War of the Worlds',
    display_author: 'Wells, H. G.',
    original_year: 1898,
    anchor_ol_work_id: 'OL52114W',
    member_ol_work_ids: [
      'OL52114W',
      'OL30508289W',
      'OL40986641W',
      'OL40390700W',
    ],
  },
  {
    slug: 'treasure-island',
    display_title: 'Treasure Island',
    display_author: 'Stevenson, Robert Louis',
    original_year: 1883,
    anchor_ol_work_id: 'OL24034W',
    member_ol_work_ids: [
      'OL24034W',
      'OL29469980W',
      'OL45154145W',
      'OL41170250W',
      'OL20579660W', // A Ilha do Tesouro
      'OL46233962W', // Aarresaari
    ],
  },
];
