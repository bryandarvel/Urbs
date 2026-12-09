import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SignInPage, signInHeroImage } from "../../components/ui/sign-in-page";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";

export function CadastroPage() {
  const [resultado, setResultado] = useState<"senhas-diferentes" | "previa" | null>(null);

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);

    if (dados.get("password") !== dados.get("passwordConfirmation")) {
      setResultado("senhas-diferentes");
      return;
    }

    formulario.reset();
    setResultado("previa");
  }

  return (
    <main id="conteudo">
      <SignInPage
        mode="sign-up"
        title="Criar conta"
        description="Preencha seus dados para começar no Urbs."
        theme="dark"
        heroImageSrc={signInHeroImage}
        feedback={
          <Link className="login-voltar" to="/">
            <UrbsLogo className="login-voltar__logo" />
            <span><strong>URBS</strong><small>Voltar ao início</small></span>
          </Link>
        }
        onSignIn={aoEnviar}
        footer={
          <>
            {resultado === "senhas-diferentes" && (
              <p className="sip-feedback" role="alert">As senhas precisam ser iguais.</p>
            )}
            {resultado === "previa" && (
              <p className="sip-feedback" role="status">
                Prévia concluída. A criação de contas será ativada na etapa de integração.
              </p>
            )}
            <p className="sip-signup">
              Já tem conta? <Link className="sip-link" to="/login">Voltar ao login</Link>
            </p>
          </>
        }
      />
    </main>
  );
}
