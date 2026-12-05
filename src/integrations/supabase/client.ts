// Cliente Supabase do Portal O Laranja.
//
// As credenciais NÃO ficam no código: as variáveis `VITE_SUPABASE_URL` e
// `VITE_SUPABASE_ANON_KEY` (ou, como alternativa, `VITE_SUPABASE_PUBLISHABLE_KEY`)
// são injetadas pelo build quando o Supabase é conectado ao projeto (Integrações).
// A chave anon / publicável é pública por design e pode viver no frontend;
// a chave `service_role` NUNCA deve aparecer aqui.
//
// Enquanto o Supabase não estiver conectado, `supabase` vale `null` e o painel
// usa o fallback local de `src/lib/admin-auth.ts`. Assim que a integração for
// conectada, o mesmo código passa a usar a auth real, sem nenhuma mudança.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;

// Tenta a chave anon primeiro (padrão), depois a chave publicável como fallback.
const SUPABASE_ANON_KEY = import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined;
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    // New Supabase API keys are opaque strings, not bearer JWTs.
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }

    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

const SUPABASE_KEY = SUPABASE_ANON_KEY ?? SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        global: {
          fetch: isNewSupabaseApiKey(SUPABASE_KEY) ? createSupabaseFetch(SUPABASE_KEY) : undefined,
        },
      })
    : null;

/** Indica se a integração do Supabase está ativa no build atual. */
export const hasSupabase = supabase !== null;
