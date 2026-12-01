import { createMiddleware } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith('sb_publishable_') || value.startsWith('sb_secret_');
}
function createSupabaseFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (isNewSupabaseApiKey(key) && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
    headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  };
}
function authMiddleware(enforceAccess: boolean) {
  return createMiddleware({ type: 'function' }).server(async ({ next }) => {
    const url = process.env['SUPABASE_URL'];
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    if (!url || !key) throw new Error('Missing Supabase environment variables.');
    const request = getRequest();
    const header = request?.headers?.get('authorization');
    if (!header?.startsWith('Bearer ')) throw new Error('Unauthorized');
    const token = header.slice(7);
    if (token.split('.').length !== 3) throw new Error('Unauthorized');
    const supabase = createClient<Database>(url, key, {
      global: { fetch: createSupabaseFetch(key), headers: { Authorization: `Bearer ${token}` } },
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getClaims(token);
    const userId = data?.claims?.sub;
    if (error || !userId) throw new Error('Unauthorized');
    if (enforceAccess) {
      const { data: allowed, error: accessError } = await (supabase as any).rpc('is_puntr_access_allowed');
      if (accessError || allowed !== true) throw new Error('Account access is restricted under Responsible Play. Use the Responsible Play page to request reinstatement when eligible.');
    }
    return next({ context: { supabase, userId, claims: data.claims } });
  });
}
/** Authenticated and permitted members; every standard server function enforces active Responsible Play locks. */
export const requireSupabaseAuth = authMiddleware(true);
/** Identity-only middleware for Responsible Play workflows that must remain reachable while an account is locked. */
export const requireResponsiblePlayIdentity = authMiddleware(false);
