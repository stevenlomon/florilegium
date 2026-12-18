import { ANCHOR_MIN_EDITION_COUNT, ANCHOR_TOP_SECOND_RATIO, TITLE_SIMILARITY_MIN } from '@/lib/constants';

// This is our Confidence Gate that we use to confirm our Canonical Works!
// Before this, when a new Open Library work is clustered, we look at title matches and pick the candidate with the most editions.
// Then, this function asks two things:
// 1. Is the title close enough? (title_similarity ≥ 0.9)
// 2. Is the winner clearly the main cluster? (Either it has at least 50 editions, or it has at least 3× as many editions as the runner-up)
// If both pass, the Canonical Work is `confirmed`
// If the gate fails, a newly created Canonical Work is `provisional`; added for me to human-review when data quality ensuring the db :))
// And the work still works in the meantime!
export function passesConfidenceGate(input: { titleSimilarity: number, topEditionCount: number, secondEditionCount: number }): boolean {
  if (input.titleSimilarity < TITLE_SIMILARITY_MIN) return false;
  if (input.topEditionCount >= ANCHOR_MIN_EDITION_COUNT) return true;
  if (input.secondEditionCount <= 0) return input.topEditionCount > 0;
  return input.topEditionCount / input.secondEditionCount >= ANCHOR_TOP_SECOND_RATIO;
}
