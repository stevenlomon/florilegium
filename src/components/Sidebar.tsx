'use client'

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useReadingSession } from '@/components/sessions/ReadingSessionProvider';

export default function Sidebar({
  isSignedIn,
  pendingFriendRequests = 0,
}: {
  isSignedIn: boolean;
  pendingFriendRequests?: number;
}) {
  const { openSession } = useReadingSession();
  // New state to make the sidebar "slide-able"
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname(); // To clearly see which sidebar item is active!

  // Close the mobile menu whenever the route changes
  // Done during render (not in an effect) to avoid a cascading re-render
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setIsOpen(false);
  }

  // Lock body scroll when sidebar drawer is open on mobile
  // overflow:hidden alone doesn't work on mobile browsers — position:fixed fully locks it
  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Easy to miss but super important: Hide the sidebar entirely on auth pages!!
  if (pathname === '/login' || pathname === '/register' || pathname === '/verify-email' || pathname === '/forgot-password' || pathname === '/reset-password' || pathname === '/resend-verification') return null;

  // Bookshelf and Settings only to begin with but more can easily be added here
  const navItems = [
    {
      name: 'Reading Tracks',
      href: '/',
      icon: (
        // A simple, elegant "desk" or "home" icon
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    },
    {
      name: 'Bookshelf',
      href: '/bookshelf',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      )
    },
    // Our first new Sidebar nav item in quite a while 🥳
    {
      name: 'Friends',
      href: '/friends',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.5 11a3 3 0 100-6 3 3 0 000 6z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 19v-1a3.5 3.5 0 00-2.5-3.35" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16.5 5.2a3 3 0 010 5.6" />
        </svg>
      )
    },
    {
      name: 'Settings',
      href: '/settings',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
  ];

  return (
    <>
      {/* MOBILE TOGGLE BUTTON */}
      {/* Hidden on medium screens. Floating top-left, z-index above everything else. */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-3 left-4 z-[60] h-10 w-10 flex items-center justify-center rounded-full bg-[#EFEBE1] border border-[#E5E0D8] text-[#5C613E] shadow-sm hover:bg-[#424B2E] hover:text-[#FCF9F2] transition-colors"
        aria-label="Toggle Menu"
      >
        {isOpen ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {/* MOBILE OVERLAY BACKDROP */}
      {/* Blurs the background when the menu is open, closes menu when clicked */}
      <div
        className={`md:hidden fixed inset-0 z-[50] bg-[#2C302E]/40 backdrop-blur-sm transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsOpen(false)}
      />

      {/* THE ACTUAL SIDEBAR (what we already had) */}
      {/* Fixed on mobile (slides in/out), Sticky on desktop (always visible) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-[55] h-screen w-72 flex flex-col bg-[#FCF9F2] border-r border-[#E5E0D8] shrink-0 overflow-hidden transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >

      {/* 1. TOP SECTION: Logo */}
      <div className="pt-8 pb-6 flex flex-col items-center">
        <Link href={'/'}>
          <Image
            src="/logo.png"
            alt="Florilegium — Digital Renaissance Book Garden"
            width={200}
            height={200}
            className="opacity-90"
            loading="eager"
            fetchPriority="high"
          />
        </Link>
      </div>

      {/* 2. MIDDLE SECTION: Navigation Links */}
      <nav className="flex-1 flex flex-col w-full mt-4">
        {isSignedIn && navItems.map((item) => {
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-4 px-8 py-3 transition-colors ${isActive
                ? 'bg-[#EFEBE1]/80 border-l-4 border-[#424B2E] text-[#2C302E]'
                : 'border-l-4 border-transparent text-[#5C613E] hover:bg-[#EFEBE1]/40 hover:text-[#2C302E]'
                }`}
            >
              <div className={isActive ? 'text-[#424B2E]' : 'opacity-70'}>
                {item.icon}
              </div>
              <span className="font-sans text-sm font-medium tracking-wide">
                {item.name}
              </span>
              {item.name === 'Friends' && pendingFriendRequests > 0 && (
                <span className="ml-auto font-sans text-[10px] font-semibold tracking-wide text-[#5C613E] bg-[#EFEBE1] border border-[#E5E0D8] rounded-full min-w-5 h-5 px-1.5 inline-flex items-center justify-center">
                  {pendingFriendRequests}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* 3. BOTTOM SECTION: Actions & Footer */}
      <div className="px-6 pb-6 mt-auto">
        {isSignedIn && (
        <div className="w-full mb-6">
          <button
            type="button"
            onClick={openSession} // The onClick. Call the openSession function from the new hook! 
            className="w-full flex items-center justify-center gap-2 bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase py-3 px-4 rounded-md hover:bg-[#5C613E] transition-colors"
          >
            <span>▶</span> Start Reading Session
          </button>
        </div>
        )}

        {/* Help & Privacy Links */}
        <div className="flex justify-center gap-8 mb-6">
          <Link href="/help" className="flex flex-col items-center gap-1 group text-[#5C613E] hover:text-[#2C302E] transition-colors">
            <svg className="w-5 h-5 opacity-80 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-sans text-[9px] uppercase tracking-widest font-semibold">Help</span>
          </Link>

          <Link href="/privacy" className="flex flex-col items-center gap-1 group text-[#5C613E] hover:text-[#2C302E] transition-colors">
            <svg className="w-5 h-5 opacity-80 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span className="font-sans text-[9px] uppercase tracking-widest font-semibold">Privacy</span>
          </Link>
        </div>

      </div>

    </aside>
    </>
  )
};