export const metadata = {
  title: "Privacy | Florilegium",
  description: "How I protect your digital renaissance book garden.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12">
      <header className="mb-12 border-b border-[#E5E0D8] pb-6">
        <h1 className="text-4xl font-heading text-[#2C302E] mb-2">Privacy</h1>
        <p className="text-[#5C613E] font-serif text-lg italic">
          A sanctuary means nothing if the walls are made of glass.
        </p>
      </header>

      <article className="max-w-[89ch] space-y-10 text-[#2C302E] font-serif leading-relaxed">

        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4">
            The Short Version
          </h2>
          <p className="mb-4">
            Florilegium is designed to be an antidote to the hyper-optimized, data-harvesting modern internet. I do not track your behavior. I do not sell your data. I do not use advertising pixels.
          </p>
          <p>
            Your reading life stays in your keeping. A profile can be opened by anyone who has the link, and a bookshelf stays closed until you choose to share it with friends or the public.
          </p>
        </section>

        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4">
            What I Collect
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-[#5C613E]">
            <li><strong className="font-semibold text-[#2C302E]">Your Username, Email & Password:</strong> Your email is used for account verification, password recovery, and signing in. Your password is irreversibly hashed and salted before it ever touches the database. I cannot see it.</li>
            <li><strong className="font-semibold text-[#2C302E]">Your Public Profile:</strong> Anyone with your <i>/u/username</i> link can see your username, display name, bio, favorite quote, profile image, and the month you joined, along with Currently Reading, Taste &amp; Lineage, and Horizon. Those public cards do not show page numbers or reading progress.</li>
            <li><strong className="font-semibold text-[#2C302E]">Your Library:</strong> The books you add, the statuses you set, the reviews you write, and the reading journeys you log are stored securely on my servers so you can access them across your devices. A bookshelf stays private until you open it to accepted mutual friends or to anyone with the shelf link. Reading Tracks always stay strictly private, even when your bookshelf is shared with friends or made public.</li>
            <li><strong className="font-semibold text-[#2C302E]">Friendships:</strong> Mutual friend requests and friendships are stored so the Friends page and Friends-only bookshelves can work. A friendship begins on a public profile, reached from a shared link or from an accepted friend&apos;s friend list. Friend lists are visible to the signed-in owner. On a public profile, only accepted mutual friends can open that list.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4">
            Third-Party Services
          </h2>
          <p className="mb-4">
            To provide you with book covers, titles, and page count estimates, I rely on the open-source catalog at <strong><a href='https://openlibrary.org/developers'>Open Library</a></strong>.
          </p>
          <p className="text-[#5C613E]">
            When you search for a book, I send that search query to Open Library. However, I act as a proxy. Open Library sees that Florilegium is asking for a book, but they never see <em>who</em> you are.
          </p>
        </section>

        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4">
            Your Sovereignty
          </h2>
          <p className="mb-4">
            You own your intellectual journey. If you ever wish to delete a review, drop a book, or permanently delete your entire account, that data is wiped from my active databases. I do not maintain &quot;ghost profiles&quot; of users.
          </p>
          <p className="text-[#5C613E] italic">
            Built with intention. Guarded with trust.
          </p>
        </section>

      </article>
    </div>
  )
};