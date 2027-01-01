import '@/styles/public.css';
import { ReflectReadClient } from '@/components/ReflectReadClient';
import { fetchApprovedReflections } from '@/lib/queries';
import type { ReflectionRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ReflectReadPage() {
  let initialReflections: ReflectionRecord[] = [];
  let initialNextCursor: string | null = null;
  let initialHasMore = false;
  let initialError = false;

  try {
    const page = await fetchApprovedReflections({ limit: 50 });
    initialReflections = page.items;
    initialNextCursor = page.nextCursor;
    initialHasMore = page.hasMore;
  } catch {
    initialError = true;
  }

  return (
    <ReflectReadClient
      initialReflections={initialReflections}
      initialNextCursor={initialNextCursor}
      initialHasMore={initialHasMore}
      initialError={initialError}
    />
  );
}
