import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ehErroApi } from "../../shared/contracts/urbs";
import { useSessao } from "../../shared/auth/sessao";
import { dadosSimulados } from "../../shared/api/client";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";

export function LoginPage() {
  const { entrar, aviso, limparAviso } = useSessao();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    limparAviso();
    try {
      const perfil = await entrar(email, senha);
      navigate(perfil === "coletor" ? "/coleta" : "/revisao", { replace: true });
    } catch (falha) {
      if (ehErroApi(falha) && falha.tipo === "credenciais") {
        setErro("E-mail ou senha não conferem.");
      } else if (ehErroApi(falha) && falha.tipo === "indisponivel") {
        setErro(falha.mensagem);
      } else {
        setErro("Não foi possível entrar agora.");
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="conteudo" id="conteudo">
      <div className="painel coleta">
        <h1>Entrar no Urbs</h1>
        {dadosSimulados ? (
          <AvisoSimulado>
            Contas da demo: coletor@demo.urbs / coleta123 e revisor@demo.urbs / revisao123.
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
