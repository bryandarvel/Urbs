import { useId, type ReactNode } from "react";
import "./pasta-arquivos.css";

export function PastaArquivos({ titulo, resumo, aviso, arquivos, aberta, alternar, children }: {
  titulo: string;
  resumo: string;
  aviso?: string;
  arquivos: { id: string; previa?: ReactNode }[];
  aberta: boolean;
  alternar: () => void;
  children: ReactNode;
}) {
  const painel = useId();
  return (
    <div className="pasta-arquivos">
      <button className="pasta-arquivos__gatilho" type="button" aria-expanded={aberta}
        aria-controls={painel} onClick={alternar}>
        <span className="pasta-arquivos__objeto" aria-hidden="true">
          <span className="pasta-arquivos__fundo" />
          <span className="pasta-arquivos__pilha">
            {arquivos.map(({ id, previa }) => (
              <span key={id} className="pasta-arquivos__arquivo">
                {previa ?? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                  <path d="M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h4" />
                </svg>}
              </span>
            ))}
          </span>
          <span className="pasta-arquivos__vidro" />
        </span>
        <span className="pasta-arquivos__texto">
          <strong>{titulo}</strong>
          <span>{resumo}</span>
          {aviso && <span className="pasta-arquivos__aviso">{aviso}</span>}
        </span>
        <svg className="pasta-arquivos__seta" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={painel} hidden={!aberta} className="pasta-arquivos__painel">{aberta && children}</div>
    </div>
  );
}
