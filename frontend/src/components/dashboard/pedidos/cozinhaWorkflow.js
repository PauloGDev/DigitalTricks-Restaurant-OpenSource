export function segundosDeEspera(pedido, recebidoEm, agora) {
  return Math.max(0, Number(pedido.esperaSegundos) || 0) + Math.max(0, Math.floor((agora - recebidoEm) / 1000));
}
export function formatarEspera(segundos) {
  const minutos = Math.floor(Math.max(0, segundos) / 60);
  if (minutos < 1) return 'Menos de 1 min';
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)}h ${String(minutos % 60).padStart(2, '0')}min`;
}
export function novosNaFila(anteriores, atuais) {
  if (anteriores === null) return [];
  const ids = new Set(anteriores.map(p => p.id));
  return atuais.filter(p => !ids.has(p.id));
}
export function estaAtrasado(segundos, limiteMinutos) { return segundos >= limiteMinutos * 60; }
