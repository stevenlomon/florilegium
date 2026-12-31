'use client'; // The only user interactive part of the Login Page. Needs to use `useState` and this it needs 'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // We use state variables for these rather than Loading.tsx and Error.tsx since we're dealing with form submissions. I will deep dive into this after the prototype is built
  const [error, setError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setNeedsVerification(false);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: identifier.trim(), password }),
      });

      const data = await response.json();

      if (response.ok && data.success === "ok") {
        // window.location.assign() is to be used over router.push() from here on out
        // router.push() does a soft client navigation. If it can re-use app shells, it will. Hence the bug
        // window.location.assign() is a hard full document load. New HTML, new React tree, new layout; everything 
        // is re-built which is exactly what we want here to prevent previous account's Currently Reading list (#338)
        window.location.assign('/profile');
      } else if (data.reason === "email_not_verified") {
        setNeedsVerification(true);
        setError("Please verify your email before logging in. Check your inbox for the verification link we sent when you registered.");
      } else {
        setError("Invalid username, email, or password. Please try again."); // Security best practice: never give away which one is incorrect to any potential malicious user
      }
    } catch (error) {
      console.error("Unexpected login fetch error:", error);
      setError("Something went wrong. Check your connection and try again in a few moments.");
    } finally {
      setIsLoading(false);
    }
  };

  // Placeholder CSS, to be properly styled when I have a clear sense of the design of the app
  // "when I have a clear sense of the design of the app" Once again; now I do haha!
  return (
    <div className="flex flex-col w-full">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        
        {/* Error Banner */}
        {error && (
          <div className="bg-[#8C3A3A]/10 text-[#8C3A3A] p-4 rounded-md text-sm font-serif italic border border-[#8C3A3A]/20 animate-in fade-in duration-300">
            {error}
            {needsVerification && (
              <p className="mt-3 not-italic">
                <Link href="/resend-verification" className="text-[#424B2E] font-sans text-[10px] font-bold tracking-widest uppercase hover:underline underline-offset-4 decoration-[#424B2E]/30 hover:decoration-[#424B2E] transition-all">
                  Send a new verification email
                </Link>
              </p>
            )}
          </div>
        )}

        {/* Username or email Input */}
        <div className="flex flex-col gap-1">
          <label className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] ml-1" htmlFor="username">
            Username or email
          </label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
            className="w-full bg-white/50 border border-[#E5E0D8] rounded-md px-4 py-2.5 font-serif text-sm text-[#2C302E] focus:outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] transition-all shadow-sm"
          />
        </div>

        {/* Password Input */}
        <div className="flex flex-col gap-1">
          <label className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] ml-1" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full bg-white/50 border border-[#E5E0D8] rounded-md px-4 py-2.5 font-serif text-sm text-[#2C302E] focus:outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E] transition-all shadow-sm"
          />
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="mt-4 bg-[#424B2E] text-[#FCF9F2] font-sans text-sm font-medium tracking-wide px-8 py-3 rounded-md hover:bg-[#343b24] transition shadow-sm disabled:opacity-70 disabled:cursor-wait"
        >
          {isLoading ? "Consulting archives..." : "Log In"}
        </button>

        <div className="mt-3 flex items-center justify-between gap-3">
          <Link href="/resend-verification" className="text-[#5C613E] font-serif italic text-xs hover:text-[#424B2E] transition-colors">
            Need a verification email?
          </Link>
          <Link href="/forgot-password" className="text-[#5C613E] font-serif italic text-xs hover:text-[#424B2E] transition-colors">
            Forgot your password?
          </Link>
        </div>
      </form>

      {/* Registration Link Stub */}
      <div className="mt-8 text-center border-t border-[#E5E0D8] pt-6">
        <p className="text-[#5C613E] font-serif text-sm">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-[#424B2E] font-sans text-[10px] font-bold tracking-widest uppercase hover:underline underline-offset-4 decoration-[#424B2E]/30 hover:decoration-[#424B2E] transition-all ml-1">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
};
