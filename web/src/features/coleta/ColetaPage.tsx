import { useEffect, useRef, useState } from "react";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { horarioComFuso } from "../../shared/horario";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";

type Previa = {
  blob: Blob;
  url: string;
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  capturadoEm: string;
};

export function ColetaPage() {
  const { expirar } = useSessao();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraLigada, setCameraLigada] = useState(false);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [capturaId, setCapturaId] = useState<string | null>(null);

  useEffect(() => () => pararCamera(streamRef.current), []);

  function pararCamera(stream: MediaStream | null) {
    stream?.getTracks().forEach((trilha) => trilha.stop());
    streamRef.current = null;
    setCameraLigada(false);
  }

  async function abrirCamera() {
    setAviso(null);
    setCapturaId(null);
    if (previa) URL.revokeObjectURL(previa.url);
    setPrevia(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraLigada(true);
    } catch {
      setAviso("A câmera não foi autorizada. Libere a câmera nas configurações do navegador e tente de novo.");
    }
  }

  async function fotografar() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setAviso("A câmera ainda não entregou uma imagem. Espere um instante e tente de novo.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const contexto = canvas.getContext("2d");
    if (!contexto) {
      setAviso("Não foi possível ler a imagem da câmera. Tente de novo.");
      return;
    }
    contexto.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, "image/jpeg", 0.9));
    if (!blob) {
      setAviso("Não foi possível guardar a foto. Tente de novo.");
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
      setPrevia({
        blob,
        url: URL.createObjectURL(blob),
        latitude: posicao.coords.latitude,
        longitude: posicao.coords.longitude,
        precisaoMetros: posicao.coords.accuracy,
        capturadoEm: horarioComFuso(),
      });
      setAviso(null);
      pararCamera(streamRef.current);
    } catch {
      setAviso("A localização não foi autorizada ou o GPS falhou. Libere a localização e tente de novo.");
    }
  }

  function refazer() {
    if (previa) URL.revokeObjectURL(previa.url);
    setPrevia(null);
    void abrirCamera();
  }

  async function enviar() {
    if (!previa) return;
    setEnviando(true);
    setAviso(null);
    try {
      const resposta = await api.enviarCaptura({
        imagem: previa.blob,
        latitude: previa.latitude,
        longitude: previa.longitude,
        precisaoMetros: previa.precisaoMetros,
        capturadoEm: previa.capturadoEm,
      });
      setCapturaId(resposta.capturaId);
    } catch (falha) {
      if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
        expirar();
        return;
      }
      if (ehErroApi(falha) && falha.tipo === "acesso_negado") {
        setAviso("Esta conta não pode enviar capturas.");
        return;
      }
      const mensagem = ehErroApi(falha) && "mensagem" in falha
        ? falha.mensagem
        : "O envio falhou. Sua foto continua aqui. Toque em tentar de novo.";
      setAviso(mensagem);
    } finally {
      setEnviando(false);
    }
  }

  function novaColeta() {
    if (previa) URL.revokeObjectURL(previa.url);
    setPrevia(null);
    setCapturaId(null);
    setAviso(null);
  }

  return (
    <section className="coleta">
      <h1>Coleta</h1>
      {dadosSimulados ? <AvisoSimulado /> : null}
      <p>Fotografe o ponto, confira a prévia e envie com a localização do aparelho.</p>
      {aviso ? <Estado tipo="aviso" titulo={aviso} /> : null}
      {capturaId ? (
        <Estado
          tipo="sucesso"
          titulo={`Registro enviado. Código: ${capturaId}`}
          detalhe="Guarde esse código se for procurar a captura na revisão."
        />
      ) : null}

      {!capturaId && !previa ? (
        <div className="painel">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            style={{ display: cameraLigada ? "block" : "none" }}
          />
          <div className="acoes">
            {cameraLigada ? (
              <button className="botao" type="button" onClick={() => void fotografar()}>
                Tirar foto
              </button>
            ) : (
              <button className="botao" type="button" onClick={() => void abrirCamera()}>
                Abrir câmera
              </button>
            )}
          </div>
        </div>
      ) : null}

      {previa && !capturaId ? (
        <div className="painel">
          <img src={previa.url} alt="Prévia da foto antes do envio" />
          <p>
            Latitude {previa.latitude.toFixed(5)}, longitude {previa.longitude.toFixed(5)}, precisão{" "}
            {Math.round(previa.precisaoMetros)} m.
          </p>
          <p>Horário da captura: {previa.capturadoEm}</p>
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

      {capturaId ? (
        <button className="botao" type="button" onClick={novaColeta}>
          Nova coleta
        </button>
      ) : null}
    </section>
  );
}
