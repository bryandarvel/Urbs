type NomeIcone = "camera" | "local" | "foto" | "avancar";

export function IconeColeta({ nome }: { nome: NomeIcone }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {nome === "camera" && <><path d="M3 8a2 2 0 0 1 2-2h3l2-2h4l2 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.5" /></>}
      {nome === "local" && <path d="m21 3-7 18-3-8-8-3 18-7Z" />}
      {nome === "foto" && <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="m4 17 5-5 4 4 3-3 4 4" /><circle cx="15.5" cy="9" r="1" /></>}
      {nome === "avancar" && <path d="m9 6 6 6-6 6" />}
    </svg>
  );
}
