import '@/styles/public.css';
import { PublicHomeClient } from '@/components/PublicHomeClient';
import { fetchApprovedComfortLetters } from '@/lib/queries';
import type { ComfortLetterRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ reflect?: string }>;
}) {
  const params = await searchParams;
  let initialComfortLetters: ComfortLetterRecord[] = [];
  try {
    initialComfortLetters = await fetchApprovedComfortLetters(50);
  } catch {
    // Graceful fallback: client will still attempt fetch if DB was unreachable during SSR
  }

  return (
    <PublicHomeClient
      initialReflectWrite={params.reflect === 'write'}
      initialComfortLetters={initialComfortLetters}
    />
  );
}
