import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import LogoutButton from '@/components/settings/LogoutButton';
import AccountDetailsSection from '@/components/settings/AccountSettingsSection';
import DismantleAccountButton from '@/components/settings/DismantleAccountButton';
import ChangePasswordSection from '@/components/settings/ChangePasswordSection';
import DefaultSessionMinutesSection from '@/components/settings/DefaultSessionMinutesSection';
import ImportGoodreadsSection from '@/components/settings/ImportGoodreadsSection';
import BookshelfVisibilitySection from '@/components/settings/BookshelfVisibilitySection';
import { READING_SESSION_DEFAULT_MINUTES } from '@/lib/constants';
import { normalizeBookshelfVisibility } from '@/lib/publicProfile';

export const dynamic = 'force-dynamic'; // Signals to Next.js that this page is server-rendered per request!

export default async function SettingsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-8 py-12">
      {/* HEADER */}
      <header className="mb-12 border-b border-[#E5E0D8] pb-6">
        <h1 className="text-4xl font-heading text-[#2C302E] mb-2">Settings</h1>
        <p className="text-[#5C613E] font-serif italic text-lg">
          Manage your sanctuary and reading preferences.
        </p>
      </header>

      <div className="max-w-3xl space-y-12">
        {/* SECTION 1: ACCOUNT DETAILS */}
        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
            Account Details
          </h2>
          {/* We now pass the user data into the Client Component */}
          <AccountDetailsSection
            initialUsername={user.username}
            initialFirstName={user.first_name || ''}
          />
        </section>

        {/* SECTION 2: PRIVACY */}
        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
            Privacy
          </h2>
          <BookshelfVisibilitySection
            initialVisibility={normalizeBookshelfVisibility(user.bookshelf_visibility)}
          />
        </section>

        {/* SECTION 3: READING PREFERENCES */}
        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
            Reading Preferences
          </h2>
          <div className="bg-white/50 border border-[#E5E0D8] rounded-md shadow-sm overflow-hidden">
            <DefaultSessionMinutesSection
              initialMinutes={user.default_session_minutes ?? READING_SESSION_DEFAULT_MINUTES}
            />
            <div className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 opacity-70">
              <div className="max-w-md">
                <p className="font-sans text-sm font-semibold text-[#2C302E]">Default Shelving Action</p>
                <p className="font-serif text-sm text-[#5C613E] italic mt-1 leading-relaxed">
                  Bypass the Crossroads modal when stepping away from a book and default to a specific action (e.g., always return to &quot;Intend to Read&quot;).
                </p>
              </div>
              <div className="bg-[#EFEBE1]/50 px-4 py-2 rounded border border-[#E5E0D8] text-[10px] font-sans font-bold text-[#5C613E] uppercase tracking-widest shrink-0">
                Coming Soon
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: DATA & SOVEREIGNTY */}
        <section>
          <h2 className="font-sans text-xs font-bold tracking-widest uppercase text-[#5C613E] mb-4 pl-1">
            Data & Sovereignty
          </h2>
          <div className="bg-white/50 border border-[#E5E0D8] rounded-md shadow-sm flex flex-col">

            <ImportGoodreadsSection />

            <div className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#E5E0D8]">
              <div className="max-w-md">
                <p className="font-sans text-sm font-semibold text-[#2C302E]">Export Library</p>
                <p className="font-serif text-sm text-[#5C613E] italic mt-1 leading-relaxed">
                  Download your bookshelf catalog — titles, reviews, tags, ratings, and reading history — as a portable CSV file.
                </p>
              </div>
              <a href="/api/account/export" className="text-[#5C613E] font-sans text-[10px] font-bold uppercase tracking-widest hover:text-[#2C302E] transition-colors shrink-0">
                Export
              </a>
            </div>

            <ChangePasswordSection />

            <div className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="max-w-md">
                <p className="font-sans text-sm font-semibold text-[#8C3A3A]">Dismantle Account</p>
                <p className="font-serif text-sm text-[#5C613E] italic mt-1 leading-relaxed">
                  Permanently delete your garden and all associated data from our active databases. This action cannot be undone.
                </p>
              </div>
              <DismantleAccountButton username={user.username} />
            </div>

          </div>
        </section>

        {/* SECTION 5: LOGOUT */}
        <section className="pt-12 flex justify-start">
          <LogoutButton />
        </section>

      </div>
    </div>
  )
};