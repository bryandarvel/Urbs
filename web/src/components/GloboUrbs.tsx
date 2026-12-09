import { Component, lazy, Suspense, type ReactNode } from "react";

const Globe3DDemo = lazy(() => import("./3d-globe-demo"));

class LimiteDoGlobo extends Component<{ children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  render() {
    if (this.state.falhou) {
      return <p className="urbs-globe-status">Globo 3D indisponível neste navegador.</p>;
    }
    return this.props.children;
  }
}

export function GloboUrbs() {
  return (
    <LimiteDoGlobo>
      <Suspense fallback={<p className="urbs-globe-status" role="status">Carregando o globo…</p>}>
        <Globe3DDemo />
      </Suspense>
    </LimiteDoGlobo>
  );
}
