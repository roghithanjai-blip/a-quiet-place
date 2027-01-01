import '@/styles/public.css';
import { LettersArchiveClient } from '@/components/LettersArchiveClient';
import { fetchApprovedLetters } from '@/lib/queries';
import type { LetterRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function LettersPage() {
  let initialLetters: LetterRecord[] = [];
  let initialNextCursor: string | null = null;
  let initialHasMore = false;
  let initialError = false;

  try {
    const page = await fetchApprovedLetters({ limit: 50 });
    initialLetters = page.items;
    initialNextCursor = page.nextCursor;
    initialHasMore = page.hasMore;
  } catch {
    initialError = true;
  }

  return (
    <LettersArchiveClient
      initialLetters={initialLetters}
      initialNextCursor={initialNextCursor}
      initialHasMore={initialHasMore}
      initialError={initialError}
    />
  );
}
