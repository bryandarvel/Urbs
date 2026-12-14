import type { CSSProperties } from "react";

export function Palavras({ texto }: { texto: string }) {
  return texto.split(/(\s+)/).map((trecho, indice) =>
    /^\s+$/.test(trecho) ? trecho : (
      <span key={indice} style={{ "--ordem": Math.floor(indice / 2) } as CSSProperties}>
        {trecho}
      </span>
    ));
}
