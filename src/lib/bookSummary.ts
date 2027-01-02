import { SUMMARY_MIN_WORD_COUNT } from '@/lib/constants';

// Open Library descriptions arrive as plain text or HTML, sometimes with a trailing source note.
export function cleanBookSummary(text: string): string {
  return text
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/^\\+/, '')
    .replace(/\(\[source\]\([^)]*\)\)/gi, '')
    .replace(/\(\[source\]\[[^\]]*\]\)/gi, '')
    .replace(/([.!?])([A-Z])/g, '$1 $2')
    .replace(/\n---[\s\S]*$/, '')
    .replace(/^"([\s\S]*)"[-\s]*$/, '$1')
    .trim();
}

export function countSummaryWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

// Stubs such as "A novel." are technically present, but they read as missing copy on the detail page.
export function hasDisplayableSummary(text: string | null | undefined): boolean {
  if (!text) return false;
  return countSummaryWords(cleanBookSummary(text)) >= SUMMARY_MIN_WORD_COUNT;
}
