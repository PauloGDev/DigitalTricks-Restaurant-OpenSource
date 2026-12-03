import test from "node:test";
import assert from "node:assert/strict";
import { htmlFolhaQRCodes, urlDaMesa } from "../src/utils/folhaQRCodes.js";

test("link da mesa leva o número no endereço do cardápio", () => {
  assert.equal(urlDaMesa("https://loja.test", "sabor-da-praca", 7), "https://loja.test/menu/sabor-da-praca?mesa=7");
});

test("folha tem um cartão por mesa e escapa o nome da loja", () => {
  const html = htmlFolhaQRCodes({ nomeLoja: "Bar <Zé> & Cia", cartoes: [{ mesa: 1, imagem: "data:image/png;base64,AA" }, { mesa: 2, imagem: "data:image/png;base64,BB" }] });
  assert.equal(html.match(/class="cartao"/g).length, 2);
  assert.match(html, /Bar &lt;Zé&gt; &amp; Cia/);
  assert.doesNotMatch(html, /<Zé>/);
  assert.match(html, /alt="QR Code da mesa 2"/);
  assert.match(html, /2 mesas/);
});
