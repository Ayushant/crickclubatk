import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function serverDb() {
  const jar = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createServerClient(url, key, {
    cookies: {
      getAll() { return jar.getAll(); },
      setAll(items) {
        try { items.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch { /* Server Components cannot write cookies; proxy refresh handles them. */ }
      },
    },
  });
}

export async function verifiedUser() {
  const db = await serverDb();
  if (!db) return { db: null, user: null };
  const { data: { user } } = await db.auth.getUser();
  return { db, user };
}
