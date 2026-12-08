import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ehErroApi } from "../../shared/contracts/urbs";
import { useSessao } from "../../shared/auth/sessao";
import { dadosSimulados } from "../../shared/api/client";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";

export function LoginPage() {
  const { entrar, perfil, aviso, limparAviso } = useSessao();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (perfil) navigate(perfil === "coletor" ? "/coleta" : "/dashboard", { replace: true });
  }, [navigate, perfil]);

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    limparAviso();
    try {
      const atual = await entrar(email, senha);
      navigate(atual === "coletor" ? "/coleta" : "/dashboard", { replace: true });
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

  if (perfil) return <Navigate to={perfil === "coletor" ? "/coleta" : "/dashboard"} replace />;

  return (
    <main className="pagina-login" id="conteudo">
      <Link className="login-voltar" to="/">
        <UrbsLogo className="login-voltar__logo" />
        <span><strong>URBS</strong><small>Voltar ao início</small></span>
      </Link>
      <div className="painel coleta login-painel">
        <h1>Entrar no Urbs</h1>
        <p className="login-descricao">Acesse a plataforma para registrar ocorrências ou consultar o mapa da cidade.</p>
        {dadosSimulados ? (
          <AvisoSimulado>
            Demo: coletor@demo.urbs / coleta123 e consulta@demo.urbs / consulta123.
          </AvisoSimulado>
        ) : null}
        {aviso ? <Estado tipo="aviso" titulo={aviso} /> : null}
        {erro ? <Estado tipo="erro" titulo={erro} /> : null}
        <form onSubmit={aoEnviar}>
          <label>
            E-mail
            <input
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              required
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              name="senha"
              autoComplete="current-password"
              value={senha}
              onChange={(evento) => setSenha(evento.target.value)}
              required
            />
          </label>
          <button className="botao" type="submit" disabled={enviando}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
