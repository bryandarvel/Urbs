import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const usarExemplos = import.meta.env.VITE_USE_FIXTURES !== "false";
const url = import.meta.env.VITE_SUPABASE_URL;
const chavePublicavel = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = !usarExemplos && url && chavePublicavel
  ? createClient(url, chavePublicavel, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function exigirSupabase(): SupabaseClient {
  if (!supabase) {
    throw {
      tipo: "indisponivel",
      mensagem: "Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY para usar o login real.",
    };
  }
  return supabase;
}

export function criarClienteDeConvite(): SupabaseClient {
  exigirSupabase();
  return createClient(url, chavePublicavel, {
    auth: {
      storageKey: "urbs-ativacao-convite",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
