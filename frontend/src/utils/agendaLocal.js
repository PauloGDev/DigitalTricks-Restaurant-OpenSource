import { enderecoPayload, lerLocal, salvarLocal } from './checkoutLocal.js';

export function listarEnderecos() {
  return lerLocal('enderecos', []).map((e, index) => ({ ...enderecoPayload({...e, uf:e.uf || e.estado}), id:e.id || `local-${index}`, padrao:index === 0 }));
}
export function validarEndereco(endereco) {
  const e = enderecoPayload(endereco);
  if (['logradouro','numero','bairro','cidade','uf'].some(k => !e[k])) return 'Preencha rua, número, bairro, cidade e UF.';
  if (!/^\d{8}$/.test(e.cep.replace(/\D/g,''))) return 'Informe um CEP com 8 dígitos.';
  if (!/^[A-Za-z]{2}$/.test(e.uf)) return 'Informe a sigla da UF com duas letras.';
  return null;
}
export function guardarEndereco(endereco) {
  const erro = validarEndereco(endereco); if (erro) throw new Error(erro);
  const dados = enderecoPayload(endereco); dados.uf = dados.uf.toUpperCase();
  const lista = listarEnderecos();
  const igual = lista.find(e => JSON.stringify(enderecoPayload(e)) === JSON.stringify(dados));
  const novo = {...dados, id:endereco.id || igual?.id || crypto.randomUUID()};
  return salvarLocal('enderecos', [novo, ...lista.filter(e => e.id !== novo.id)]);
}
export function removerEndereco(id) { return salvarLocal('enderecos', listarEnderecos().filter(e => e.id !== id)); }
export function definirEnderecoPadrao(id) {
  const lista = listarEnderecos();
  return salvarLocal('enderecos', [...lista.filter(e=>e.id === id), ...lista.filter(e=>e.id !== id)]);
}
