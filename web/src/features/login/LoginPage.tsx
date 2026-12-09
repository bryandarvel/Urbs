import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ehErroApi } from "../../shared/contracts/urbs";
import { useSessao } from "../../shared/auth/sessao";
import { dadosSimulados } from "../../shared/api/client";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";
import { SignInPage } from "../../components/ui/sign-in-page";
import { GloboUrbs } from "../../components/GloboUrbs";

export function LoginPage() {
  const { entrar, aviso, limparAviso } = useSessao();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const dados = new FormData(evento.currentTarget);
    setEnviando(true);
    setErro(null);
    limparAviso();
    try {
      await entrar(String(dados.get("email")), String(dados.get("password")));
    } catch (falha: unknown) {
      if (ehErroApi(falha) && falha.tipo === "credenciais") {
        setErro("E-mail ou senha não conferem.");
      } else if (ehErroApi(falha) && falha.tipo === "acesso_negado") {
        setErro("Esta conta ainda não tem um perfil do Urbs.");
      } else if (ehErroApi(falha) && "mensagem" in falha) {
        setErro(falha.mensagem);
      } else {
        setErro("Não foi possível entrar agora.");
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main id="conteudo">
      <SignInPage
        title="Entrar no Urbs"
        description="Registre ocorrências ou consulte o mapa da cidade."
        theme="dark"
        heroContent={<GloboUrbs />}
        onSignIn={aoEnviar}
        submitting={enviando}
        footer={
          <p className="sip-signup">
            Novo por aqui? <Link className="sip-link" to="/cadastro">Solicitar acesso</Link>
          </p>
        }
        feedback={
          <div>
            <Link className="login-voltar" to="/">
              <UrbsLogo className="login-voltar__logo" />
              <span><strong>URBS</strong><small>Voltar ao início</small></span>
            </Link>
            {dadosSimulados && (
              <AvisoSimulado>
                Demo: coletor@demo.urbs / coleta123 e consulta@demo.urbs / consulta123.
              </AvisoSimulado>
            )}
            {aviso && <Estado tipo="aviso" titulo={aviso} />}
            {erro && <Estado tipo="erro" titulo={erro} />}
          </div>
        }
      />
    </main>
  );
}
