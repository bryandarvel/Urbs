"use client"

import * as React from "react"

/** Formulário de acesso com uma coluna visual opcional. */

export type Testimonial = {
  avatarSrc: string
  name: string
  handle: string
  text: string
}

export type SignInPageProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  /** A foto da coluna da direita. Sem ela, o formulÃ¡rio fica sozinho, no centro. */
  heroImageSrc?: string
  heroContent?: React.ReactNode
  /** AtÃ© trÃªs depoimentos por cima da foto. */
  testimonials?: Testimonial[]
  /** O envio do formulÃ¡rio. Os campos chegam pelo nome: email, password e rememberMe. */
  onSignIn?: (event: React.FormEvent<HTMLFormElement>) => void
  onResetPassword?: () => void
  onCreateAccount?: () => void
  showRememberMe?: boolean
  submitting?: boolean
  feedback?: React.ReactNode
  footer?: React.ReactNode
  mode?: "sign-in" | "request-access" | "activate"
  showForm?: boolean
  /** "system" segue o sistema (o padrÃ£o); "dark" e "light" prendem um tema. */
  theme?: "system" | "dark" | "light"
  className?: string
}

export const signInHeroImage = "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1600&q=80&auto=format&fit=crop"

// O React 19 sobe uma <style> com href e precedence para o <head>, uma vez sÃ³ (fora da pÃ¡gina e do textContent dela). O
// React 18 nÃ£o conhece isso: lÃ¡ ela vai dentro da pÃ¡gina, escondida e com o CSS cru, porque como filho de texto o SSR do
// 18 escaparia as aspas e quebraria os seletores.
const HOISTS_STYLES = Number(React.version.split(".")[0]) >= 19

function SignInStyles() {
  if (HOISTS_STYLES) {
    const hoist = { href: "sign-in-page", precedence: "default" } as React.StyleHTMLAttributes<HTMLStyleElement>
    return <style {...hoist}>{SIP_CSS}</style>
  }
  return <style hidden dangerouslySetInnerHTML={{ __html: SIP_CSS }} />
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {off ? (
        <>
          <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
          <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
          <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
          <path d="m2 2 20 20" />
        </>
      ) : (
        <>
          <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  )
}

function TestimonialCard({ testimonial, delay }: { testimonial: Testimonial; delay: number }) {
  return (
    <figure className="sip-testimonial sip-in-up" style={{ "--sip-delay": delay + "ms" } as React.CSSProperties}>
      <img className="sip-testimonial__avatar" src={testimonial.avatarSrc} alt="" decoding="async" draggable={false} />
      <div className="sip-testimonial__body">
        <p className="sip-testimonial__name">{testimonial.name}</p>
        <p className="sip-testimonial__handle">{testimonial.handle}</p>
        <blockquote className="sip-testimonial__text">{testimonial.text}</blockquote>
      </div>
    </figure>
  )
}

const step = (n: number) => ({ "--sip-delay": n * 100 + "ms" }) as React.CSSProperties

function PasswordField({ id, name, label, placeholder, autoComplete }: {
  id: string
  name: string
  label: string
  placeholder: string
  autoComplete: "current-password" | "new-password"
}) {
  const [showPassword, setShowPassword] = React.useState(false)

  return (
    <>
      <label className="sip-label" htmlFor={id}>{label}</label>
      <div className="sip-field sip-field--password">
        <input
          id={id}
          className="sip-input"
          name={name}
          type={showPassword ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required
        />
        <button
          type="button"
          className="sip-eye"
          onClick={() => setShowPassword(value => !value)}
          aria-label={showPassword ? `Ocultar: ${label}` : `Mostrar: ${label}`}
          aria-pressed={showPassword}
        >
          <EyeIcon off={showPassword} />
        </button>
      </div>
    </>
  )
}

export function SignInPage({
  title = <span className="sip-title__light">Boas-vindas</span>,
  description = "Entre na sua conta e continue de onde parou",
  heroImageSrc,
  heroContent,
  testimonials = [],
  onSignIn,
  onResetPassword,
  onCreateAccount,
  showRememberMe = false,
  submitting = false,
  feedback,
  footer,
  mode = "sign-in",
  showForm = true,
  theme = "system",
  className,
}: SignInPageProps) {
  const id = React.useId()
  const solicitandoAcesso = mode === "request-access"
  const ativando = mode === "activate"
  const acao = solicitandoAcesso ? "Solicitar acesso" : ativando ? "Definir senha" : "Entrar"

  return (
    <div className={"sip" + (className ? " " + className : "")} data-theme={theme}>
      <SignInStyles />
      <div className="sip__inner">
        <section className="sip__form-col">
          <div className="sip__form-wrap">
            <h1 className="sip-title sip-in" style={step(1)}>
              {title}
            </h1>
            <p className="sip-description sip-in" style={step(2)}>
              {description}
            </p>

            {feedback}
            {showForm && <form className="sip-form" onSubmit={onSignIn} aria-busy={submitting}>
              {solicitandoAcesso && (
                <div className="sip-in" style={step(3)}>
                  <label className="sip-label" htmlFor={id + "-name"}>Nome completo</label>
                  <div className="sip-field">
                    <input id={id + "-name"} className="sip-input" name="name" autoComplete="name" placeholder="Digite seu nome" minLength={2} maxLength={120} required />
                  </div>
                </div>
              )}
              {!ativando && <div className="sip-in" style={step(3)}>
                <label className="sip-label" htmlFor={id + "-email"}>
                  E-mail
                </label>
                <div className="sip-field">
                  <input
                    id={id + "-email"}
                    className="sip-input"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    placeholder="Digite seu e-mail"
                    required
                  />
                </div>
              </div>}

              {!solicitandoAcesso && <div className="sip-in" style={step(4)}>
                <PasswordField
                  id={id + "-password"}
                  name="password"
                  label="Senha"
                  placeholder="Digite sua senha"
                  autoComplete={ativando ? "new-password" : "current-password"}
                />
              </div>}
              {ativando && (
                <div className="sip-in" style={step(5)}>
                  <PasswordField
                    id={id + "-password-confirmation"}
                    name="passwordConfirmation"
                    label="Confirme a senha"
                    placeholder="Repita sua senha"
                    autoComplete="new-password"
                  />
                </div>
              )}

              {(showRememberMe || onResetPassword) && <div className="sip-row sip-in" style={step(5)}>
                {showRememberMe && <label className="sip-check">
                  <input type="checkbox" name="rememberMe" className="sip-check__box" />
                  <span>Manter conectado</span>
                </label>}
                {onResetPassword && <a
                  href="#"
                  className="sip-link"
                  onClick={e => {
                    e.preventDefault()
                    onResetPassword?.()
                  }}
                >
                  Esqueci a senha
                </a>}
              </div>}

              <button type="submit" className="sip-submit sip-in" style={step(6)} disabled={submitting}>
                {submitting ? "Aguarde…" : acao}
              </button>
            </form>}

            {onCreateAccount && <p className="sip-signup sip-in" style={step(9)}>
              Novo por aqui?{" "}
              <a
                href="#"
                className="sip-link"
                onClick={e => {
                  e.preventDefault()
                  onCreateAccount?.()
                }}
              >
                Criar conta
              </a>
            </p>}
            {footer}
          </div>
        </section>

        {(heroContent || heroImageSrc) && (
          <section className="sip__hero-col">
            {heroContent ? (
              <div className="sip-hero sip-hero--content">{heroContent}</div>
            ) : (
              <div className="sip-hero sip-in-right" style={{ ...step(3), backgroundImage: `url(${JSON.stringify(heroImageSrc)})` }} />
            )}
            {testimonials.length > 0 && (
              <div className="sip-testimonials">
                <TestimonialCard testimonial={testimonials[0]} delay={1000} />
                {testimonials[1] && (
                  <div className="sip-testimonials__more sip-testimonials__more--xl">
                    <TestimonialCard testimonial={testimonials[1]} delay={1200} />
                  </div>
                )}
                {testimonials[2] && (
                  <div className="sip-testimonials__more sip-testimonials__more--2xl">
                    <TestimonialCard testimonial={testimonials[2]} delay={1400} />
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

const SIP_CSS = `
/* as cores: claro por padrÃ£o, escuro com o sistema no escuro, e o data-theme do componente prende um dos dois */
.sip {
  --sip-bg: #ffffff;
  --sip-fg: var(--urbs-coal);
  --sip-muted: #71717a;
  --sip-border: #e4e4e7;
  --sip-field: rgba(9, 9, 11, .05);
  --sip-hover: #f4f4f5;
  --sip-primary: var(--acao);
  --sip-primary-hover: var(--acao-hover);
  --sip-primary-fg: var(--acao-tinta);
  --sip-accent: var(--urbs-blue);
  --sip-accent-text: var(--acao-hover);
  --sip-focus: var(--acao);
  --sip-card: rgba(255, 255, 255, .4);
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  .sip[data-theme="system"] {
    --sip-bg: var(--urbs-coal);
    --sip-fg: var(--urbs-paper);
    --sip-muted: var(--urbs-grey);
    --sip-border: #27272a;
    --sip-field: rgba(250, 250, 250, .05);
    --sip-hover: #27272a;
    --sip-accent-text: var(--urbs-brand-sky);
    --sip-danger: var(--erro);
    --sip-focus: var(--foco);
    --sip-card: rgba(39, 39, 42, .4);
    color-scheme: dark;
  }
}
.sip[data-theme="dark"] {
  --sip-bg: var(--urbs-coal);
  --sip-fg: var(--urbs-paper);
  --sip-muted: var(--urbs-grey);
  --sip-border: #27272a;
  --sip-field: rgba(250, 250, 250, .05);
  --sip-hover: #27272a;
  --sip-accent-text: var(--urbs-brand-sky);
  --sip-danger: var(--erro);
  --sip-focus: var(--foco);
  --sip-card: rgba(39, 39, 42, .4);
  color-scheme: dark;
}

/* a pÃ¡gina: a altura da tela, e as larguras dela mesma (container queries) decidem as colunas */
.sip {
  box-sizing: border-box;
  width: 100%;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
  background: var(--sip-bg);
  color: var(--sip-fg);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 16px;
  font-weight: 400;
  line-height: 1.5;
  letter-spacing: normal;
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
.sip *, .sip *::before, .sip *::after { box-sizing: border-box; }
.sip__inner { display: flex; flex: 1 1 auto; flex-direction: column; width: 100%; }
@container (min-width: 768px) { .sip__inner { flex-direction: row; } }

/* a coluna do formulÃ¡rio */
.sip__form-col { display: flex; flex: 1 1 0%; align-items: center; justify-content: center; min-width: 0; padding: 32px; }
.sip__form-wrap { display: flex; flex-direction: column; gap: 24px; width: 100%; max-width: 448px; }

.sip-title { margin: 0; font-family: inherit; font-size: 36px; font-weight: 600; line-height: 1.25; letter-spacing: normal; color: var(--sip-fg); }
@container (min-width: 768px) { .sip-title { font-size: 48px; } }
.sip-title__light { font-weight: 300; letter-spacing: -.05em; color: var(--sip-fg); }
.sip-description { margin: 0; font-size: 16px; line-height: 24px; color: var(--sip-muted); }

.sip-form { display: flex; flex-direction: column; gap: 20px; margin: 0; }
.sip-label { display: block; margin: 0 0 8px; font-size: 14px; font-weight: 500; line-height: 20px; color: var(--sip-muted); }

/* o campo de vidro: acende em violeta com o foco */
.sip-field {
  position: relative;
  border: 1px solid var(--sip-border);
  border-radius: 16px;
  background: var(--sip-field);
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
  transition: border-color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1);
}
.sip-field:focus-within { border-color: var(--sip-focus); background: color-mix(in srgb, var(--sip-accent) 10%, transparent); }
.sip .sip-input {
  display: block;
  width: 100%;
  margin: 0;
  padding: 16px;
  border: 0;
  border-radius: 16px;
  outline: none;
  background: transparent;
  color: var(--sip-fg);
  font: inherit;
  font-size: 14px;
  line-height: 20px;
  box-shadow: none;
  -webkit-appearance: none;
  appearance: none;
}
.sip-input::placeholder { color: var(--sip-muted); opacity: 1; }
/* o autopreenchimento do navegador nÃ£o pinta o campo de amarelo nem de azul */
.sip-input:-webkit-autofill,
.sip-input:-webkit-autofill:hover,
.sip-input:-webkit-autofill:focus {
  -webkit-text-fill-color: var(--sip-fg);
  caret-color: var(--sip-fg);
  transition: background-color 600000s 0s, color 600000s 0s;
}
.sip-field--password .sip-input { padding-right: 50px; }
.sip-input::-ms-reveal { display: none; }

.sip-eye {
  position: absolute;
  top: 0;
  right: 2px;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--sip-muted);
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  transition: color .15s cubic-bezier(.4, 0, .2, 1);
}
.sip-eye:hover { color: var(--sip-fg); }
.sip-eye:focus-visible { outline: 2px solid var(--sip-focus); outline-offset: 2px; border-radius: 6px; }
.sip-eye svg { display: block; width: 20px; height: 20px; }

.sip-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 14px; line-height: 20px; }
.sip-check { display: flex; align-items: center; gap: 12px; color: color-mix(in srgb, var(--sip-fg) 90%, transparent); cursor: pointer; }
/* a caixa de marcar: um quadrado arredondado que fica violeta com o visto */
.sip-check__box {
  display: grid;
  place-content: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin: 0;
  border: 1px solid var(--sip-border);
  border-radius: 6px;
  background: var(--sip-field);
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  transition: background-color .15s, border-color .15s;
}
.sip-check__box::before {
  content: "";
  width: 10px;
  height: 10px;
  background: #fff;
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
  scale: 0;
  transition: scale .15s cubic-bezier(.4, 0, .2, 1);
}
.sip-check__box:checked { border-color: var(--sip-accent); background: var(--sip-accent); }
.sip-check__box:checked::before { scale: 1; }
.sip-check__box:focus-visible { outline: 2px solid var(--sip-focus); outline-offset: 2px; }

.sip-link { color: var(--sip-accent-text); text-decoration: none; text-underline-offset: 3px; transition: color .15s; }
.sip-link:hover { text-decoration: underline; }
.sip-link:focus-visible { outline: 2px solid var(--sip-focus); outline-offset: 2px; border-radius: 4px; }

.sip-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  margin: 0;
  padding: 16px;
  border-radius: 16px;
  font: inherit;
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition: background-color .15s cubic-bezier(.4, 0, .2, 1);
}
.sip-submit { border: 0; background: var(--sip-primary); color: var(--sip-primary-fg); }
.sip-submit:hover { background: var(--sip-primary-hover); }
.sip-submit:focus-visible { outline: 2px solid var(--sip-focus); outline-offset: 2px; }

.sip-signup { margin: 0; text-align: center; font-size: 14px; line-height: 20px; color: var(--sip-muted); }
.sip-feedback { margin: 0; font-size: 14px; line-height: 20px; text-align: center; color: var(--sip-muted); }
.sip-feedback[role="alert"] { color: var(--sip-danger, #B82D00); }

/* a coluna da foto: sÃ³ a partir de 768 px de largura */
.sip__hero-col { position: relative; display: none; flex: 1 1 0%; min-width: 0; padding: 16px; }
@container (min-width: 768px) { .sip__hero-col { display: block; } }
.sip-hero { position: absolute; inset: 16px; border-radius: 24px; background-position: center; background-size: cover; background-repeat: no-repeat; }
.sip-hero--content { overflow: hidden; background: #0a0a0a; }
.sip-hero--content > .g3d-demo { height: 100%; }
.urbs-globe-status { display: grid; place-items: center; min-height: 100%; margin: 0; padding: 24px; color: #f2efe8; text-align: center; }

.sip-testimonials { position: absolute; bottom: 32px; left: 50%; display: flex; justify-content: center; gap: 16px; width: 100%; padding: 0 32px; translate: -50% 0; }
.sip-testimonials__more { display: none; }
@container (min-width: 1280px) { .sip-testimonials__more--xl { display: flex; } }
@container (min-width: 1536px) { .sip-testimonials__more--2xl { display: flex; } }

/* o depoimento: vidro fosco por cima da foto */
.sip-testimonial {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 256px;
  margin: 0;
  padding: 20px;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 24px;
  background: var(--sip-card);
  -webkit-backdrop-filter: blur(24px);
  backdrop-filter: blur(24px);
  font-size: 14px;
  line-height: 1.375;
}
.sip-testimonial__avatar { display: block; flex-shrink: 0; width: 40px; height: 40px; border-radius: 16px; object-fit: cover; }
.sip-testimonial__body { min-width: 0; }
.sip-testimonial__name { margin: 0; font-weight: 500; color: var(--sip-fg); }
.sip-testimonial__handle { margin: 0; color: var(--sip-muted); }
.sip-testimonial__text { margin: 4px 0 0; padding: 0; border: 0; font: inherit; color: color-mix(in srgb, var(--sip-fg) 80%, transparent); }

/* a entrada: cada peÃ§a sobe e sai do desfoque, na ordem do --sip-delay; a foto vem da direita */
.sip-in { opacity: 0; filter: blur(4px); transform: translateY(10px); animation: sip-fade-slide-in .6s ease-out var(--sip-delay, 0ms) forwards; }
.sip-in-right { opacity: 0; filter: blur(4px); transform: translateX(32px); animation: sip-slide-right-in .8s ease-out var(--sip-delay, 0ms) forwards; }
.sip-in-up { opacity: 0; filter: blur(4px); transform: translateY(20px) scale(.95); animation: sip-testimonial-in .6s ease-out var(--sip-delay, 0ms) forwards; }
@keyframes sip-fade-slide-in { to { opacity: 1; filter: none; transform: none; } }
@keyframes sip-slide-right-in { to { opacity: 1; filter: none; transform: none; } }
@keyframes sip-testimonial-in { to { opacity: 1; filter: none; transform: none; } }

@media (prefers-reduced-motion: reduce) {
  .sip-in, .sip-in-right, .sip-in-up { opacity: 1; filter: none; transform: none; animation: none; }
  .sip *, .sip *::before { transition-duration: .01ms !important; }
}
`
