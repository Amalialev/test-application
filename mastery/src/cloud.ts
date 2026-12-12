import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { AppState } from './store';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// המפתח הציבורי (publishable) מיועד לדפדפן. האבטחה נשענת על כללי RLS במסד, לא על סודיות המפתח.
export const cloudEnabled = Boolean(url && publishableKey);

export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(url as string, publishableKey as string)
  : null;

export type { Session };

export async function fetchRemote(userId: string): Promise<{ data: AppState | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'הענן אינו מוגדר.' };
  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return { data: null, error: 'לא ניתן לטעון את הנתונים מהענן. מוצגים הנתונים המקומיים בלבד.' };
  const raw = data?.data as Partial<AppState> | undefined;
  if (!raw || typeof raw !== 'object' || !('version' in raw)) return { data: null, error: null };
  return { data: raw as AppState, error: null };
}

export async function pushRemote(userId: string, state: AppState): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'הענן אינו מוגדר.' };
  const { error } = await supabase
    .from('user_data')
    .upsert({ user_id: userId, data: state, updated_at: new Date().toISOString() });
  return { error: error ? 'השמירה לענן נכשלה. הניסיון יחזור בשינוי הבא.' : null };
}
