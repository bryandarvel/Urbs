import { useEffect, useRef } from "react";

type Ponto = { x: number; y: number; raio: number; dx: number; dy: number; vx: number; vy: number };

export function MarcaPontilhada() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const tela = ref.current;
    const ctx = tela?.getContext("2d");
    if (!tela || !ctx) return;
    const movimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mascara = document.createElement("canvas");
    const letras = mascara.getContext("2d", { willReadFrequently: true });
    if (!letras) return;

    let pontos: Ponto[] = [];
    let quadro = 0;
    let ponteiro: { x: number; y: number } | null = null;
    let onda: { x: number; y: number; inicio: number } | null = null;

    function desenhar(agora: number) {
      quadro = 0;
      ctx!.clearRect(0, 0, tela!.clientWidth, tela!.clientHeight);
      const idade = onda ? agora - onda.inicio : Infinity;
      if (idade > 650) onda = null;
      let ativo = Boolean(onda);
      for (const p of pontos) {
        const origem = onda ?? ponteiro;
        if (origem && !movimento.matches) {
          const x = p.x - origem.x;
          const y = p.y - origem.y;
          const distancia = Math.hypot(x, y);
          const ondaForca = onda && distancia > 0
            ? Math.max(0, 1 - Math.abs(distancia - idade * .7) / 24) * (1 - idade / 650) * 2
            : 0;
          const forca = onda ? ondaForca : Math.max(0, 1 - distancia / 67) * 1.8;
          p.vx += x / Math.max(1, distancia) * forca;
          p.vy += y / Math.max(1, distancia) * forca;
        }
        p.vx = (p.vx - p.dx * .075) * .79;
        p.vy = (p.vy - p.dy * .075) * .79;
        p.dx += p.vx;
        p.dy += p.vy;
        const deslocamento = Math.hypot(p.dx, p.dy);
        if (deslocamento + Math.abs(p.vx) + Math.abs(p.vy) > .15) ativo = true;
        else p.dx = p.dy = p.vx = p.vy = 0;
        ctx!.fillStyle = deslocamento > 3 ? "#657bff" : "#a4aff0";
        ctx!.beginPath();
        ctx!.arc(p.x + p.dx, p.y + p.dy, p.raio, 0, Math.PI * 2);
        ctx!.fill();
      }
      if (ativo && !movimento.matches) agendar();
    }

    function agendar() {
      if (!quadro) quadro = requestAnimationFrame(desenhar);
    }

    function montar() {
      const largura = tela!.clientWidth;
      const altura = tela!.clientHeight;
      if (!largura || !altura) return;
      const escala = Math.min(devicePixelRatio, 2);
      tela!.width = Math.round(largura * escala);
      tela!.height = Math.round(altura * escala);
      ctx!.setTransform(escala, 0, 0, escala, 0, 0);
      mascara.width = largura;
      mascara.height = altura;
      const fonte = getComputedStyle(tela!).fontFamily;
      letras!.font = `900 100px ${fonte}`;
      const tamanho = largura * .96 / letras!.measureText("URBS").width * 100;
      letras!.font = `900 ${tamanho}px ${fonte}`;
      const medidas = letras!.measureText("URBS");
      letras!.fillText("URBS", (largura - medidas.width) / 2, altura + medidas.actualBoundingBoxAscent * .15);
      const pixels = letras!.getImageData(0, 0, largura, altura).data;
      const passo = Math.max(3, Math.min(7, largura / 165));
      pontos = [];
      for (let y = passo / 2; y < altura; y += passo) {
        for (let x = passo / 2; x < largura; x += passo) {
          const alfa = pixels[(Math.floor(y) * largura + Math.floor(x)) * 4 + 3] / 255;
          if (alfa > .05) pontos.push({ x, y, raio: Math.sqrt(alfa) * passo * .34, dx: 0, dy: 0, vx: 0, vy: 0 });
        }
      }
      tela!.dataset.pronta = "";
      agendar();
    }

    const posicao = (evento: PointerEvent) => {
      const caixa = tela.getBoundingClientRect();
      return { x: evento.clientX - caixa.left, y: evento.clientY - caixa.top };
    };
    const mover = (evento: PointerEvent) => {
      if (movimento.matches || evento.pointerType === "touch") return;
      ponteiro = posicao(evento);
      agendar();
    };
    const sair = () => { ponteiro = null; };
    const pulsar = (evento: PointerEvent) => {
      if (movimento.matches || evento.button !== 0) return;
      onda = { ...posicao(evento), inicio: performance.now() };
      agendar();
    };
    const reduzir = () => {
      ponteiro = onda = null;
      montar();
    };
    const tamanho = new ResizeObserver(montar);
    tamanho.observe(tela);
    movimento.addEventListener("change", reduzir);
    tela.addEventListener("pointermove", mover);
    tela.addEventListener("pointerleave", sair);
    tela.addEventListener("pointerdown", pulsar);
    montar();

    return () => {
      cancelAnimationFrame(quadro);
      tamanho.disconnect();
      movimento.removeEventListener("change", reduzir);
      tela.removeEventListener("pointermove", mover);
      tela.removeEventListener("pointerleave", sair);
      tela.removeEventListener("pointerdown", pulsar);
    };
  }, []);

  return (
    <div className="pitch-rodape__pontilhado" aria-hidden="true">
      <span>URBS</span>
      <canvas ref={ref} />
    </div>
  );
}
