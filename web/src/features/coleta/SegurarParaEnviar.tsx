import { useEffect, useRef, useState, type PointerEvent } from "react";

const DURACAO_PRESSIONAR = 900;

export function SegurarParaEnviar({ total, bloqueado, enviar, abrirRevisao }: {
  total: number;
  bloqueado: boolean;
  enviar: () => void;
  abrirRevisao: () => void;
}) {
  const gesto = useRef<{ id: number; timer: number } | null>(null);
  const [pressionando, setPressionando] = useState(false);

  function cancelar() {
    if (!gesto.current) return;
    window.clearTimeout(gesto.current.timer);
    gesto.current = null;
    setPressionando(false);
  }

  useEffect(() => {
    window.addEventListener("blur", cancelar);
    document.addEventListener("visibilitychange", cancelar);
    return () => {
      if (gesto.current) window.clearTimeout(gesto.current.timer);
      gesto.current = null;
      window.removeEventListener("blur", cancelar);
      document.removeEventListener("visibilitychange", cancelar);
    };
  }, []);

  useEffect(() => {
    if (bloqueado) cancelar();
  }, [bloqueado]);

  function pressionar(evento: PointerEvent<HTMLButtonElement>) {
    if (bloqueado || gesto.current || !evento.isPrimary || evento.button !== 0) return;
    const id = evento.pointerId;
    evento.currentTarget.setPointerCapture(id);
    setPressionando(true);
    const timer = window.setTimeout(() => {
      if (gesto.current?.id !== id) return;
      gesto.current = null;
      setPressionando(false);
      enviar();
    }, DURACAO_PRESSIONAR);
    gesto.current = { id, timer };
  }

  function cancelarPonteiro(evento: PointerEvent<HTMLButtonElement>) {
    if (evento.pointerId === gesto.current?.id) cancelar();
  }

  function conferirLimites(evento: PointerEvent<HTMLButtonElement>) {
    if (evento.pointerId !== gesto.current?.id) return;
    const { left, right, top, bottom } = evento.currentTarget.getBoundingClientRect();
    if (evento.clientX < left || evento.clientX > right || evento.clientY < top || evento.clientY > bottom) cancelar();
  }

  const rotulo = `Segure para enviar ${total} ${total === 1 ? "captura" : "capturas"}`;
  return (
    <button
      className="campo-segurar"
      type="button"
      disabled={bloqueado}
      aria-label={rotulo}
      aria-describedby="campo-ajuda-envio"
      data-pressionando={pressionando || undefined}
      style={{ animationDuration: `${DURACAO_PRESSIONAR}ms` }}
      onPointerDown={pressionar}
      onPointerMove={conferirLimites}
      onPointerUp={cancelarPonteiro}
      onPointerCancel={cancelarPonteiro}
      onLostPointerCapture={cancelarPonteiro}
      onContextMenu={(evento) => evento.preventDefault()}
      onKeyDown={(evento) => { if (evento.key === "Escape") cancelar(); }}
      onClick={(evento) => { if (evento.detail === 0) abrirRevisao(); }}
    >
      <span className="campo-segurar__segmentos" aria-hidden="true"><i /></span>
      <span className="campo-segurar__rotulo" aria-hidden="true">{pressionando ? "Continue segurando…" : rotulo}</span>
    </button>
  );
}
