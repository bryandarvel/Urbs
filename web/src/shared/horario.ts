/** ISO 8601 com o fuso local do aparelho, sem converter para UTC. */
export function horarioComFuso(data = new Date()): string {
  const pad = (valor: number) => String(Math.trunc(Math.abs(valor))).padStart(2, "0");
  const deslocamento = -data.getTimezoneOffset();
  const sinal = deslocamento >= 0 ? "+" : "-";
  const horas = pad(deslocamento / 60);
  const minutos = pad(deslocamento % 60);

  return (
    `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}` +
    `T${pad(data.getHours())}:${pad(data.getMinutes())}:${pad(data.getSeconds())}` +
    `${sinal}${horas}:${minutos}`
  );
}

export function formatarHorario(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString("pt-BR");
}
