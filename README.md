# Florilegium

**Status:** Out of Beta! Live now at [florilegium.page](https://florilegium.page) without the beta subdomain

**Next feature to be built out:** Friend system and public facing read-only versions of the Profile page and User Bookshelves

## Product Philosophy & Aesthetic Identity

- **What it is:** A personal book-reading and library curation app. _"Digital Renaissance Book Garden."_ Letterboxd-for-books in spirit, built around unhurried reading, deliberate curation, and personal reflection rather than SaaS metrics, streaks, reading goals, or public activity feeds.
    
- **Voice & Atmosphere:** Archival, botanical, and analog (_"the archives,"_ _"resting in bookshelf,"_ _"what's open on the desk right now"_). Deliberate use of _ma_ (negative space) and paper-craft tactility.
    
- **Core Design Principles:**
    
    - _Exact over estimate:_ Sort ratios and progress calculations use true page counts (`custom_page_count ?? page_count_exact`) rather than rounded estimates so the shelf feels trustworthy and alive.
        
    - _Live over stale / Single source of truth:_ The Bookshelf is a breathing reflection of actual reading progress. The sort order and progress indicators share the exact same denominator so the shelf's story never contradicts the book's story.
        
    - _Intention honored:_ Deliberate curatorial decisions (such as consciously marking a book `Dropped` at page 0) carry weight above passive defaults (`Intend to Read`).
        
    - _Privacy & calm ("Feeds are weeds"):_ No exposed page numbers or progress bars on public-facing profile cards; **Reading Tracks** is strictly private forever. Social interaction is mutual-friendship-only with zero algorithmic feeds or follower counts.


## Stack
- **Next.js 16** (App Router, Turbopack) — Server Components fetch; `/api` Route Handlers mutate; client calls `router.refresh()` to re-seed.
- **PostgreSQL** via Supabase (`pg` Pool, no ORM). Plain SQL migrations in `/migrations/` applied manually.
- **Supabase Storage** for custom covers; Open Library for metadata, editions, and cover art (`next/image`).
- **Tailwind CSS v4** — cream / ink / olive archival palette.
- **Auth** — JWT sessions (`jose`); email verify / password reset via Resend.


## Core tables
- `"User"` — id, username, joined_at, bio, favorite_quote, profile image fields, email auth.
- `"Book"` — Open Library–anchored work: title, author (raw; `;`-separated), `external_provider` / `external_id`, covers, page counts, `first_publish_year`, plus Phase-1 editorial overrides (`original_year`, `display_title`, `display_author`).
- `"Bookshelf_Item"` — User ↔ book: status, rating, review, custom page/cover, horizon/peak slots; hangs journeys, tags, recommendation context.
- `"Reading_Track"` — Workbench slots: name, description, active journey, follow-up shelf item.
- `"Reading_Journey"` — Progress history: `current_page`, `started_at` / `finished_at`, iteration, rekindled.
 

## Local Cultivation

To run your own instance of Florilegium locally:

1. **Clone the repository:**
```bash
git clone https://github.com/stevenlomon/florilegium.git
cd florilegium

```


2. **Install dependencies:**
```bash
npm install

```


3. **Set up your environment:**
Create a `.env.local` file in the root directory and provide the necessary keys:
```env
DATABASE_URL="postgres://username:password@your-database-host:port/database-name"
JWT_SECRET="your-cryptographically-secure-secret-string"
NEXT_PUBLIC_APP_URL=
RESEND_API_KEY=
```


4. **Start the development server:**
```bash
npm run dev

```

*The garden will be open at `http://localhost:3000`.*

## Screenshots
<img width="1891" height="827" alt="image" src="https://github.com/user-attachments/assets/415da87e-0066-44cc-b66b-2184371a7cab" />
<img width="1891" height="827" alt="image" src="https://github.com/user-attachments/assets/12b8337c-8203-404c-8da0-eeb6765b367b" />
<img width="1891" height="827" alt="image" src="https://github.com/user-attachments/assets/c88578b7-9605-40a8-8bdd-565927922909" />
<img width="1891" height="827" alt="image" src="https://github.com/user-attachments/assets/d3f43cbd-e683-4eaa-a077-9a180e61d00f" />
<img width="1891" height="827" alt="image" src="https://github.com/user-attachments/assets/6f2eb660-ec01-4135-9861-b6fa09ae164a" />
<img width="1891" height="827" alt="image" src="https://github.com/user-attachments/assets/2a8ba292-28b7-41ff-baf7-d394b44c9c0b" />
<img width="1880" height="918" alt="Screenshot_2026-08-19_01-41-31" src="https://github.com/user-attachments/assets/830c5cec-18ed-4590-a2a0-6f3bb81e765e" />
<img width="1880" height="918" alt="Screenshot_2026-08-19_01-42-01" src="https://github.com/user-attachments/assets/b6460946-9e8b-4fd5-b134-019426177b89" />


I have done my best to have the code reflect the core ethos of the app: _Intentional, grounded, and human._

Built with love and care.  
/Steven 🌿
