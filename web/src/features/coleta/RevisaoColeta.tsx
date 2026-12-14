import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { formatarHorario } from "../../shared/horario";
import { Dialogo } from "../../shared/ui/Dialogo";
import { PastaArquivos } from "../../shared/ui/PastaArquivos";
import type { CapturaPendente } from "./filaCapturas";
import { IconeColeta } from "./IconeColeta";

function useUrlFoto(imagem: Blob) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objeto = URL.createObjectURL(imagem);
    setUrl(objeto);
    return () => URL.revokeObjectURL(objeto);
  }, [imagem]);
  return url;
}

function MiniaturaPasta({ imagem, nova }: { imagem: Blob; nova: boolean }) {
  const url = useUrlFoto(imagem);
  return url ? <img src={url} alt="" className={nova ? "campo-pasta__foto-nova" : undefined} /> : null;
}

export function PastaCapturas({ pendentes, ultimaSalva, botaoRef, abrir }: {
  pendentes: CapturaPendente[];
  ultimaSalva: string | null;
  botaoRef: RefObject<HTMLButtonElement | null>;
  abrir: () => void;
}) {
  return (
    <button className="campo-pasta" type="button" ref={botaoRef} aria-haspopup="dialog" onClick={abrir}>
      <span className="campo-pasta__miniaturas" aria-hidden="true">
        {pendentes.slice(-3).map((captura) => (
          <MiniaturaPasta key={captura.chaveEnvio} imagem={captura.imagem} nova={captura.chaveEnvio === ultimaSalva} />
        ))}
        <span className="campo-pasta__frente"><IconeColeta nome="foto" /></span>
      </span>
      <span className="campo-pasta__texto">
        <strong>Capturas para enviar · {pendentes.length}</strong>
        <span>{pendentes.length ? "Revisar fotos e localização" : "As fotos salvas ficam aqui."}</span>
      </span>
      <IconeColeta nome="avancar" />
    </button>
  );
}

export function RevisaoColeta({ pendentes, ocupada, podeEnviar, fechar, pasta, remover, enviar, status }: {
  pendentes: CapturaPendente[];
  ocupada: boolean;
  podeEnviar: boolean;
  fechar: () => void;
  pasta: RefObject<HTMLButtonElement | null>;
  remover: (captura: CapturaPendente) => Promise<void>;
  enviar: () => void;
  status: ReactNode;
}) {
  const [aberta, setAberta] = useState(false);
  return (
    <Dialogo className="campo-dialogo-revisao" titulo={`Capturas para enviar · ${pendentes.length}`} fechar={fechar} folha retornarFoco={pasta}>
      <div className="campo-revisao-lista">
        <PastaArquivos titulo="Fotos neste aparelho"
          resumo={pendentes.length === 1 ? "1 foto aguardando envio" : `${pendentes.length} fotos aguardando envio`}
          aberta={aberta} alternar={() => setAberta((valor) => !valor)}
          arquivos={pendentes.slice(-3).map(({ chaveEnvio, imagem }) => ({
            id: chaveEnvio,
            previa: <MiniaturaPasta imagem={imagem} nova={false} />,
          }))}>
          {pendentes.length ? <ul>
            {pendentes.map((captura) => <LinhaPendente key={captura.chaveEnvio} captura={captura} bloquear={ocupada} remover={remover} />)}
          </ul> : <p>Nenhuma captura pendente.</p>}
        </PastaArquivos>
      </div>
      <footer className="campo-revisao-acoes">
        {status}
        <button className="botao" type="button" aria-disabled={!podeEnviar} onClick={() => { if (podeEnviar) enviar(); }}>
          Confirmar envio
        </button>
      </footer>
    </Dialogo>
  );
}

function LinhaPendente({ captura, bloquear, remover }: {
  captura: CapturaPendente;
  bloquear: boolean;
  remover: (captura: CapturaPendente) => Promise<void>;
}) {
  const url = useUrlFoto(captura.imagem);
  const [ampliada, setAmpliada] = useState(false);
  const horario = formatarHorario(captura.capturadoEm);
  return <li className="campo-registro campo-pendente">
    {url && <button className="campo-pendente__miniatura" type="button" aria-label={`Ampliar foto de ${horario}`} onClick={() => setAmpliada(true)}>
      <img src={url} alt="" />
    </button>}
    <div className="campo-registro__dados">
      <time dateTime={captura.capturadoEm}>{horario}</time>
      <span>{captura.latitude.toFixed(5)}, {captura.longitude.toFixed(5)}</span>
      <small>Precisão estimada de {Math.round(captura.precisaoMetros)} m</small>
    </div>
    <button className="botao-secundario" type="button" aria-disabled={bloquear} aria-label={`Remover foto de ${horario}`} onClick={async (evento) => {
      if (bloquear) return;
      const botao = evento.currentTarget;
      const dialogo = botao.closest("dialog");
      await remover(captura);
      requestAnimationFrame(() => {
        if (!botao.isConnected && dialogo?.open && dialogo.isConnected && document.activeElement === document.body) {
          dialogo.querySelector<HTMLButtonElement>(".dialogo-topo button")?.focus();
        }
      });
    }}>Remover</button>
    {ampliada && url && <Dialogo titulo="Prévia da captura" fechar={() => setAmpliada(false)}>
      <img className="dialogo-foto" src={url} alt={`Foto de campo de ${horario}`} />
    </Dialogo>}
  </li>;
}
