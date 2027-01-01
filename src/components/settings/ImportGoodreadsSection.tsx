'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEscapeKey } from '@/hooks/useEscapeKey';

type ImportIssue = {
  title: string;
  author: string;
  reason: string;
};

type FallbackImport = {
  title: string;
  author: string;
  matchedTitle: string;
  reason: string;
};

type ImportSummary = {
  imported: number;
  fallbackImported: number;
  alreadyOnShelf: number;
  fallback: FallbackImport[];
  unmatched: ImportIssue[];
  failed: ImportIssue[];
};

type ImportGoodreadsSectionProps = {
  variant?: 'settings' | 'empty-shelf';
};

function ImportLimitModal({
  count,
  onClose,
}: {
  count: number;
  onClose: () => void;
}) {
  useEscapeKey(onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C302E]/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-[#FCF9F2] rounded-lg shadow-2xl border border-[#E5E0D8] p-6 md:p-8">
        <h2 className="font-heading text-2xl text-[#2C302E] mb-3">Import exceeds v1 limit</h2>
        <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed">
          Our current importer takes up to 200 books at a time (this file has {count}). Support for larger libraries is on the way.
        </p>
        <p className="mt-3 font-serif text-sm text-[#5C613E] italic leading-relaxed">
          Tip: you can split the csv and import in batches.
        </p>
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-[#424B2E]/40 bg-[#424B2E]/10 px-5 py-2.5 font-sans text-sm font-semibold text-[#424B2E] transition-colors hover:border-[#424B2E] hover:bg-[#424B2E]/15"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ImportResultModal({
  summary,
  onClose,
}: {
  summary: ImportSummary;
  onClose: () => void;
}) {
  useEscapeKey(onClose);

  const landed = summary.imported + (summary.fallbackImported ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C302E]/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-[#FCF9F2] rounded-lg shadow-2xl border border-[#E5E0D8] p-6 md:p-8">
        <h2 className="font-heading text-2xl text-[#2C302E] mb-3">Goodreads import finished</h2>
        <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed">
          {landed} {landed === 1 ? 'book' : 'books'} landed on the shelf.
          {summary.imported > 0 && ` ${summary.imported} matched directly.`}
          {(summary.fallbackImported ?? 0) > 0 && ` ${summary.fallbackImported} imported as the closest available edition.`}
          {summary.alreadyOnShelf > 0 && ` ${summary.alreadyOnShelf} already on the shelf.`}
          {summary.unmatched.length > 0 && ` ${summary.unmatched.length} could not be matched.`}
          {summary.failed.length > 0 && ` ${summary.failed.length} failed.`}
        </p>

        {(summary.fallbackImported ?? 0) > 0 && (
          <div className="mt-5">
            <p className="font-sans text-xs font-semibold uppercase tracking-widest text-[#424B2E] mb-2">
              Closest available edition
            </p>
            <p className="font-serif text-sm text-[#5C613E] italic leading-relaxed mb-2">
              Some editions were unavailable in Open Library under the original title or ISBN, so the closest available edition was imported where possible. You can switch editions anytime from the book details.
            </p>
            <ul className="space-y-1 font-sans text-xs text-[#5C613E]">
              {(summary.fallback ?? []).map((item) => (
                <li key={`${item.title}-${item.author}-fallback`}>
                  {item.title} → {item.matchedTitle}. {item.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary.unmatched.length > 0 && (
          <div className="mt-5">
            <p className="font-sans text-xs font-semibold uppercase tracking-widest text-[#424B2E] mb-2">
              Could not be matched
            </p>
            <ul className="space-y-1 font-sans text-xs text-[#5C613E]">
              {summary.unmatched.map((issue) => (
                <li key={`${issue.title}-${issue.author}-unmatched`}>
                  {issue.title} — {issue.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary.failed.length > 0 && (
          <div className="mt-5">
            <p className="font-sans text-xs font-semibold uppercase tracking-widest text-[#8C3A3A] mb-2">
              Failed
            </p>
            <ul className="space-y-1 font-sans text-xs text-[#5C613E]">
              {summary.failed.map((issue) => (
                <li key={`${issue.title}-${issue.author}-failed`}>
                  {issue.title} — {issue.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-[#424B2E]/40 bg-[#424B2E]/10 px-5 py-2.5 font-sans text-sm font-semibold text-[#424B2E] transition-colors hover:border-[#424B2E] hover:bg-[#424B2E]/15"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ImportGoodreadsSection({ variant = 'settings' }: ImportGoodreadsSectionProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState('');
  const [limitCount, setLimitCount] = useState<number | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const progressLabel = progress.total > 0
    ? `Importing ${progress.current} of ${progress.total}`
    : 'Importing…';

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  const handleCancelImport = () => {
    abortRef.current?.abort();
  };

  const handleCloseSummary = () => {
    setSummary(null);
    router.refresh();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsImporting(true);
    setProgress({ current: 0, total: 0 });
    setError('');
    setLimitCount(null);
    setSummary(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/account/import/goodreads', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = await response.json() as { error?: string; code?: string; bookCount?: number };
        if (data.code === 'IMPORT_LIMIT') {
          setLimitCount(data.bookCount ?? 0);
          return;
        }
        throw new Error(data.error || 'The Goodreads import failed.');
      }

      if (!response.body) {
        throw new Error('The Goodreads import failed.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finishedSummary: ImportSummary | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as {
            type: string;
            current?: number;
            total?: number;
            summary?: ImportSummary;
            error?: string;
          };

          if (event.type === 'progress') {
            setProgress({
              current: event.current ?? 0,
              total: event.total ?? 0,
            });
          } else if (event.type === 'done' && event.summary) {
            finishedSummary = event.summary;
          } else if (event.type === 'cancelled') {
            setError('Import cancelled.');
            router.refresh();
            return;
          } else if (event.type === 'error') {
            throw new Error(event.error || 'The Goodreads import failed.');
          }
        }
      }

      if (controller.signal.aborted) {
        setError('Import cancelled.');
        router.refresh();
        return;
      }

      if (!finishedSummary) {
        throw new Error('The Goodreads import failed.');
      }

      setSummary(finishedSummary);
    } catch (importError) {
      if (controller.signal.aborted || (importError instanceof DOMException && importError.name === 'AbortError')) {
        setError('Import cancelled.');
        router.refresh();
        return;
      }
      setError(importError instanceof Error ? importError.message : 'The Goodreads import failed.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsImporting(false);
    }
  };

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".csv,text/csv"
      className="hidden"
      onChange={handleFileChange}
    />
  );

  const resultModal = summary && (
    <ImportResultModal summary={summary} onClose={handleCloseSummary} />
  );

  const limitModal = limitCount !== null && (
    <ImportLimitModal count={limitCount} onClose={() => setLimitCount(null)} />
  );

  if (variant === 'empty-shelf') {
    return (
      <div className="mt-6 flex flex-col items-center gap-4">
        {fileInput}
        {resultModal}
        {limitModal}
        <p className="text-[#5C613E] font-serif italic text-lg max-w-lg leading-relaxed">
          Your shelves are waiting. Bring over a Goodreads CSV export, or search the archives to lay the first stone.
        </p>
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handlePickFile}
            disabled={isImporting}
            className="cursor-pointer rounded border border-[#424B2E]/40 bg-[#424B2E]/10 px-5 py-2.5 font-sans text-sm font-semibold text-[#424B2E] transition-colors hover:border-[#424B2E] hover:bg-[#424B2E]/15 disabled:cursor-wait disabled:opacity-50"
          >
            {isImporting ? progressLabel : 'Import Goodreads CSV'}
          </button>
          {isImporting && (
            <button
              type="button"
              onClick={handleCancelImport}
              className="cursor-pointer font-sans text-sm font-semibold text-[#8C3A3A] transition-colors hover:text-[#2C302E]"
            >
              Cancel
            </button>
          )}
          <Link
            href="/search"
            className="cursor-pointer border-b border-transparent pb-px font-serif text-sm italic text-[#5C613E] transition-colors hover:border-[#5C613E]/50 hover:text-[#2C302E]"
          >
            Search the archives
          </Link>
        </div>
        {error && (
          <p className="font-serif text-sm italic text-[#8C3A3A]">{error}</p>
        )}
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 border-b border-[#E5E0D8]">
      {fileInput}
      {resultModal}
      {limitModal}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="max-w-md">
          <p className="font-sans text-sm font-semibold text-[#2C302E]">Import Goodreads Library</p>
          <p className="font-serif text-sm text-[#5C613E] italic mt-1 leading-relaxed">
            Upload a Goodreads library export to bring titles, shelves, ratings, and reviews into Florilegium.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={handlePickFile}
            disabled={isImporting}
            className="text-[#5C613E] font-sans text-[10px] font-bold uppercase tracking-widest hover:text-[#2C302E] transition-colors shrink-0 disabled:opacity-50"
          >
            {isImporting
              ? (progress.total > 0 ? `${progress.current} of ${progress.total}` : 'Importing…')
              : 'Import'}
          </button>
          {isImporting && (
            <button
              type="button"
              onClick={handleCancelImport}
              className="cursor-pointer text-[#8C3A3A] font-sans text-[10px] font-bold uppercase tracking-widest hover:text-[#2C302E] transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="mt-3 font-serif text-sm italic text-[#8C3A3A]">{error}</p>
      )}
    </div>
  );
}
