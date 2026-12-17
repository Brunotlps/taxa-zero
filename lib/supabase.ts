import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !chave) {
  throw new Error('Faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
}

// Sessão do motorista (site principal)
export const supabase = createClient(url, chave, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'taxa-zero-auth' },
});

// Sessão do admin (/admin), guardada à parte: motorista e admin podem ficar logados no mesmo navegador
let clienteAdmin: SupabaseClient | null = null;
export function supabaseAdmin(): SupabaseClient {
  clienteAdmin ??= createClient(url!, chave!, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'taxa-zero-admin-auth' },
  });
  return clienteAdmin;
}
