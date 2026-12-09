import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GloboUrbs } from "../../components/GloboUrbs";
import { SignInPage } from "../../components/ui/sign-in-page";
import { criarClienteDeConvite } from "../../shared/auth/supabase";

export function AtivarContaPage() {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token_hash"));
  const [enviando, setEnviando] = useState(false);
  const [ativada, setAtivada] = useState(false);
  const [erro, setErro] = useState("");
  const clienteVerificado = useRef<SupabaseClient | null>(null);
  const podeEnviar = Boolean(token || clienteVerificado.current) && !ativada;

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || !podeEnviar) return;
    const dados = new FormData(evento.currentTarget);
    const senha = String(dados.get("password"));
    if (senha.length < 8 || senha !== dados.get("passwordConfirmation")) {
      setErro("Use pelo menos 8 caracteres e repita a mesma senha.");
      return;
    }

    setErro("");
    setEnviando(true);
    try {
      let cliente = clienteVerificado.current;
      if (!cliente && token) {
        cliente = criarClienteDeConvite();
        const { data, error } = await cliente.auth.verifyOtp({ token_hash: token, type: "invite" });
        if (error || !data.session) {
          setErro(error?.status && error.status < 500 && error.status !== 429
            ? "O convite é inválido, já foi usado ou expirou. Peça um novo convite à equipe."
            : "Não foi possível verificar o convite agora. Tente novamente.");
          return;
        }
        clienteVerificado.current = cliente;
        window.history.replaceState(window.history.state, "", window.location.pathname);
        setToken(null);
      }
      if (!cliente) return;
      const { error } = await cliente.auth.updateUser({ password: senha });
      if (error) {
        setErro(error.code === "weak_password"
          ? "Escolha uma senha mais forte e tente novamente."
          : "Não foi possível salvar a senha. Tente novamente nesta tela.");
        return;
      }
      clienteVerificado.current = null;
      setAtivada(true);
      await cliente.auth.signOut({ scope: "local" });
    } catch {
      setErro("Não foi possível concluir a ativação agora. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main id="conteudo">
      <SignInPage
        mode="activate"
        title="Ativar sua conta"
        description={podeEnviar
          ? "Defina a senha que você usará para entrar no Urbs."
          : ativada ? "Sua senha foi salva. Entre com o e-mail que recebeu o convite."
            : "Abra o link do convite enviado pela equipe para definir sua senha."}
        theme="dark"
        heroContent={<GloboUrbs />}
        showForm={podeEnviar}
        submitting={enviando}
        onSignIn={aoEnviar}
        footer={
          <>
            {erro && <p className="sip-feedback" role="alert">{erro}</p>}
            <p className="sip-signup"><Link className="sip-link" to="/login">Ir para o login</Link></p>
          </>
        }
      />
    </main>
  );
}
