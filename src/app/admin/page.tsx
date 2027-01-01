import { randomInt } from 'node:crypto';
import '@/styles/admin.css';
import { AdminClient } from '@/components/AdminClient';
import { ADMIN_LOGIN_QUOTES } from '@/data/content';

export const dynamic = 'force-dynamic';

export default function AdminPage() {
  const initialQuoteIdx = randomInt(ADMIN_LOGIN_QUOTES.length);
  return <AdminClient initialQuoteIdx={initialQuoteIdx} />;
}
