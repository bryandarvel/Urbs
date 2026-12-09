import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

export function Dialogo({ titulo, fechar, children, folha = false, className, retornarFoco }: {
  titulo: string;
  fechar: () => void;
  children: ReactNode;
  folha?: boolean;
  className?: string;
  retornarFoco?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const dialogo = ref.current;
    const origem = retornarFoco?.current ?? document.activeElement;
    dialogo?.showModal();
    return () => {
      dialogo?.close();
      if (origem instanceof HTMLElement && origem.isConnected) origem.focus();
    };
  }, [retornarFoco]);

  return (
    <dialog
      ref={ref}
      className={["dialogo", folha && "dialogo--folha", className].filter(Boolean).join(" ")}
      aria-labelledby={tituloId}
      onCancel={(evento) => { evento.preventDefault(); evento.stopPropagation(); fechar(); }}
      onClick={(evento) => { if (evento.target === evento.currentTarget) fechar(); }}
      onKeyDown={(evento) => {
        const dialogo = evento.currentTarget;
        if (evento.key !== "Tab" || !(evento.target instanceof HTMLElement) || evento.target.closest("dialog") !== dialogo) return;
        const focaveis = [...dialogo.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [tabindex]")]
          .filter((elemento) => elemento.closest("dialog") === dialogo
            && elemento.tabIndex >= 0 && !elemento.matches(":disabled") && elemento.getClientRects().length);
        const primeiro = focaveis[0];
        const ultimo = focaveis.at(-1);
        if (evento.shiftKey ? evento.target === primeiro : evento.target === ultimo) {
          evento.preventDefault();
          (evento.shiftKey ? ultimo : primeiro)?.focus();
        }
      }}
    >
      <div className="dialogo-conteudo">
        <header className="dialogo-topo">
          <h2 id={tituloId}>{titulo}</h2>
          <button className="botao-secundario" type="button" onClick={fechar} autoFocus>Fechar</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
