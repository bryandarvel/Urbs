"use client";
import { Globe3D, type Globe3DConfig } from "./ui/3d-globe";

const sampleConfig: Globe3DConfig = {
  atmosphereColor: "#4da6ff",
  atmosphereIntensity: 20,
  bumpScale: 5,
  autoRotateSpeed: 0.3,
};

export default function Globe3DDemo({ config }: { config?: Globe3DConfig }) {
  return (
    <div className="g3d-demo">
      <style dangerouslySetInnerHTML={{ __html: DEMO_CSS }} />
      <Globe3D
        className="g3d-demo__globe"
        config={{ ...sampleConfig, ...config }}
      />
    </div>
  );
}

const DEMO_CSS = `
.g3d-demo {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100svh;
  overflow: hidden;
  background: #0a0a0a;
}
.g3d-demo .g3d-demo__globe { width: 100%; height: 100%; }
`;
