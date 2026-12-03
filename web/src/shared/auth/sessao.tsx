import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Perfil } from "../contracts/urbs";
import { api } from "../api/client";

const CHAVE = "urbs.perfil";

type SessaoValor = {
  perfil: Perfil | null;
  aviso: string | null;
  entrar: (email: string, senha: string) => Promise<Perfil>;
  sair: () => void;
  expirar: () => void;
  limparAviso: () => void;
};

const Contexto = createContext<SessaoValor | null>(null);

function lerPerfil(): Perfil | null {
  const salvo = sessionStorage.getItem(CHAVE);
  if (salvo === "coletor" || salvo === "revisor") return salvo;
  return null;
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<Perfil | null>(() => {
    const inicial = lerPerfil();
    api.restaurar(inicial);
    return inicial;
  });
  const [aviso, setAviso] = useState<string | null>(null);

  const gravar = useCallback((proximo: Perfil | null) => {
    setPerfil(proximo);
    api.restaurar(proximo);
    if (proximo) sessionStorage.setItem(CHAVE, proximo);
    else sessionStorage.removeItem(CHAVE);
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    const sessao = await api.entrar(email, senha);
    gravar(sessao.perfil);
    setAviso(null);
    return sessao.perfil;
  }, [gravar]);

  const sair = useCallback(() => {
    void api.sair().catch(() => undefined);
    gravar(null);
  }, [gravar]);

  const expirar = useCallback(() => {
    gravar(null);
    setAviso("Sua sessão expirou. Entre de novo.");
  }, [gravar]);

  const limparAviso = useCallback(() => setAviso(null), []);

  const valor = useMemo(
    () => ({ perfil, aviso, entrar, sair, expirar, limparAviso }),
    [perfil, aviso, entrar, sair, expirar, limparAviso],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("Sessão fora do provedor.");
  return valor;
}
