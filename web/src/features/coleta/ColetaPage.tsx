import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { formatarHorario, horarioComFuso } from "../../shared/horario";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";

const MAX_FOTO_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 24_000_000;

type Previa = {
  blob: Blob;
  url: string;
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  capturadoEm: string;
};

export function ColetaPage() {
  const { accessToken, expirar } = useSessao();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previaUrlRef = useRef<string | null>(null);
  const [cameraLigada, setCameraLigada] = useState(false);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [capturaId, setCapturaId] = useState<string | null>(null);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((trilha) => trilha.stop());
    streamRef.current = null;
    if (previaUrlRef.current) URL.revokeObjectURL(previaUrlRef.current);
  }, []);

  function limparPrevia() {
    if (previaUrlRef.current) URL.revokeObjectURL(previaUrlRef.current);
    previaUrlRef.current = null;
    setPrevia(null);
  }

  function pararCamera() {
    streamRef.current?.getTracks().forEach((trilha) => trilha.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraLigada(false);
  }

  async function abrirCamera() {
    setAviso(null);
    setCapturaId(null);
    limparPrevia();
    pararCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setAviso("Este navegador não disponibiliza a câmera. Abra a demo em HTTPS em um navegador compatível.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraLigada(true);
    } catch {
      pararCamera();
      setAviso("A câmera não foi autorizada ou falhou. Libere o acesso à câmera e tente de novo.");
    }
  }

  async function fotografar() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setAviso("A câmera ainda não entregou uma imagem. Espere um instante e tente de novo.");
      return;
    }

    let blob: Blob;
    const capturadoEm = horarioComFuso();
    try {
      blob = await imagemComLimite(video);
    } catch (falha) {
      setAviso(falha instanceof Error ? falha.message : "Não foi possível guardar a foto. Tente de novo.");
      return;
    }

    try {
      const posicao = await new Promise<GeolocationPosition>((ok, falha) => {
        navigator.geolocation.getCurrentPosition(ok, falha, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });
      const url = URL.createObjectURL(blob);
      previaUrlRef.current = url;
      setPrevia({
        blob,
        url,
        latitude: posicao.coords.latitude,
        longitude: posicao.coords.longitude,
        precisaoMetros: posicao.coords.accuracy,
        capturadoEm,
      });
      setAviso(null);
      pararCamera();
    } catch {
      setAviso("A localização não foi autorizada ou o GPS falhou. Libere o acesso à localização e tente de novo.");
    }
  }

  function refazer() {
    limparPrevia();
    void abrirCamera();
  }

  async function enviar() {
    if (!previa || !accessToken) return;
    setEnviando(true);
    setAviso(null);
    try {
      const resposta = await api.enviarCaptura({
        imagem: previa.blob,
        latitude: previa.latitude,
        longitude: previa.longitude,
        precisaoMetros: previa.precisaoMetros,
        capturadoEm: previa.capturadoEm,
      }, accessToken);
      setCapturaId(resposta.capturaId);
    } catch (falha: unknown) {
      if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
        expirar();
        return;
      }
      if (ehErroApi(falha) && falha.tipo === "acesso_negado") {
        setAviso("Esta conta não pode enviar capturas.");
        return;
      }
      setAviso(ehErroApi(falha) && "mensagem" in falha
        ? falha.mensagem
        : "O envio falhou. Sua foto continua aqui; tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  function novaColeta() {
    limparPrevia();
    setCapturaId(null);
    setAviso(null);
  }

  const registroIniciado = Boolean(previa || capturaId);
  const envioEmAndamento = Boolean(previa && !capturaId);

  return (
    <section className="coleta coleta-page">
      <header className="tela-cabecalho coleta-cabecalho">
        <p className="tela-eyebrow">Registro em campo</p>
        <h1>Registrar ocorrência</h1>
        <p>Fotografe o ponto, confira a prévia e envie com a localização do aparelho.</p>
      </header>
      {dadosSimulados ? <AvisoSimulado /> : null}
      <ol className="coleta-etapas" aria-label="Etapas da coleta">
        <li className={registroIniciado ? "coleta-etapa coleta-etapa--feita" : "coleta-etapa coleta-etapa--atual"} aria-current={!registroIniciado ? "step" : undefined}>
          <span>01</span><strong>Foto</strong>
        </li>
        <li className={registroIniciado ? "coleta-etapa coleta-etapa--feita" : "coleta-etapa"}>
          <span>02</span><strong>Localização</strong>
        </li>
        <li className={capturaId ? "coleta-etapa coleta-etapa--feita" : envioEmAndamento ? "coleta-etapa coleta-etapa--atual" : "coleta-etapa"} aria-current={envioEmAndamento ? "step" : undefined}>
          <span>03</span><strong>Envio</strong>
        </li>
      </ol>
      {aviso ? <Estado tipo="aviso" titulo={aviso} /> : null}
      {capturaId ? (
        <>
          <Estado tipo="sucesso" titulo={`Registro enviado. Código: ${capturaId}`} />
          <p><Link to={`/capturas/${encodeURIComponent(capturaId)}`}>Acompanhar a análise desta captura</Link></p>
        </>
      ) : null}

      {!capturaId && !previa ? (
        <div className="painel coleta-painel coleta-camera-painel">
          {!cameraLigada ? (
            <div className="coleta-camera-placeholder" aria-hidden="true">
              <UrbsLogo />
              <p>A prévia da câmera aparece aqui</p>
            </div>
          ) : null}
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-label="Prévia da câmera"
            style={{ display: cameraLigada ? "block" : "none" }}
          />
          <div className="acoes">
            {cameraLigada ? (
              <button className="botao" type="button" onClick={() => void fotografar()}>Tirar foto</button>
            ) : (
              <button className="botao" type="button" onClick={() => void abrirCamera()}>Abrir câmera</button>
            )}
          </div>
        </div>
      ) : null}

      {previa && !capturaId ? (
        <div className="painel coleta-painel coleta-previa-painel">
          <img src={previa.url} alt="Prévia da foto antes do envio" />
          <div className="coleta-resumo">
            <p>
              <strong>Localização</strong>
              <span>{previa.latitude.toFixed(5)}, {previa.longitude.toFixed(5)}</span>
            </p>
            <p>
              <strong>Precisão estimada</strong>
              <span>{Math.round(previa.precisaoMetros)} m</span>
            </p>
            <p>
              <strong>Horário da captura</strong>
              <span>{formatarHorario(previa.capturadoEm)}</span>
            </p>
          </div>
          <div className="acoes">
            <button className="botao" type="button" onClick={() => void enviar()} disabled={enviando}>
              {enviando ? "Enviando…" : "Enviar"}
            </button>
            <button className="botao-secundario" type="button" onClick={refazer} disabled={enviando}>
              Refazer foto
            </button>
            {aviso ? (
              <button className="botao-secundario" type="button" onClick={() => void enviar()} disabled={enviando}>
                Tentar de novo
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {capturaId ? <button className="botao" type="button" onClick={novaColeta}>Nova coleta</button> : null}
    </section>
  );
}

async function imagemComLimite(video: HTMLVideoElement): Promise<Blob> {
  const pixels = video.videoWidth * video.videoHeight;
  const escala = Math.min(1, Math.sqrt(MAX_PIXELS / pixels));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(video.videoWidth * escala));
  canvas.height = Math.max(1, Math.floor(video.videoHeight * escala));
  const contexto = canvas.getContext("2d");
  if (!contexto) throw new Error("Não foi possível ler a imagem da câmera. Tente de novo.");

  let qualidade = 0.86;
  while (true) {
    contexto.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, "image/jpeg", qualidade));
    if (!blob) throw new Error("Não foi possível guardar a foto. Tente de novo.");
    if (blob.size <= MAX_FOTO_BYTES) return blob;
    if (qualidade > 0.56) {
      qualidade -= 0.1;
      continue;
    }
    if (Math.max(canvas.width, canvas.height) <= 640) {
      throw new Error("A foto excede 8 MiB. Aproxime-se e tente novamente.");
    }
    canvas.width = Math.max(1, Math.floor(canvas.width * 0.8));
    canvas.height = Math.max(1, Math.floor(canvas.height * 0.8));
    qualidade = 0.76;
  }
}
