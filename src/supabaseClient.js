import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

// Publishable key is safe in the app: RLS is on and all writes go through
// SECURITY DEFINER RPCs (see supabase-online.sql). Never put a secret key here.
export const SUPABASE_URL = 'https://wfqevaendldblaacafrz.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_-DAUZhsP9jo6Rq35AnEdJQ_5MTzcXzz';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
