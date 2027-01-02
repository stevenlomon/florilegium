# Florilegium

Live at [florilegium.page](https://florilegium.page)

**Latest feature:** Friend System v1 is now live! Mutual friendships start from a shared profile URL; bookshelves stay private by default, with Friends-only and Public as owner choices.

## Product Philosophy & Aesthetic Identity

- **What it is:** A personal book-reading and library curation app. _"Digital Renaissance Book Garden."_ Letterboxd-for-books in spirit, built around unhurried reading, deliberate curation, and personal reflection rather than SaaS metrics, streaks, reading goals, or public activity feeds.
    
- **Voice & Atmosphere:** Archival, botanical, and analog (_"the archives,"_ _"resting in bookshelf,"_ _"what's open on the desk right now"_). Deliberate use of _ma_ (negative space) and paper-craft tactility.
    
- **Core Design Principles:**
  - _Exact over estimate:_ Sort ratios and progress calculations use true page counts (`custom_page_count ?? page_count_exact`) rather than rounded estimates so the shelf feels trustworthy and alive.
  - _Live over stale / Single source of truth:_ The Bookshelf is a breathing reflection of actual reading progress. The sort order and progress indicators share the exact same denominator so the shelf's story never contradicts the book's story.
  - _Intention honored:_ Deliberate curatorial decisions (such as consciously marking a book `Dropped` at page 0) carry weight above passive defaults (`Intend to Read`).
  - _Privacy & calm ("Feeds are weeds"):_ No exposed page numbers or progress bars on public-facing profile cards. Reading Tracks always stay strictly private, even when a Bookshelf is shared with friends or made public. A Bookshelf stays private until the owner opens it to friends or the public; allowed visitors then see a read-only shelf, including ratings, reviews, tags, and reading journeys. Friendships are mutual and begin on a public profile, whether you arrive from a shared URL or from an accepted friend's friend list. Only accepted friends can open those lists from each other's public profiles. There are zero follower counts, algorithmic feeds, or real-time notifications.


## Stack
- **Next.js 16** (App Router, Turbopack) — Server Components fetch; `/api` Route Handlers mutate; client calls `router.refresh()` to re-seed.
- **PostgreSQL** via Supabase (`pg` Pool, no ORM). Plain SQL migrations in `/migrations/` applied manually.
- **Supabase Storage** for custom covers; Open Library for metadata, editions, and cover art (`next/image`).
- **Tailwind CSS v4** — cream / ink / olive archival palette.
- **Auth** — JWT sessions (`jose`); email verify / password reset via Resend.


## Core tables
- `"User"` — id, username, joined_at, bio, favorite_quote, profile image fields, email auth, `bookshelf_visibility`.
- `"Book"` — Open Library–anchored work: title, author (raw; `;`-separated), `external_provider` / `external_id`, covers, page counts, `first_publish_year`, plus Phase-1 editorial overrides (`original_year`, `display_title`, `display_author`).
- `"Bookshelf_Item"` — User ↔ book: status, rating, review, custom page/cover, horizon/peak slots; hangs journeys, tags, recommendation context.
- `"Reading_Track"` — Workbench slots: name, description, active journey, follow-up shelf item.
- `"Reading_Journey"` — Progress history: `current_page`, `started_at` / `finished_at`, iteration, rekindled.
- `"Friendship"` — Pairs are stored as one unordered pair per two users: pending, accepted, or rejected, with a 24h quiet cooldown after a decline.
 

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
NEXT_PUBLIC_APP_URL="http://localhost:3008"
RESEND_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```


4. **Start the development server:**
```bash
npm run dev
```

*The garden will be open at `http://localhost:3008`.*

## Screenshots
<img width="1906" height="941" alt="image" src="https://github.com/user-attachments/assets/9d647759-2ad8-4ddc-a22c-fbedb897391b" />
<img width="1906" height="941" alt="image" src="https://github.com/user-attachments/assets/798fe54e-3094-4ee8-84e0-6ee6e7f3cb8b" />
<img width="1906" height="941" alt="image" src="https://github.com/user-attachments/assets/7d60ff5b-a825-4d62-a170-b96a70f60576" />
<img width="1906" height="941" alt="image" src="https://github.com/user-attachments/assets/0d9777c6-559e-4310-aec9-7260a66ab8ab" />
<img width="1906" height="941" alt="image" src="https://github.com/user-attachments/assets/2f2a6a84-9273-429b-aac9-e924734617e6" />

<img width="1884" height="922" alt="image" src="https://github.com/user-attachments/assets/ed910c01-ffc6-4733-8301-c4c894a07cd9" />
<img width="1880" height="918" alt="Screenshot_2026-08-19_01-41-31" src="https://github.com/user-attachments/assets/830c5cec-18ed-4590-a2a0-6f3bb81e765e" />
<img width="1880" height="918" alt="Screenshot_2026-08-19_01-42-01" src="https://github.com/user-attachments/assets/b6460946-9e8b-4fd5-b134-019426177b89" />

---

I have done my best to have the code reflect the core ethos of the app: _Intentional, grounded, and human._

Built with love and care.  
/Steven 🌿
