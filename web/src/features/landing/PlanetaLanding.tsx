import { useEffect, useRef } from "react";
import {
  AdditiveBlending, BufferGeometry, Color, Group, Mesh, PerspectiveCamera, Points,
  Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3,
  WebGLRenderer,
} from "three";

const centroInicial = -Math.PI / 5.6;
const inclinacaoInicial = -.24;
const radianos = Math.PI / 180;
const pontos = [
  [-25.4, -49.3], [-23.6, -46.6], [-22.9, -43.2], [-30.0, -51.2],
  [-15.8, -47.9], [-12.9, -38.5], [-3.1, -60.0], [-34.6, -58.4],
  [-12.0, -77.0], [4.7, -74.1], [19.4, -99.1], [38.7, -9.1],
];

const superficieVert = `
  varying vec2 coordenadas;
  varying vec3 normalVista;
  void main() {
    coordenadas = uv;
    normalVista = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const superficieFrag = `
  uniform sampler2D textura;
  varying vec2 coordenadas;
  varying vec3 normalVista;
  void main() {
    vec3 n = normalize(normalVista);
    vec3 amostra = texture2D(textura, coordenadas).rgb;
    float relevo = pow(dot(amostra, vec3(.23, .62, .15)), .69);
    float luz = max(dot(n, normalize(vec3(-.73, .39, .72))), 0.0);
    vec2 faixa = coordenadas * vec2(24.0, 12.0);
    vec2 distancia = abs(fract(faixa + .5) - .5);
    vec2 linhas = 1.0 - smoothstep(vec2(0.0), max(fwidth(faixa), vec2(.008)) * 1.3, distancia);
    float grade = max(linhas.x, linhas.y) * smoothstep(.03, .45, n.z);
    float borda = pow(1.0 - max(n.z, 0.0), 3.4);
    vec3 cor = mix(vec3(.012, .019, .032), vec3(.36, .41, .48), relevo);
    cor *= .25 + luz * .77;
    cor += grade * vec3(.019, .027, .045) * (.38 + luz);
    cor += borda * vec3(.040, .056, .095);
    gl_FragColor = vec4(cor, 1.0);
    #include <colorspace_fragment>
  }
`;

const pontosVert = `
  uniform float tamanho;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = tamanho;
  }
`;

const pontosFrag = `
  uniform vec3 acento;
  void main() {
    float raio = length(gl_PointCoord - .5) * 2.0;
    float halo = (1.0 - smoothstep(.05, 1.0, raio)) * .64;
    float centro = 1.0 - smoothstep(.19, .36, raio);
    gl_FragColor = vec4(mix(acento, vec3(.67, .77, 1.0), centro), max(centro, halo));
    #include <colorspace_fragment>
  }
`;

export default function PlanetaLanding() {
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = area.current;
    if (!container) return;
    const elemento = container;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      elemento.dataset.estado = "estatico";
      return;
    }

    const movimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cena = new Scene();
    const camera = new PerspectiveCamera(37, 1, .1, 20);
    camera.position.z = 3.76;
    renderer.domElement.setAttribute("aria-hidden", "true");
    elemento.append(renderer.domElement);

    const globo = new Group();
    globo.rotation.set(inclinacaoInicial, centroInicial, 0);
    cena.add(globo);
    const esfera = new SphereGeometry(1, 96, 64);
    const material = new ShaderMaterial({
      uniforms: { textura: { value: null } },
      vertexShader: superficieVert,
      fragmentShader: superficieFrag,
    });
    globo.add(new Mesh(esfera, material));

    const marcadores = new BufferGeometry().setFromPoints(pontos.map(([lat, lon]) => {
      const phi = (lon + 180) * radianos;
      const theta = lat * radianos;
      const raio = 1.002;
      return new Vector3(-Math.cos(phi) * Math.cos(theta), Math.sin(theta), Math.sin(phi) * Math.cos(theta)).multiplyScalar(raio);
    }));
    const acento = getComputedStyle(elemento).getPropertyValue("--pitch-azul").trim();
    const materialPontos = new ShaderMaterial({
      uniforms: { tamanho: { value: 12 }, acento: { value: new Color(acento || "#2c45ff") } },
      vertexShader: pontosVert,
      fragmentShader: pontosFrag,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    globo.add(new Points(marcadores, materialPontos));

    let carregou = false;
    let dimensionado = false;
    let falhou = false;
    let contextoPerdido = false;
    let emCena = true;
    let desmontado = false;
    let pedido = 0;
    let anterior = 0;
    let giro = 0;
    let inclinacao = 0;
    let inercia = 0;
    let rolagem = window.scrollY;
    let anguloScroll = 0;
    let deriva = 0;
    let derivaMaxima = 0;
    let ponteiro: { id: number; x: number; y: number } | null = null;

    function usarImagemEstatica() {
      parar();
      ponteiro = null;
      delete elemento.dataset.pronto;
      delete elemento.dataset.giro;
      delete elemento.dataset.arrastando;
      elemento.dataset.estado = "estatico";
      elemento.removeAttribute("tabindex");
      elemento.style.removeProperty("--planeta-deriva");
      elemento.setAttribute("aria-label", "Planeta Terra, ilustração estática.");
    }

    function falhar() {
      if (desmontado) return;
      falhou = true;
      usarImagemEstatica();
    }

    // Uma compilação de shader pode falhar sem renderer.render lançar uma exceção.
    renderer.debug.onShaderError = falhar;

    function desenhar() {
      if (!carregou || !dimensionado || desmontado || falhou || contextoPerdido) return false;
      try {
        renderer.render(cena, camera);
        const gl = renderer.getContext();
        if (gl.isContextLost()) return false;
        if (!elemento.hasAttribute("data-pronto") &&
            (renderer.info.render.calls === 0 || gl.getError() !== gl.NO_ERROR)) {
          falhar();
          return false;
        }
        if (falhou) return false;
        // Só substitua o pôster depois de desenhar com textura e dimensões válidas.
        elemento.dataset.pronto = "";
        elemento.dataset.estado = movimento.matches ? "estatico" : "interativo";
        return true;
      } catch {
        falhar();
        return false;
      }
    }

    function quadro(agora: number) {
      pedido = 0;
      if (!emCena || movimento.matches || !carregou || falhou || contextoPerdido || desmontado) return;
      const dt = anterior ? Math.min((agora - anterior) / 1000, .04) : 0;
      anterior = agora;
      if (!ponteiro) {
        giro += (inercia + .055) * dt;
        inercia *= Math.exp(-4 * dt);
        inclinacao *= Math.exp(-1.8 * dt);
      }
      const faixa = Math.min(1, rolagem / Math.max(1, window.innerHeight));
      anguloScroll += (faixa * 1.4 - anguloScroll) * (1 - Math.exp(-7 * dt));
      deriva += (faixa * derivaMaxima - deriva) * (1 - Math.exp(-7 * dt));
      elemento.style.setProperty("--planeta-deriva", `${deriva.toFixed(1)}px`);
      globo.rotation.set(inclinacaoInicial + inclinacao, centroInicial + giro + anguloScroll, 0);
      desenhar();
      iniciar();
    }

    function iniciar() {
      if (!pedido && emCena && !movimento.matches && carregou && dimensionado && !falhou && !contextoPerdido && !desmontado) pedido = requestAnimationFrame(quadro);
    }

    function parar() {
      cancelAnimationFrame(pedido);
      pedido = 0;
      anterior = 0;
    }

    const observarRolagem = () => { rolagem = window.scrollY; };
    const ajustarMovimento = () => {
      if (falhou || contextoPerdido || desmontado) return;
      if (movimento.matches) {
        parar();
        ponteiro = null;
        delete elemento.dataset.giro;
        delete elemento.dataset.arrastando;
        elemento.removeAttribute("tabindex");
        elemento.style.removeProperty("--planeta-deriva");
        globo.rotation.set(inclinacaoInicial, centroInicial, 0);
        elemento.setAttribute("aria-label", "Planeta Terra, ilustração estática. Movimento reduzido ativado.");
        desenhar();
      } else if (desenhar()) {
        elemento.setAttribute("aria-label", "Planeta Terra. Arraste ou use as setas para girar.");
        elemento.dataset.giro = "";
        elemento.tabIndex = 0;
        iniciar();
      }
    };

    const redimensionar = new ResizeObserver(() => {
      const largura = elemento.clientWidth;
      const altura = elemento.clientHeight;
      if (!largura || !altura) return;
      const pixels = Math.min(window.devicePixelRatio, 1.5);
      derivaMaxima = Math.min(104, largura * .13);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
      try {
        renderer.setPixelRatio(pixels);
        renderer.setSize(largura, altura, false);
        dimensionado = true;
      } catch {
        falhar();
        return;
      }
      materialPontos.uniforms.tamanho.value = Math.max(8, largura * .018) * pixels;
      ajustarMovimento();
    });
    redimensionar.observe(elemento);
    const visibilidade = new IntersectionObserver(([entrada]) => {
      emCena = entrada.isIntersecting;
      if (emCena) iniciar();
      else parar();
    });
    visibilidade.observe(elemento);

    const iniciarArrasto = (evento: PointerEvent) => {
      if (movimento.matches || !elemento.hasAttribute("data-pronto") || falhou || contextoPerdido || ponteiro || evento.button !== 0) return;
      inercia = 0;
      ponteiro = { id: evento.pointerId, x: evento.clientX, y: evento.clientY };
      elemento.setPointerCapture(evento.pointerId);
      elemento.dataset.arrastando = "";
    };
    const arrastar = (evento: PointerEvent) => {
      if (!ponteiro || ponteiro.id !== evento.pointerId) return;
      const escala = 2.5 / Math.max(1, elemento.clientWidth);
      const deslocamento = (evento.clientX - ponteiro.x) * escala;
      giro += deslocamento;
      inercia = Math.max(-4, Math.min(4, deslocamento * 40));
      if (evento.pointerType !== "touch") {
        inclinacao = Math.max(-.6, Math.min(.6, inclinacao + (evento.clientY - ponteiro.y) * escala));
      }
      ponteiro.x = evento.clientX;
      ponteiro.y = evento.clientY;
    };
    const terminarArrasto = (evento: PointerEvent) => {
      if (evento.pointerId !== ponteiro?.id) return;
      ponteiro = null;
      delete elemento.dataset.arrastando;
      if (evento.type === "pointercancel") inercia = 0;
    };
    const teclado = (evento: KeyboardEvent) => {
      if (movimento.matches || !elemento.hasAttribute("data-pronto") || falhou || contextoPerdido || !["ArrowLeft", "ArrowRight"].includes(evento.key)) return;
      evento.preventDefault();
      giro += evento.key === "ArrowLeft" ? -.24 : .24;
    };

    const prazoTextura = window.setTimeout(falhar, 15_000);
    const textura = new TextureLoader().load("/3d-globe/terra.jpg", () => {
      window.clearTimeout(prazoTextura);
      if (desmontado || falhou) return;
      carregou = true;
      ajustarMovimento();
    }, undefined, () => {
      window.clearTimeout(prazoTextura);
      falhar();
    });
    textura.colorSpace = SRGBColorSpace;
    material.uniforms.textura.value = textura;

    const perderContexto = (evento: Event) => {
      evento.preventDefault();
      contextoPerdido = true;
      usarImagemEstatica();
    };
    const restaurarContexto = () => {
      if (desmontado || falhou) return;
      contextoPerdido = false;
      giro = inclinacao = inercia = anguloScroll = deriva = 0;
      globo.rotation.set(inclinacaoInicial, centroInicial, 0);
      ajustarMovimento();
    };
    renderer.domElement.addEventListener("webglcontextlost", perderContexto);
    renderer.domElement.addEventListener("webglcontextrestored", restaurarContexto);

    elemento.addEventListener("pointerdown", iniciarArrasto);
    elemento.addEventListener("pointermove", arrastar);
    elemento.addEventListener("pointerup", terminarArrasto);
    elemento.addEventListener("pointercancel", terminarArrasto);
    elemento.addEventListener("lostpointercapture", terminarArrasto);
    elemento.addEventListener("keydown", teclado);
    window.addEventListener("scroll", observarRolagem, { passive: true });
    movimento.addEventListener("change", ajustarMovimento);

    return () => {
      desmontado = true;
      window.clearTimeout(prazoTextura);
      parar();
      renderer.domElement.removeEventListener("webglcontextlost", perderContexto);
      renderer.domElement.removeEventListener("webglcontextrestored", restaurarContexto);
      redimensionar.disconnect();
      visibilidade.disconnect();
      window.removeEventListener("scroll", observarRolagem);
      movimento.removeEventListener("change", ajustarMovimento);
      elemento.removeEventListener("pointerdown", iniciarArrasto);
      elemento.removeEventListener("pointermove", arrastar);
      elemento.removeEventListener("pointerup", terminarArrasto);
      elemento.removeEventListener("pointercancel", terminarArrasto);
      elemento.removeEventListener("lostpointercapture", terminarArrasto);
      elemento.removeEventListener("keydown", teclado);
      delete elemento.dataset.giro;
      delete elemento.dataset.pronto;
      delete elemento.dataset.arrastando;
      delete elemento.dataset.estado;
      elemento.setAttribute("aria-label", "Planeta Terra, ilustração estática.");
      elemento.removeAttribute("tabindex");
      elemento.style.removeProperty("--planeta-deriva");
      esfera.dispose();
      material.dispose();
      marcadores.dispose();
      materialPontos.dispose();
      textura.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={area} className="pitch-planeta__area" role="group" aria-label="Planeta Terra, ilustração estática." />;
}
