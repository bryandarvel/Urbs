import { useEffect, useRef, useState } from "react";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { formatarHorario, horarioComFuso } from "../../shared/horario";
import { Dialogo } from "../../shared/ui/Dialogo";
import { Estado } from "../../shared/ui/Estado";
import { ListaCapturasRecentes, useCapturasRecentes } from "./CapturasRecentes";
import { IconeColeta } from "./IconeColeta";
import { filaCapturas, type CapturaPendente } from "./filaCapturas";
import { PastaCapturas, RevisaoColeta } from "./RevisaoColeta";
import { SegurarParaEnviar } from "./SegurarParaEnviar";
import "./coleta.css";

const MAX_FOTO_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 24_000_000;
const PRAZO_LOCALIZACAO_MS = 15_000;
const IDADE_MAXIMA_LOCALIZACAO_MS = 5_000;

type Foto = { url: string; capturadoEm: string };
type Operacao = "camera" | "foto" | "gps" | "salvar" | "remover" | "envio";
type Modal = "foto" | "refazer" | "pendentes";

function focar(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function leituraRecente(posicao: GeolocationPosition | null, agora: number) {
  if (!posicao) return false;
  const idade = agora - posicao.timestamp;
  return idade >= 0 && idade <= IDADE_MAXIMA_LOCALIZACAO_MS;
}

async function localizarNoDisparo(disparo: Date, posicaoCamera: GeolocationPosition | null) {
  if (posicaoCamera && leituraRecente(posicaoCamera, disparo.getTime())) {
    return posicaoCamera.coords;
  }

  if (!navigator.geolocation) {
    throw new Error("O navegador não oferece localização. Abra o Urbs em um celular com GPS.");
  }

  const posicao = await new Promise<GeolocationPosition>((resolver, rejeitar) => {
    navigator.geolocation.getCurrentPosition(resolver, rejeitar, {
      enableHighAccuracy: true, timeout: PRAZO_LOCALIZACAO_MS, maximumAge: IDADE_MAXIMA_LOCALIZACAO_MS,
    });
  }).catch((falha: GeolocationPositionError) => {
    throw new Error(falha.code === 1
      ? "O acesso à localização foi bloqueado. Libere a permissão no navegador e refaça a foto no local."
      : falha.code === 3
        ? "O GPS demorou a responder. Aguarde um sinal melhor e refaça a foto no local."
        : "Não foi possível obter a localização. Ative o GPS e refaça a foto no local.");
  });

  const intervalo = posicao.timestamp - disparo.getTime();
  if (
    !Number.isFinite(intervalo)
    || intervalo < -IDADE_MAXIMA_LOCALIZACAO_MS
    || intervalo > PRAZO_LOCALIZACAO_MS
  ) {
    const diferenca = Number.isFinite(intervalo)
      ? ` O GPS registrou a posição ${(Math.abs(intervalo) / 1000).toFixed(1).replace(".", ",")} s ${intervalo < 0 ? "antes" : "depois"} do disparo.`
      : " O GPS enviou um horário inválido.";
    throw new Error(`A localização ficou fora do horário da foto.${diferenca} Refaça a captura no local.`);
  }
  return posicao.coords;
}

export function ColetaPage() {
  const { id, accessToken, expirar } = useSessao();
  return id ? <ColetaConta key={id} conta={id} token={accessToken} expirar={expirar} /> : null;
}

function ColetaConta({ conta, token, expirar }: { conta: string; token: string | null; expirar: () => void }) {
  const { recentes, registrar } = useCapturasRecentes();
  const videoRef = useRef<HTMLVideoElement>(null);
  const pastaRef = useRef<HTMLButtonElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const urls = useRef(new Set<string>());
  const ocupada = useRef(false);
  const ativa = useRef(false);
  const [cameraLigada, setCameraLigada] = useState(false);
  const posicaoCamera = useRef<GeolocationPosition | null>(null);
  const [gpsPronto, setGpsPronto] = useState(false);
  const [foto, setFoto] = useState<Foto | null>(null);
  const [coords, setCoords] = useState<GeolocationCoordinates | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [operacao, setOperacao] = useState<Operacao | null>(null);
  const [rascunho, setRascunho] = useState<CapturaPendente | null>(null);
  const [ultimaSalva, setUltimaSalva] = useState<string | null>(null);
  const [pendentes, setPendentes] = useState<CapturaPendente[] | null>(null);
  const [erroFila, setErroFila] = useState(false);
  const [recarregar, setRecarregar] = useState(0);
  const [progresso, setProgresso] = useState({ enviados: 0, total: 0 });
  const [aviso, setAviso] = useState("");
  const [erroEnvio, setErroEnvio] = useState("");
  const [sucessoEnvio, setSucessoEnvio] = useState("");
  const [erroRemocao, setErroRemocao] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);

  useEffect(() => {
    ativa.current = true;
    const imagens = urls.current;
    return () => {
      ativa.current = false;
      streamRef.current?.getTracks().forEach((trilha) => trilha.stop());
      streamRef.current = null;
      imagens.forEach((url) => URL.revokeObjectURL(url));
      imagens.clear();
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    setErroFila(false);
    void filaCapturas.listar(conta).then((lista) => {
      if (vigente) setPendentes(lista);
    }, () => {
      if (vigente) setErroFila(true);
    });
    return () => { vigente = false; };
  }, [conta, recarregar]);

  useEffect(() => {
    const gps = navigator.geolocation;
    if (!cameraLigada || !gps) return;
    let vigente = true;
    const id = gps.watchPosition((posicao) => {
      if (vigente && leituraRecente(posicao, Date.now())) {
        posicaoCamera.current = posicao;
        setGpsPronto(true);
      }
    }, () => {
      if (vigente) {
        posicaoCamera.current = null;
        setGpsPronto(false);
      }
    }, {
      enableHighAccuracy: true,
      maximumAge: IDADE_MAXIMA_LOCALIZACAO_MS,
    });
    const relogio = window.setInterval(() => {
      setGpsPronto(leituraRecente(posicaoCamera.current, Date.now()));
    }, 1000);
    return () => {
      vigente = false;
      gps.clearWatch(id);
      window.clearInterval(relogio);
      posicaoCamera.current = null;
    };
  }, [cameraLigada]);

  function iniciar(proxima: Operacao) {
    if (ocupada.current) return false;
    ocupada.current = true;
    setOperacao(proxima);
    setErro(null);
    setAviso("");
    return true;
  }

  function finalizar() {
    ocupada.current = false;
    if (ativa.current) setOperacao(null);
  }

  function pararCamera() {
    streamRef.current?.getTracks().forEach((trilha) => trilha.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraLigada(false);
    setGpsPronto(false);
  }

  async function abrirCamera() {
    if (!iniciar("camera")) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErro(window.isSecureContext
          ? "O navegador não oferece acesso à câmera. Abra o Urbs em um celular com câmera."
          : "Abra o Urbs por HTTPS para usar a câmera.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (!ativa.current || !videoRef.current) {
        stream.getTracks().forEach((trilha) => trilha.stop());
        return;
      }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      if (ativa.current) {
        setCameraLigada(true);
        focar("disparar-camera");
      }
    } catch (falha) {
      if (ativa.current) {
        pararCamera();
        const nome = falha instanceof DOMException ? falha.name : "";
        setErro(nome === "NotAllowedError"
          ? "O acesso à câmera foi bloqueado. Libere a permissão no navegador e tente novamente."
          : nome === "NotFoundError"
            ? "Nenhuma câmera encontrada. Abra o Urbs em um aparelho com câmera."
            : "Não foi possível abrir a câmera. Feche outros aplicativos que usam a câmera e tente novamente.");
      }
    } finally {
      finalizar();
    }
  }

  async function fotografar() {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setErro("A câmera ainda está preparando a imagem. Tente novamente.");
      return;
    }
    if (!iniciar("foto")) return;
    const disparo = new Date();
    const localizacao = localizarNoDisparo(disparo, posicaoCamera.current).then(
      (coordenadas) => ({ coordenadas }),
      (falha: Error) => ({ mensagem: falha.message }),
    );
    try {
      const blob = await imagemComLimite(video, video.videoWidth, video.videoHeight);
      if (!ativa.current) return;
      const url = URL.createObjectURL(blob);
      urls.current.add(url);
      pararCamera();
      setFoto({ url, capturadoEm: horarioComFuso(disparo) });
      focar("conferir-captura");
      setOperacao("gps");
      const resultado = await localizacao;
      if (!ativa.current) return;
      if ("mensagem" in resultado) {
        setErro(resultado.mensagem);
        return;
      }
      const { latitude, longitude, accuracy } = resultado.coordenadas;
      if (!Number.isFinite(latitude) || Math.abs(latitude) > 90
        || !Number.isFinite(longitude) || Math.abs(longitude) > 180
        || !Number.isFinite(accuracy) || accuracy < 0) {
        setErro("O GPS retornou dados inválidos. Refaça a captura no local.");
        return;
      }
      setCoords(resultado.coordenadas);
      const captura = {
        chaveEnvio: crypto.randomUUID(),
        imagem: blob,
        latitude,
        longitude,
        precisaoMetros: accuracy,
        capturadoEm: horarioComFuso(disparo),
      };
      setRascunho(captura);
      setOperacao("salvar");
      await guardar(captura, url);
    } catch (falha) {
      if (ativa.current) setErro(falha instanceof Error ? falha.message : "Não foi possível preparar a foto.");
    } finally {
      finalizar();
    }
  }

  function limparFoto(url?: string) {
    if (url) {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }
    setModal(null);
    setFoto(null);
    setCoords(null);
    setRascunho(null);
    setErro(null);
    focar("abrir-camera");
  }

  async function guardar(captura: CapturaPendente, url: string) {
    try {
      await filaCapturas.guardar(conta, captura);
      if (!ativa.current) return;
      setPendentes((lista) => [...(lista ?? []), captura]);
      setUltimaSalva(captura.chaveEnvio);
      setSucessoEnvio("");
      limparFoto(url);
      setAviso("Salva no aparelho.");
    } catch {
      if (ativa.current) setErro("Não foi possível salvar no aparelho. Libere espaço e tente guardar de novo.");
    }
  }

  async function remover(captura: CapturaPendente) {
    if (!iniciar("remover")) return;
    setErroRemocao("");
    try {
      await filaCapturas.remover(conta, captura.chaveEnvio);
      if (!ativa.current) return;
      tirarDaLista(captura);
      setAviso("Captura removida do aparelho.");
    } catch {
      if (ativa.current) setErroRemocao("Não foi possível remover a captura. Tente novamente.");
    } finally {
      finalizar();
    }
  }

  function tirarDaLista(captura: CapturaPendente) {
    setPendentes((lista) => lista?.filter((item) => item.chaveEnvio !== captura.chaveEnvio) ?? null);
  }

  async function enviar() {
    if (!pendentes?.length || !token || !iniciar("envio")) return;
    setErroEnvio("");
    setErroRemocao("");
    setSucessoEnvio("");
    const total = pendentes.length;
    let enviados = 0;
    let motivo = "";
    let confirmadosNoAparelho = 0;
    setProgresso({ enviados, total });
    try {
      for (const captura of pendentes) {
        if (!ativa.current) return;
        if (!navigator.onLine) {
          motivo = "Sem conexão. Reconecte-se para tentar novamente.";
          break;
        }
        let capturaId: string;
        try {
          ({ capturaId } = await api.enviarCaptura(captura, token));
        } catch (falha: unknown) {
          if (!ativa.current) return;
          if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
            expirar();
            return;
          }
          if (ehErroApi(falha) && falha.tipo === "acesso_negado") {
            motivo = "Esta conta não pode enviar capturas. Peça à equipe para conferir o seu acesso.";
            break;
          }
          motivo = ehErroApi(falha) && "mensagem" in falha
            ? falha.mensagem : "O envio ficou sem confirmação. Tente novamente.";
          continue;
        }
        enviados++;
        if (ativa.current) setProgresso({ enviados, total });
        try {
          await filaCapturas.remover(conta, captura.chaveEnvio);
          if (ativa.current) tirarDaLista(captura);
        } catch {
          confirmadosNoAparelho++;
          motivo = "Não foi possível atualizar a fila local. Tente novamente para sincronizar.";
        }
        if (!ativa.current) return;
        registrar(capturaId, captura.imagem, captura.capturadoEm);
      }
      if (!ativa.current) return;
      const restantes = total - enviados + confirmadosNoAparelho;
      if (restantes) setErroEnvio(`${enviados} de ${total} confirmadas. ${restantes} na fila. ${motivo}`);
      else setSucessoEnvio(dadosSimulados
        ? `Envio simulado confirmado para ${enviados} ${enviados === 1 ? "captura" : "capturas"}.`
        : enviados === 1 ? "Captura recebida pelo servidor." : `${enviados} capturas recebidas pelo servidor.`);
    } finally {
      finalizar();
    }
  }

  const ocupando = operacao !== null;
  const enviando = operacao === "envio";
  const podeEnviar = Boolean(pendentes?.length && token && !ocupando);
  const status = operacao === "gps" ? "Obtendo localização…"
    : operacao === "salvar" ? "Salvando no aparelho…"
    : operacao === "camera" ? "Abrindo câmera…" : operacao === "foto" ? "Preparando foto…" : "";
  const retornoEnvio = enviando ? (
    <div className="campo-progresso">
      <span role="status" aria-atomic="true">Enviando {progresso.enviados} de {progresso.total}</span>
      <progress aria-label="Progresso do envio" max={progresso.total} value={progresso.enviados} />
    </div>
  ) : erroEnvio ? <Estado tipo="erro" titulo={erroEnvio} />
    : sucessoEnvio ? <Estado tipo="sucesso" titulo={sucessoEnvio}
      detalhe={dadosSimulados ? undefined : "A análise começa automaticamente."} /> : null;

  return (
    <section className="coleta-campo" aria-labelledby="coleta-titulo">
      <header className="campo-cabecalho">
        {dadosSimulados && <span className="campo-demo">Dados simulados</span>}
        <h1 id="coleta-titulo">Coleta em campo</h1>
        <p>Fotografe no local. Envie as capturas quando terminar.</p>
      </header>

      <div className="campo-layout">
        <div className="campo-fluxo">
          {!foto && (
            <>
              <div className={`campo-visor${cameraLigada ? " campo-visor--ativo" : ""}`}>
                <video ref={videoRef} playsInline muted autoPlay aria-label="Prévia da câmera" hidden={!cameraLigada} />
                <div className="campo-enquadramento" aria-hidden="true">
                  <i /><i /><i /><i />
                </div>
                {!cameraLigada && <button className="campo-abrir" id="abrir-camera" type="button" onClick={() => void abrirCamera()} disabled={ocupando || !pendentes}>
                  <IconeColeta nome="camera" /> Toque para fotografar
                </button>}
              </div>
              {!cameraLigada && (
                <div className="campo-local">
                  <IconeColeta nome="local" />
                  <div><strong>Localização ainda não registrada</strong><span>O GPS será consultado ao abrir a câmera.</span></div>
                </div>
              )}
              {cameraLigada && (
                <div className="campo-local" role="status">
                  <IconeColeta nome="local" />
                  <div><strong>{gpsPronto ? "Localização pronta" : "Buscando localização…"}</strong>
                    <span>Fique no mesmo ponto até registrar a foto.</span>
                  </div>
                </div>
              )}
              {erro && <Estado tipo="erro" titulo={erro} />}
              <div className="campo-acoes">
                {cameraLigada && (
                  <button className="botao campo-disparo" id="disparar-camera" type="button" onClick={() => void fotografar()} disabled={ocupando}>
                    <IconeColeta nome="camera" /> Tirar foto
                  </button>
                )}
                {cameraLigada && (
                  <button className="botao-secundario" type="button" disabled={ocupando} onClick={() => {
                    pararCamera();
                    setErro(null);
                    focar("abrir-camera");
                  }}>Fechar câmera</button>
                )}
              </div>
            </>
          )}

          {foto && (
            <>
              <h2 className="campo-conferencia" id="conferir-captura" tabIndex={-1}>Conferir captura</h2>
              <button className="campo-foto" type="button" onClick={() => setModal("foto")} aria-label="Ampliar foto">
                <img src={foto.url} alt="" />
                <span>Ampliar foto</span>
              </button>
              <div className="campo-local">
                <IconeColeta nome="local" />
                <div>
                  <strong>{coords ? "Localização registrada" : operacao === "gps" ? "Buscando localização" : "Localização ainda não registrada"}</strong>
                  {operacao === "gps" && <span>Permaneça no local até o GPS responder.</span>}
                  {coords && <span>{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</span>}
                  {coords && <span>Precisão estimada de {Math.round(coords.accuracy)} m</span>}
                  <time dateTime={foto.capturadoEm}>{formatarHorario(foto.capturadoEm)}</time>
                </div>
              </div>
              {erro && <Estado tipo="erro" titulo={erro} />}
              <div className="campo-acoes campo-acoes--conferencia">
                {rascunho && !ocupando && (
                  <button className="botao" type="button" onClick={() => {
                    if (iniciar("salvar")) void guardar(rascunho, foto.url).finally(finalizar);
                  }}>Tentar salvar novamente</button>
                )}
                {!ocupando && <button className="botao-secundario" type="button" onClick={() => setModal("refazer")}>Refazer foto</button>}
              </div>
            </>
          )}

          <div className="campo-atividade" data-local={Boolean(aviso) || undefined} role="status" aria-atomic="true">
            {status && <><span className="estado-spinner" aria-hidden="true" />{status}</>}{aviso}
          </div>
        </div>

        <div>
          <section className="campo-pendentes" aria-label="Fila de envio">
            {erroFila ? <>
              <Estado tipo="erro" titulo="Não foi possível abrir a fila no aparelho." />
              <button className="botao-secundario" type="button" onClick={() => setRecarregar((valor) => valor + 1)}>Tentar abrir a fila novamente</button>
            </> : !pendentes ? <p role="status">Abrindo fila…</p> : (
              <PastaCapturas pendentes={pendentes} ultimaSalva={ultimaSalva} botaoRef={pastaRef} abrir={() => {
                setErroRemocao("");
                setModal("pendentes");
              }} />
            )}
            {modal !== "pendentes" && retornoEnvio}
            {!enviando && !!pendentes?.length && <>
              <SegurarParaEnviar total={pendentes.length} bloqueado={!podeEnviar || modal !== null}
                enviar={() => void enviar()} abrirRevisao={() => setModal("pendentes")} />
              <p id="campo-ajuda-envio" className="campo-ajuda-envio">Você também pode confirmar na revisão.</p>
            </>}
          </section>
          <ListaCapturasRecentes recentes={recentes} />
        </div>
      </div>

      {modal === "foto" && foto && <Dialogo titulo="Prévia da captura" fechar={() => setModal(null)}>
        <img className="dialogo-foto" src={foto.url} alt={`Foto de campo de ${formatarHorario(foto.capturadoEm)}`} />
      </Dialogo>}
      {modal === "refazer" && <Dialogo titulo="Refazer foto?" fechar={() => setModal(null)} folha>
        <p>A foto atual será descartada.</p>
        <button className="botao botao--perigo" type="button" onClick={() => limparFoto(foto?.url)}>Descartar foto</button>
      </Dialogo>}
      {modal === "pendentes" && pendentes && <RevisaoColeta
        pendentes={pendentes} ocupada={ocupando} podeEnviar={podeEnviar} fechar={() => setModal(null)} pasta={pastaRef}
        remover={remover} enviar={() => void enviar()} status={<>
          {erroRemocao && <Estado tipo="erro" titulo={erroRemocao} />}
          {retornoEnvio}
        </>}
      />}
    </section>
  );
}

async function imagemComLimite(imagem: CanvasImageSource, largura: number, altura: number): Promise<Blob> {
  const escala = Math.min(1, Math.sqrt(MAX_PIXELS / (largura * altura)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(largura * escala));
  canvas.height = Math.max(1, Math.floor(altura * escala));
  const contexto = canvas.getContext("2d", { alpha: false });
  if (!contexto) throw new Error("Não foi possível ler a imagem. Tente de novo.");
  contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);

  let saida = canvas;
  let qualidade = 0.86;
  while (true) {
    const blob = await new Promise<Blob | null>((resolver) => saida.toBlob(resolver, "image/jpeg", qualidade));
    if (!blob) throw new Error("Não foi possível guardar a foto. Tente de novo.");
    if (blob.size <= MAX_FOTO_BYTES) return blob;
    if (qualidade > 0.56) {
      qualidade -= 0.1;
      continue;
    }
    if (Math.max(saida.width, saida.height) <= 640) {
      throw new Error("A foto excede 8 MiB. Refaça a captura.");
    }
    const menor = document.createElement("canvas");
    menor.width = Math.max(1, Math.floor(saida.width * 0.8));
    menor.height = Math.max(1, Math.floor(saida.height * 0.8));
    const redimensionar = menor.getContext("2d", { alpha: false });
    if (!redimensionar) throw new Error("Não foi possível reduzir a foto. Tente de novo.");
    redimensionar.drawImage(canvas, 0, 0, menor.width, menor.height);
    saida = menor;
    qualidade = 0.76;
  }
}
