/** Folha A4 com os QR Codes das mesas (6 por página), pronta para imprimir e recortar. */
const escapar = texto => String(texto ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function urlDaMesa(origem, slug, mesa) {
  return `${origem}/menu/${encodeURIComponent(slug)}?mesa=${mesa}`;
}

/** @param {{nomeLoja: string, cartoes: {mesa: number, imagem: string}[]}} dados imagem = data URL do QR Code */
export function htmlFolhaQRCodes({ nomeLoja, cartoes }) {
  const loja = escapar(nomeLoja || "Cardápio");
  const itens = cartoes.map(({ mesa, imagem }) => `
    <article class="cartao">
      <p class="loja">${loja}</p>
      <p class="mesa">Mesa <strong>${Number(mesa)}</strong></p>
      <img src="${escapar(imagem)}" alt="QR Code da mesa ${Number(mesa)}">
      <p class="dica">Aponte a câmera do celular para ver o cardápio, pedir, chamar o garçom e pedir a conta.</p>
    </article>`).join("");
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>QR Codes das mesas · ${loja}</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #17151d; background: #fff; }
  .barra { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid #ddd; }
  .barra button { font: inherit; font-weight: 700; padding: 10px 18px; border-radius: 10px; border: 0; background: #17151d; color: #fff; cursor: pointer; }
  .grade { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6mm; padding: 6mm; }
  .cartao { break-inside: avoid; border: 1.5px dashed #9a97a3; border-radius: 6mm; padding: 6mm; text-align: center; height: 88mm; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .loja { margin: 0; font-size: 11pt; font-weight: 600; color: #57535f; }
  .mesa { margin: 1mm 0 2mm; font-size: 20pt; }
  .mesa strong { font-size: 26pt; }
  img { width: 46mm; height: 46mm; }
  .dica { margin: 2mm 0 0; font-size: 8.5pt; color: #57535f; max-width: 70mm; }
  @media print { .barra { display: none; } .grade { padding: 0; } }
</style></head>
<body>
  <div class="barra"><span>${cartoes.length} ${cartoes.length === 1 ? "mesa" : "mesas"} · 6 por folha A4. Recorte na linha tracejada.</span><button type="button" onclick="window.print()">Imprimir</button></div>
  <main class="grade">${itens}</main>
</body></html>`;
}
