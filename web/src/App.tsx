import { BrowserRouter } from "react-router-dom";
import { ProvedorSessao } from "./shared/auth/sessao";
import { Rotas } from "./app/rotas";

export function App() {
  return (
    <ProvedorSessao>
      <BrowserRouter>
        <Rotas />
      </BrowserRouter>
    </ProvedorSessao>
  );
}
