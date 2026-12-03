import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Perfil } from "../contracts/urbs";
import { ehErroApi } from "../contracts/urbs";
import { api, dadosSimulados } from "../api/client";
import { exigirSupabase, supabase } from "./supabase";

const CHAVE = "urbs.perfil";

type SessaoAtual = { id: string; perfil: Perfil; accessToken: string };

type SessaoValor = {
  id: string | null;
  perfil: Perfil | null;
  accessToken: string | null;
  carregando: boolean;
  aviso: string | null;
  entrar: (email: string, senha: string) => Promise<Perfil>;
  sair: () => void;
  expirar: () => void;
  limparAviso: () => void;
};

const Contexto = createContext<SessaoValor | null>(null);

function lerPerfil(): Perfil | null {
  const salvo = sessionStorage.getItem(CHAVE);
  return salvo === "coletor" || salvo === "consulta" ? salvo : null;
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<SessaoAtual | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (dadosSimulados) {
      const perfil = lerPerfil();
      api.restaurar(perfil);
      if (perfil) {
        setSessao({
          id: perfil === "coletor" ? "demo-coletor" : "demo-consulta",
          perfil,
          accessToken: "fixture",
        });
      }
      setCarregando(false);
      return () => api.restaurar(null);
    }

    if (!supabase) {
      setCarregando(false);
      return;
    }

    let ativo = true;
    const cliente = supabase;
    const { data: { subscription } } = cliente.auth.onAuthStateChange((_evento, authSessao) => {
      queueMicrotask(() => {
        if (!ativo) return;
        if (!authSessao) {
          setSessao(null);
          setCarregando(false);
          return;
        }

        const accessToken = authSessao.access_token;
        void api.obterSessao(accessToken).then((usuario) => {
          if (!ativo) return;
          setSessao({ ...usuario, accessToken });
          setCarregando(false);
          setAviso(null);
        }).catch(async (falha: unknown) => {
          if (!ativo) return;
          setSessao(null);
          setCarregando(false);
          const mensagem = ehErroApi(falha) && "mensagem" in falha
            ? falha.mensagem
            : "Não foi possível validar o perfil desta conta.";
          setAviso(mensagem);
          if (ehErroApi(falha) && (falha.tipo === "sessao_expirada" || falha.tipo === "acesso_negado")) {
            await cliente.auth.signOut();
          }
        });
      });
    });

    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    if (dadosSimulados) {
      const usuario = await api.entrar(email, senha);
      sessionStorage.setItem(CHAVE, usuario.perfil);
      api.restaurar(usuario.perfil);
      setSessao({ ...usuario, accessToken: "fixture" });
      setAviso(null);
      return usuario.perfil;
    }

    const cliente = exigirSupabase();
    const { data, error } = await cliente.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error || !data.session) throw { tipo: "credenciais" };
    try {
      const usuario = await api.obterSessao(data.session.access_token);
      setSessao({ ...usuario, accessToken: data.session.access_token });
      setAviso(null);
      return usuario.perfil;
    } catch (falha) {
      if (ehErroApi(falha) && (falha.tipo === "sessao_expirada" || falha.tipo === "acesso_negado")) {
        await cliente.auth.signOut();
      }
      throw falha;
    }
  }, []);

  const sair = useCallback(() => {
    if (dadosSimulados) {
      void api.sair();
      sessionStorage.removeItem(CHAVE);
      setSessao(null);
      setAviso(null);
      return;
    }
    void exigirSupabase().auth.signOut().then(({ error }) => {
      if (error) setAviso("Não foi possível encerrar a sessão. Tente novamente.");
      else setAviso(null);
    });
  }, []);

  const expirar = useCallback(() => {
    if (dadosSimulados) {
      void api.sair();
      sessionStorage.removeItem(CHAVE);
    } else if (supabase) {
      void supabase.auth.signOut();
    }
    setSessao(null);
    setAviso("Sua sessão expirou. Entre de novo.");
  }, []);

  const limparAviso = useCallback(() => setAviso(null), []);
  const valor = useMemo(() => ({
    id: sessao?.id ?? null,
    perfil: sessao?.perfil ?? null,
    accessToken: sessao?.accessToken ?? null,
    carregando,
    aviso,
    entrar,
    sair,
    expirar,
    limparAviso,
  }), [sessao, carregando, aviso, entrar, sair, expirar, limparAviso]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("Sessão fora do provedor.");
  return valor;
}
