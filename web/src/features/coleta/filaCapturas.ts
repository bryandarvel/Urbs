import type { UploadCaptura } from "../../shared/contracts/urbs";

export type CapturaPendente = UploadCaptura & { chaveEnvio: string };
type Registro = CapturaPendente & { conta: string };

const BANCO = "urbs-coleta";
const FILA = "pendentes";

function abrirFila(): Promise<IDBDatabase> {
  return new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => {
      const fila = pedido.result.createObjectStore(FILA, { keyPath: ["conta", "chaveEnvio"] });
      fila.createIndex("conta", "conta");
    };
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
  });
}

async function transacao<T>(modo: IDBTransactionMode, executar: (fila: IDBObjectStore) => IDBRequest<T>) {
  const banco = await abrirFila();
  try {
    return await new Promise<T>((resolver, rejeitar) => {
      const acesso = banco.transaction(FILA, modo);
      const pedido = executar(acesso.objectStore(FILA));
      acesso.oncomplete = () => resolver(pedido.result);
      acesso.onabort = () => rejeitar(acesso.error);
    });
  } finally {
    banco.close();
  }
}

export const filaCapturas = {
  async listar(conta: string): Promise<CapturaPendente[]> {
    const registros: Registro[] = await transacao("readonly", (fila) => fila.index("conta").getAll(conta));
    return registros.sort((a, b) => Date.parse(a.capturadoEm) - Date.parse(b.capturadoEm));
  },
  async guardar(conta: string, captura: CapturaPendente) {
    await transacao("readwrite", (fila) => fila.put({ ...captura, conta } satisfies Registro));
  },
  async remover(conta: string, chaveEnvio: string) {
    await transacao("readwrite", (fila) => fila.delete([conta, chaveEnvio]));
  },
};
