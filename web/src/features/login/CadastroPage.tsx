import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { GloboUrbs } from "../../components/GloboUrbs";
import { SignInPage } from "../../components/ui/sign-in-page";
import { api, dadosSimulados } from "../../shared/api/client";
import { ehErroApi } from "../../shared/contracts/urbs";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";

export function CadastroPage() {
  const [estado, setEstado] = useState<"inicial" | "enviando" | "sucesso" | "erro">("inicial");
  const [mensagemErro, setMensagemErro] = useState("");

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (estado === "enviando") return;
    const dados = new FormData(evento.currentTarget);
    const nome = String(dados.get("name")).trim();
    const email = String(dados.get("email")).trim();
    setEstado("enviando");
    try {
      await api.solicitarAcesso(nome, email);
      setEstado("sucesso");
    } catch (falha) {
      setMensagemErro(ehErroApi(falha) && "mensagem" in falha
        ? falha.mensagem
        : "Não foi possível enviar a solicitação. Tente novamente.");
      setEstado("erro");
    }
  }

  return (
    <main id="conteudo">
      <SignInPage
        mode="request-access"
        title="Solicitar acesso"
        description="Informe seu nome e e-mail de trabalho. Se o acesso for aprovado, você receberá um convite para definir sua senha."
        theme="dark"
        heroContent={<GloboUrbs />}
        onSignIn={aoEnviar}
        showForm={estado !== "sucesso"}
        submitting={estado === "enviando"}
        feedback={
          <Link className="login-voltar" to="/">
            <UrbsLogo className="login-voltar__logo" />
            <span><strong>URBS</strong><small>Voltar ao início</small></span>
          </Link>
        }
        footer={
          <>
            {estado === "erro" && (
              <p className="sip-feedback" role="alert">{mensagemErro}</p>
            )}
            {estado === "sucesso" && (
              <p className="sip-feedback" role="status">
                {dadosSimulados
                  ? "Solicitação simulada. A demonstração não envia convites."
                  : "Solicitação recebida. A equipe vai revisar seu acesso e enviar o convite se ele for aprovado."}
              </p>
            )}
            {estado !== "sucesso" && (
              <p className="sip-signup">Usamos seu nome e e-mail para avaliar o pedido e enviar o convite se ele for aprovado.</p>
            )}
            <p className="sip-signup"><Link className="sip-link" to="/login">Voltar ao login</Link></p>
          </>
        }
      />
    </main>
  );
}
