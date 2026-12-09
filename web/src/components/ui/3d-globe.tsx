"use client";
import React, {
  useRef,
  useMemo,
  useState,
  useCallback,
  useEffect,
  useSyncExternalStore,
  Suspense,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useTexture } from "@react-three/drei";
import * as THREE from "three";

/**
 * 3D Globe — a Terra em 3D com a textura de satélite (NASA Blue Marble) e o relevo, girando sozinha, com marcadores
 * presos às cidades: um alfinete que sai da superfície e uma foto redonda na ponta, que cresce no hover. Arraste para
 * girar; solto, o globo segue no embalo.
 *
 * O desenho é do three.js, pelo React Three Fiber e pelo drei: a esfera com a textura e o relevo, as luzes, a atmosfera
 * opcional (um brilho de Fresnel na borda) e o OrbitControls. As fotos são HTML de verdade, numa camada por cima do
 * canvas: a cada quadro, cada uma vai para o ponto da tela em que fica a ponta do alfinete, no tamanho que teria no
 * mundo 3D (mais perto, maior), e some quando a cidade passa para trás do globo.
 *
 * O giro e o embalo andam pelo tempo, não por quadro: o globo gira na mesma velocidade a 60 e a 120 Hz. Fora da tela
 * ele para de desenhar; com "reduzir movimento" ligado no sistema, só gira quando é arrastado. O canvas mede o tamanho
 * do layout, não o da tela, então funciona dentro de um container encolhido com transform: scale.
 */

// ============================================================================
// Tipos
// ============================================================================

export interface GlobeMarker {
  lat: number;
  lng: number;
  /** a foto do marcador */
  src: string;
  /** o texto alternativo da foto */
  label?: string;
  /** o tamanho deste marcador (o padrão é o markerSize da config) */
  size?: number;
}

export interface Globe3DConfig {
  /** o raio do globo */
  radius?: number;
  /** a cor do globo enquanto as texturas carregam */
  globeColor?: string;
  /** a textura da Terra */
  textureUrl?: string;
  /** o mapa de relevo (bump map), em tons de cinza */
  bumpMapUrl?: string;
  /** mostra o brilho da atmosfera na borda */
  showAtmosphere?: boolean;
  /** a cor da atmosfera */
  atmosphereColor?: string;
  /** a intensidade da atmosfera */
  atmosphereIntensity?: number;
  /** o quanto a atmosfera se espalha (maior, mais difusa) */
  atmosphereBlur?: number;
  /** a altura do relevo (0 deixa liso) */
  bumpScale?: number;
  /** a velocidade do giro sozinho (0 desliga) */
  autoRotateSpeed?: number;
  /** liga o zoom na rolagem */
  enableZoom?: boolean;
  /** liga o arraste lateral (pan) */
  enablePan?: boolean;
  /** a menor distância do zoom */
  minDistance?: number;
  /** a maior distância do zoom */
  maxDistance?: number;
  /** a rotação de partida do globo, em radianos */
  initialRotation?: { x: number; y: number };
  /** o tamanho padrão dos marcadores (0.06 dá a foto de 8 px) */
  markerSize?: number;
  /** mostra a malha de arame por cima */
  showWireframe?: boolean;
  /** a cor da malha */
  wireframeColor?: string;
  /** a intensidade da luz ambiente */
  ambientIntensity?: number;
  /** a intensidade da luz principal */
  pointLightIntensity?: number;
  /** a cor de fundo do canvas (null deixa transparente) */
  backgroundColor?: string | null;
}

interface Globe3DProps {
  /** os marcadores do globo */
  markers?: GlobeMarker[];
  /** a configuração do globo */
  config?: Globe3DConfig;
  /** classes a mais no container */
  className?: string;
  /** chamado no clique num marcador */
  onMarkerClick?: (marker: GlobeMarker) => void;
  /** chamado quando o mouse entra num marcador (e com null quando sai) */
  onMarkerHover?: (marker: GlobeMarker | null) => void;
}

// ============================================================================
// Constantes
// ============================================================================

// as duas texturas (NASA Blue Marble) ficam na pasta pública do projeto, em /3d-globe
const DEFAULT_EARTH_TEXTURE = "/3d-globe/terra.jpg";
const DEFAULT_BUMP_TEXTURE = "/3d-globe/terra-relevo.png";

// a foto do marcador tem 8 px no markerSize padrão
const MARKER_PX_PER_SIZE = 8 / 0.06;

// cada px da foto vale 10 / 400 de unidade no mundo 3D: a foto de 8 px tem 0.2 de largura, e o raio do globo é 2
const WORLD_PER_PX = 10 / 400;

// ============================================================================
// Utilitários
// ============================================================================

/**
 * Converte latitude e longitude num ponto 3D na esfera
 */
function latLngToVector3(
  lat: number,
  lng: number,
  radius: number,
): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);

  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);

  return new THREE.Vector3(x, y, z);
}

const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** true quando o sistema pede menos movimento (false no servidor) */
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

// ============================================================================
// Marcador (parado: quem gira é o grupo do globo)
// ============================================================================

interface MarkerProps {
  marker: GlobeMarker;
  radius: number;
  hovered: boolean;
  /** a foto deste marcador, na camada de HTML por cima do canvas */
  getPin: () => HTMLDivElement | null;
}

// reaproveitados a cada quadro por todos os marcadores: a conta não cria nenhum objeto
const markerWorld = new THREE.Vector3();
const markerDirection = new THREE.Vector3();
const cameraDirection = new THREE.Vector3();
const markerScreen = new THREE.Vector3();
const markerView = new THREE.Vector3();

function Marker({ marker, radius, hovered, getPin }: MarkerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const imageGroupRef = useRef<THREE.Group>(null);
  const visibleRef = useRef<boolean | null>(null);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  // o ponto na superfície (onde o alfinete começa)
  const surfacePosition = useMemo(() => {
    return latLngToVector3(marker.lat, marker.lng, radius * 1.001);
  }, [marker.lat, marker.lng, radius]);

  // a ponta do alfinete (onde fica a foto), bem afastada, para a foto não entrar no globo
  const topPosition = useMemo(() => {
    return latLngToVector3(marker.lat, marker.lng, radius * 1.18);
  }, [marker.lat, marker.lng, radius]);

  const lineHeight = topPosition.distanceTo(surfacePosition);

  // a cada quadro: o marcador está virado para a câmera? E onde a ponta do alfinete cai na tela, e em que tamanho?
  useFrame(() => {
    const group = groupRef.current;
    const imageGroup = imageGroupRef.current;
    if (!group || !imageGroup) return;

    camera.updateMatrixWorld();
    imageGroup.getWorldPosition(markerWorld);

    // a direção do centro do globo (0,0,0) até a foto, e até a câmera: com o produto escalar positivo, o marcador
    // está na frente. O limite (0.1) esconde também os que estão quase na borda
    markerDirection.copy(markerWorld).normalize();
    cameraDirection.copy(camera.position).normalize();
    const visible = markerDirection.dot(cameraDirection) > 0.1;
    group.visible = visible;

    const pin = getPin();
    if (!pin) return;
    if (visible !== visibleRef.current) {
      visibleRef.current = visible;
      pin.style.opacity = visible ? "1" : "0";
      pin.style.pointerEvents = visible ? "auto" : "none";
    }

    // o ponto na tela, em px do canvas
    markerScreen.copy(markerWorld).project(camera);
    const x = (markerScreen.x + 1) * 0.5 * size.width;
    const y = (1 - markerScreen.y) * 0.5 * size.height;

    // a profundidade na câmera dá a escala: o tamanho que a foto teria no mundo 3D, visto daqui
    markerView.copy(markerWorld).applyMatrix4(camera.matrixWorldInverse);
    const depth = Math.max(-markerView.z, 0.001);
    const focal = camera.projectionMatrix.elements[5] * size.height * 0.5;
    const scale = (WORLD_PER_PX * focal) / depth;

    pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
    pin.style.zIndex = String(Math.round(1000 - depth * 10));
  });

  // o centro e a orientação do alfinete
  const { lineCenter, lineQuaternion } = useMemo(() => {
    const center = surfacePosition.clone().lerp(topPosition, 0.5);

    // gira o cilindro para seguir a direção da superfície até a ponta
    const direction = topPosition.clone().sub(surfacePosition).normalize();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

    return { lineCenter: center, lineQuaternion: quaternion };
  }, [surfacePosition, topPosition]);

  return (
    <group ref={groupRef}>
      {/* o alfinete, da superfície até a foto */}
      <mesh position={lineCenter} quaternion={lineQuaternion}>
        <cylinderGeometry args={[0.003, 0.003, lineHeight, 8]} />
        <meshBasicMaterial
          color={hovered ? "#ffffff" : "#94a3b8"}
          transparent
          opacity={hovered ? 0.9 : 0.6}
        />
      </mesh>

      {/* a ponta do alfinete na superfície */}
      <mesh position={surfacePosition} quaternion={lineQuaternion}>
        <coneGeometry args={[0.015, 0.04, 8]} />
        <meshBasicMaterial color={hovered ? "#f97316" : "#ef4444"} />
      </mesh>

      {/* onde a foto fica (a foto em si é HTML, por cima do canvas) */}
      <group ref={imageGroupRef} position={topPosition} />
    </group>
  );
}

// ============================================================================
// O globo com os marcadores (giram juntos)
// ============================================================================

interface RotatingGlobeProps {
  config: Required<Globe3DConfig>;
  markers: GlobeMarker[];
  hoveredIndex: number | null;
  getPin: (index: number) => HTMLDivElement | null;
}

function RotatingGlobe({
  config,
  markers,
  hoveredIndex,
  getPin,
}: RotatingGlobeProps) {
  const groupRef = useRef<THREE.Group>(null);

  // as texturas da Terra: a cor em sRGB, as duas com filtro anisotrópico (ficam nítidas na borda do globo)
  const [earthTexture, bumpTexture] = useTexture(
    [config.textureUrl, config.bumpMapUrl],
    ([earth, bump]) => {
      earth.colorSpace = THREE.SRGBColorSpace;
      earth.anisotropy = 16;
      bump.anisotropy = 8;
    },
  );

  // as geometrias
  const geometry = useMemo(() => {
    return new THREE.SphereGeometry(config.radius, 64, 64);
  }, [config.radius]);

  const wireframeGeometry = useMemo(() => {
    return new THREE.SphereGeometry(config.radius * 1.002, 32, 16);
  }, [config.radius]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => wireframeGeometry.dispose(), [wireframeGeometry]);

  return (
    <group
      ref={groupRef}
      rotation={[config.initialRotation.x, config.initialRotation.y, 0]}
    >
      {/* a Terra, com a textura e o relevo */}
      <mesh geometry={geometry}>
        <meshStandardMaterial
          map={earthTexture}
          bumpMap={bumpTexture}
          bumpScale={config.bumpScale * 0.05}
          roughness={0.7}
          metalness={0.0}
        />
      </mesh>

      {/* a malha de arame */}
      {config.showWireframe && (
        <mesh geometry={wireframeGeometry}>
          <meshBasicMaterial
            color={config.wireframeColor}
            wireframe
            transparent
            opacity={0.08}
          />
        </mesh>
      )}

      {/* os marcadores, dentro do grupo que gira */}
      {markers.map((marker, index) => (
        <Marker
          key={`marker-${index}-${marker.lat}-${marker.lng}`}
          marker={marker}
          radius={config.radius}
          hovered={hoveredIndex === index}
          getPin={() => getPin(index)}
        />
      ))}
    </group>
  );
}

// ============================================================================
// Atmosfera (parada: não gira com o globo)
// ============================================================================

interface AtmosphereProps {
  radius: number;
  color: string;
  intensity: number;
  blur: number;
}

function Atmosphere({ radius, color, intensity, blur }: AtmosphereProps) {
  // o blur vira o expoente do Fresnel, invertido: blur maior, expoente menor, brilho mais difuso
  const fresnelPower = Math.max(0.5, 5 - blur);

  const atmosphereMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        atmosphereColor: { value: new THREE.Color(color) },
        intensity: { value: intensity },
        fresnelPower: { value: fresnelPower },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 atmosphereColor;
        uniform float intensity;
        uniform float fresnelPower;
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          float fresnel = pow(1.0 - abs(dot(vNormal, normalize(-vPosition))), fresnelPower);
          gl_FragColor = vec4(atmosphereColor, fresnel * intensity);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
  }, [color, intensity, fresnelPower]);

  useEffect(() => () => atmosphereMaterial.dispose(), [atmosphereMaterial]);

  return (
    <mesh scale={[1.12, 1.12, 1.12]}>
      <sphereGeometry args={[radius, 64, 32]} />
      <primitive object={atmosphereMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Cena
// ============================================================================

interface SceneProps {
  markers: GlobeMarker[];
  config: Required<Globe3DConfig>;
  autoRotate: boolean;
  hoveredIndex: number | null;
  getPin: (index: number) => HTMLDivElement | null;
  onReady: () => void;
}

function Scene({
  markers,
  config,
  autoRotate,
  hoveredIndex,
  getPin,
  onReady,
}: SceneProps) {
  const camera = useThree((state) => state.camera);
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);

  // a cena só monta depois que as texturas carregaram (o Suspense em volta dela)
  useEffect(onReady, [onReady]);

  // a câmera de partida, afastada para caber os marcadores
  useEffect(() => {
    camera.position.set(0, 0, config.radius * 3.5);
    camera.lookAt(0, 0, 0);
  }, [camera, config.radius]);

  // o OrbitControls gira e freia um tanto fixo por quadro (o autoRotateSpeed é por quadro de 60 Hz, e o embalo guarda
  // 90% do movimento a cada quadro): a 120 Hz tudo andaria em dobro. Antes de cada update dele (que roda na prioridade
  // -1), a velocidade e o embalo são ajustados à duração deste quadro
  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const frames = Math.min(delta * 60, 4);
    controls.autoRotateSpeed = config.autoRotateSpeed * frames;
    controls.dampingFactor = 1 - Math.pow(0.9, frames);
  }, -2);

  return (
    <>
      {/* as luzes */}
      <ambientLight intensity={config.ambientIntensity} />
      <directionalLight
        position={[config.radius * 5, config.radius * 2, config.radius * 5]}
        intensity={config.pointLightIntensity}
        color="#ffffff"
      />
      <directionalLight
        position={[-config.radius * 3, config.radius, -config.radius * 2]}
        intensity={config.pointLightIntensity * 0.3}
        color="#88ccff"
      />

      {/* o globo com os marcadores */}
      <RotatingGlobe
        config={config}
        markers={markers}
        hoveredIndex={hoveredIndex}
        getPin={getPin}
      />

      {/* a atmosfera (parada) */}
      {config.showAtmosphere && (
        <Atmosphere
          radius={config.radius}
          color={config.atmosphereColor}
          intensity={config.atmosphereIntensity}
          blur={config.atmosphereBlur}
        />
      )}

      {/* o arraste, o embalo e o giro sozinho */}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={config.enablePan}
        enableZoom={config.enableZoom}
        minDistance={config.minDistance}
        maxDistance={config.maxDistance}
        rotateSpeed={0.4}
        autoRotate={autoRotate && config.autoRotateSpeed > 0}
        enableDamping
      />
    </>
  );
}

// ============================================================================
// Enquanto carrega
// ============================================================================

// uma esfera lisa na cor do globo; o texto de carregando fica no HTML, por cima do canvas
function LoadingFallback({ radius, color }: { radius: number; color: string }) {
  return (
    <mesh>
      <sphereGeometry args={[radius, 64, 64]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

// ============================================================================
// Globe3D
// ============================================================================

const defaultConfig: Required<Globe3DConfig> = {
  radius: 2,
  globeColor: "#1a1a2e",
  textureUrl: DEFAULT_EARTH_TEXTURE,
  bumpMapUrl: DEFAULT_BUMP_TEXTURE,
  showAtmosphere: false,
  atmosphereColor: "#4da6ff",
  atmosphereIntensity: 0.5,
  atmosphereBlur: 2,
  bumpScale: 1,
  autoRotateSpeed: 0.3,
  enableZoom: false,
  enablePan: false,
  minDistance: 5,
  maxDistance: 15,
  initialRotation: { x: 0, y: 0 },
  markerSize: 0.06,
  showWireframe: false,
  wireframeColor: "#4a9eff",
  ambientIntensity: 0.6,
  pointLightIntensity: 1.5,
  backgroundColor: null,
};

export function Globe3D({
  markers = [],
  config = {},
  className,
  onMarkerClick,
  onMarkerHover,
}: Globe3DProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pinsRef = useRef<(HTMLDivElement | null)[]>([]);
  const [onScreen, setOnScreen] = useState(true);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();

  // uma config escrita no JSX é um objeto novo a cada render: compara pelo conteúdo
  const configKey = JSON.stringify(config);
  const mergedConfig = useMemo<Required<Globe3DConfig>>(
    () => ({ ...defaultConfig, ...(JSON.parse(configKey) as Globe3DConfig) }),
    [configKey],
  );

  // as texturas que já carregaram (com endereços novos, o "carregando" volta)
  const textures = `${mergedConfig.textureUrl} ${mergedConfig.bumpMapUrl}`;
  const [loaded, setLoaded] = useState("");
  const handleReady = useCallback(() => setLoaded(textures), [textures]);

  const getPin = useCallback((index: number) => pinsRef.current[index] ?? null, []);
  useEffect(() => {
    pinsRef.current.length = markers.length;
  }, [markers.length]);

  // fora da tela, o globo para de desenhar
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry.isIntersecting),
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      className={className ? `g3d-root ${className}` : "g3d-root"}
    >
      <style dangerouslySetInnerHTML={{ __html: GLOBE_CSS }} />
      <Canvas
        frameloop={onScreen ? "always" : "never"}
        resize={{ offsetSize: true }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        dpr={[1, 2]}
        camera={{
          fov: 45,
          near: 0.1,
          far: 1000,
          position: [0, 0, mergedConfig.radius * 3.5],
        }}
        style={{
          background: mergedConfig.backgroundColor || "transparent",
        }}
      >
        <Suspense
          fallback={
            <LoadingFallback
              radius={mergedConfig.radius}
              color={mergedConfig.globeColor}
            />
          }
        >
          <Scene
            markers={markers}
            config={mergedConfig}
            autoRotate={!reducedMotion}
            hoveredIndex={hoveredIndex}
            getPin={getPin}
            onReady={handleReady}
          />
        </Suspense>
      </Canvas>

      {/* as fotos dos marcadores: cada uma vai, a cada quadro, para a ponta do alfinete dela */}
      <div className="g3d-pins">
        {markers.map((marker, index) => {
          const imageSize = (marker.size ?? mergedConfig.markerSize) * MARKER_PX_PER_SIZE;
          return (
            <div
              key={`marker-${index}-${marker.lat}-${marker.lng}`}
              ref={(pin) => {
                pinsRef.current[index] = pin;
              }}
              className="g3d-pin"
            >
              <div
                className={
                  hoveredIndex === index
                    ? "g3d-marker g3d-marker--hovered"
                    : "g3d-marker"
                }
                style={{ width: `${imageSize}px`, height: `${imageSize}px` }}
                onMouseEnter={() => {
                  setHoveredIndex(index);
                  onMarkerHover?.(marker);
                }}
                onMouseLeave={() => {
                  setHoveredIndex(null);
                  onMarkerHover?.(null);
                }}
                onClick={() => onMarkerClick?.(marker)}
              >
                <img
                  src={marker.src}
                  alt={marker.label || "Marcador"}
                  className="g3d-marker__img"
                  draggable={false}
                />
              </div>
            </div>
          );
        })}
      </div>

      {loaded !== textures && (
        <span className="g3d-loading">Carregando o globo...</span>
      )}
    </div>
  );
}

export default Globe3D;

// o globo tem 500 px de altura; className (ou o container) dá outro tamanho. As fotos e o texto de carregando declaram
// a própria tipografia e o box-sizing, então ficam iguais em qualquer projeto
const GLOBE_CSS = `
.g3d-root {
  position: relative;
  width: 100%;
  height: 500px;
}
.g3d-pins {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.g3d-pin {
  position: absolute;
  top: 0;
  left: 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease-out;
}
.g3d-marker {
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 9999px;
  background: #171717;
  box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
  cursor: pointer;
  transition-property: transform, scale, box-shadow;
  transition-duration: 200ms;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}
.g3d-marker--hovered {
  scale: 1.25;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.5), 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
.g3d-marker__img {
  display: block;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
}
.g3d-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  white-space: nowrap;
  pointer-events: none;
  font-family: ui-sans-serif, system-ui, sans-serif;
  font-size: 14px;
  line-height: 20px;
  color: #a3a3a3;
}
`;
