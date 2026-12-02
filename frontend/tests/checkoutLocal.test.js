import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCarrinhoLocal, alterarItemLocal, lerCarrinho, gravarCarrinho } from '../src/utils/carrinhoLocal.js';
import { guardarEndereco, listarEnderecos, definirEnderecoPadrao, removerEndereco } from '../src/utils/agendaLocal.js';
import { destinoInterno, vincularPedidosLocais } from '../src/utils/retornoLogin.js';
import { salvarLocal } from '../src/utils/checkoutLocal.js';
import { salvarPedidoLocal, lerLocal, itensPayload, validarCheckout, cabecalhosPedido, enderecoPayload } from '../src/utils/checkoutLocal.js';

test('quantidades recalculam total incluindo adicionais e respeitam limites', () => {
  const itens = [{ id:'a', produtoId:1, precoUnitario:37.5, quantidade:2 }, { id:'b', precoUnitario:10, quantidade:1 }];
  assert.equal(montarCarrinhoLocal(alterarItemLocal(itens, 'a', 1)).total, 122.5);
  assert.equal(alterarItemLocal(itens, 'b', -1)[1].quantidade, 1);
  assert.equal(alterarItemLocal([{id:'a',quantidade:100}], 'a', 1)[0].quantidade, 100);
  assert.equal(itens[0].quantidade, 2);
});
test('pedido persiste somente acesso e identificação, preservando código após consulta', () => {
  const data = new Map(); const storage = {getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,v)};
  salvarPedidoLocal({id:42,codigoAcesso:'segredo',cpf:'123',email:'teste',total:50,token:'cartao'}, 'loja-a', storage);
  salvarPedidoLocal({id:42,status:'RECEBIDO'}, 'loja-a', storage);
  const saved = lerLocal('pedidos', [], storage);
  assert.equal(saved.length, 1);
  assert.deepEqual(Object.keys(saved[0]).sort(), ['codigo','data','id','restaurante']);
  assert.equal(saved[0].codigo, 'segredo');
  assert.equal(JSON.parse(data.get('geste_pedidos_locais'))[0].restaurante, 'loja-a');
});
test('armazenamento indisponível mantém código em memória e sinaliza falha', () => {
  const storage = {getItem:() => {throw Error();},setItem:() => {throw Error();}};
  assert.equal(salvarPedidoLocal({id:43,codigoAcesso:'local'},'loja-b',storage),false);
  assert.equal(lerLocal('pedidos', [], storage)[0].codigo,'local');
});
test('cabeçalhos não enviam Bearer null nem misturam código e conta', () => {
  assert.deepEqual(cabecalhosPedido(-1, 'codigo', 'token'), {'X-Pedido-Codigo':'codigo'});
  assert.deepEqual(cabecalhosPedido(-1, null, 'token'), {Authorization:'Bearer token'});
  assert.deepEqual(cabecalhosPedido(-1), {});
});
test('payload envia escolhas e quantidades, sem confiar nos preços locais', () => {
  const [item] = itensPayload([{produtoId:'10',quantidade:2,precoUnitario:1,opcionais:[{id:4,itens:[{id:8,quantidade:2,precoExtra:1}]}]}]);
  assert.equal(item.produtoId,10); assert.equal(item.precoUnitario,undefined);
  assert.deepEqual(item.opcionais[0].itens,[{itemId:8,quantidade:2}]);
  assert.equal(enderecoPayload({logradouro:' Rua A ',latitude:1,id:9}).logradouro,'Rua A');
  assert.equal(enderecoPayload({id:9}).id,undefined);
});
test('retirada aceita nome e telefone; entrega e pagamento online exigem dados adicionais', () => {
  const base={cliente:{nome:'Ana',telefone:'(85) 99999-0000'},itens:[{}],tipoEntrega:'RETIRADA',tipoPagamento:'PAY_ON_DELIVERY',metodo:'CREDIT_CARD'};
  assert.equal(validarCheckout(base),null);
  assert.match(validarCheckout({...base,tipoEntrega:'DELIVERY'}),/endereço/);
  assert.match(validarCheckout({...base,tipoPagamento:'PIX'}),/e-mail/);
  assert.match(validarCheckout({...base,tipoPagamento:'PIX',cliente:{...base.cliente,email:'ana@example.com'}}),/CPF/);
  assert.equal(validarCheckout({...base,tipoPagamento:'PIX',cliente:{...base.cliente,email:'ana@example.com'},cpf:'529.982.247-25'}),null);
});

const storageNovo = () => {
  const data = new Map();
  return {getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,String(v)), removeItem:k=>data.delete(k)};
};
test('lojas e abas compartilham só o carrinho do mesmo restaurante; limpeza não ressuscita legado', () => {
  const storage=storageNovo();
  storage.setItem('carrinho_last_rest','a');storage.setItem('carrinho_local',JSON.stringify([{id:'antigo'}]));
  assert.deepEqual(lerCarrinho('a',storage),[{id:'antigo'}]);
  gravarCarrinho('b',[{id:'b'}],storage); storage.setItem('carrinho_last_rest','b');
  assert.deepEqual(lerCarrinho('a',storage),[{id:'antigo'}]);
  gravarCarrinho('a',[],storage);
  assert.deepEqual(lerCarrinho('a',storage),[]);
  assert.deepEqual(lerCarrinho('b',storage),[{id:'b'}]);
  gravarCarrinho('b',alterarItemLocal([{id:'b',quantidade:1}], 'b', 1),storage);
  assert.equal(lerCarrinho('b',storage)[0].quantidade,2);
});
test('agenda usa o mesmo formato no checkout e perfil, preserva padrão e valida campos', () => {
  globalThis.localStorage=storageNovo();
  const endereco={cep:'60000-000',logradouro:'Rua A',numero:'1',bairro:'Centro',cidade:'Fortaleza',uf:'ce'};
  assert.throws(()=>guardarEndereco({...endereco,cep:'1'}),/CEP/);
  guardarEndereco(endereco); guardarEndereco({...endereco,logradouro:'Rua B'});
  let lista=listarEnderecos(); assert.equal(lista[0].uf,'CE'); assert.equal(lista.length,2);
  const idA=lista[1].id; definirEnderecoPadrao(idA); assert.equal(listarEnderecos()[0].id,idA);
  guardarEndereco({...listarEnderecos()[0],numero:'2'});
  assert.equal(listarEnderecos().length,2); assert.equal(listarEnderecos()[0].numero,'2');
  removerEndereco(idA); assert.equal(listarEnderecos().length,1); assert.equal(listarEnderecos()[0].padrao,true);
  delete globalThis.localStorage;
});
test('retorno de login recusa destinos externos e vincula em lotes aceitos pela API', async () => {
  assert.equal(destinoInterno('//exemplo.com'),null);assert.equal(destinoInterno('/\\exemplo.com'),null);
  assert.equal(destinoInterno('/pedidos-local/42'),'/pedidos-local/42');
  globalThis.localStorage=storageNovo();
  salvarLocal('pedidos',Array.from({length:205},(_,i)=>({id:i,codigo:`c${i}`})));
  const lotes=[];
  globalThis.window={fetch:async(url,req)=>{lotes.push(JSON.parse(req.body));return {ok:true,status:200,json:async()=>({vinculados:JSON.parse(req.body).length})};}};
  try { assert.equal(await vincularPedidosLocais('teste'),205); assert.deepEqual(lotes.map(l=>l.length),[100,100,5]); }
  finally {delete globalThis.window; delete globalThis.localStorage;}
});

import { validarEtapa, etapaComErro, convitePosPedido } from '../src/utils/checkoutLocal.js';

test('cada etapa do checkout valida só os próprios campos e aponta a primeira com problema', () => {
  const base = { cliente:{nome:'Ana',telefone:'(85) 98888-7777',email:''}, endereco:{}, tipoEntrega:'RETIRADA', tipoPagamento:'PAY_ON_DELIVERY', metodo:'CREDIT_CARD', cpf:'', itens:[{id:1}] };
  assert.equal(etapaComErro(base), null);
  assert.equal(validarEtapa(0, {...base, cliente:{nome:'',telefone:''}}), 'Informe seu nome.');
  assert.equal(validarEtapa(1, {...base, cliente:{nome:'',telefone:''}}), null);
  const entrega = {...base, tipoEntrega:'DELIVERY'};
  assert.equal(validarEtapa(0, entrega), null);
  assert.equal(validarEtapa(1, entrega), 'Complete o endereço de entrega.');
  assert.deepEqual(etapaComErro(entrega), {etapa:1, erro:'Complete o endereço de entrega.'});
  assert.deepEqual(etapaComErro({...base, tipoPagamento:'PIX', cliente:{...base.cliente, email:'a@b.co'}}), {etapa:2, erro:'Informe seu CPF para pagar com PIX.'});
  assert.equal(etapaComErro({...base, itens:[]}).etapa, 0);
});
test('convite de conta após o pedido só para quem não está logado e leva apenas nome, telefone e e-mail', () => {
  const cliente = { nome:' Ana ', telefone:'(85) 98888-7777', email:'', endereco:'Rua X', cpf:'123' };
  assert.deepEqual(convitePosPedido(cliente, false), { nome:'Ana', telefone:'85988887777', email:'' });
  assert.equal(convitePosPedido(cliente, true), null);
  assert.equal(convitePosPedido({ nome:'Ana', telefone:'123' }, false), null);
  assert.equal(convitePosPedido({ nome:'', telefone:'85988887777' }, false), null);
});

import { ehCliente } from '../src/utils/checkoutLocal.js';

test('cliente logado é reconhecido pelo tipo do token (o papel no token do cliente é ROLE_USER)', () => {
  assert.equal(ehCliente({ tipo:'CLIENTE', roles:['ROLE_USER'] }), true);
  assert.equal(ehCliente({ roles:['ROLE_CLIENTE'] }), true);
  assert.equal(ehCliente({ tipo:null, roles:['ROLE_ADMIN'] }), false);
  assert.equal(ehCliente(null), false);
});

import { FORMAS_PAGAMENTO, formasDisponiveis } from '../src/utils/checkoutLocal.js';

test('pagamento: nada pré-selecionado, só formas aceitas pela loja e troco obrigatório no dinheiro', () => {
  assert.deepEqual(formasDisponiveis(false), ['DINHEIRO','CREDITO_ENTREGA','DEBITO_ENTREGA']);
  assert.deepEqual(formasDisponiveis(true), ['PIX','CARTAO_ONLINE','DINHEIRO','CREDITO_ENTREGA','DEBITO_ENTREGA']);
  assert.deepEqual(formasDisponiveis(false, {aceitaDinheiro:false, aceitaDebitoEntrega:false}), ['CREDITO_ENTREGA']);
  assert.deepEqual(formasDisponiveis(true, {aceitaDinheiro:false, aceitaCreditoEntrega:false, aceitaDebitoEntrega:false}), ['PIX','CARTAO_ONLINE']);
  const base = { cliente:{nome:'Ana',telefone:'85988887777',email:''}, tipoEntrega:'RETIRADA', itens:[{id:1}] };
  assert.equal(validarEtapa(2, {...base, tipoPagamento:''}), 'Escolha a forma de pagamento.');
  const dinheiroSemResposta = {...base, ...FORMAS_PAGAMENTO.DINHEIRO, trocoDecidido:false};
  assert.equal(validarEtapa(2, dinheiroSemResposta), 'Informe se vai precisar de troco.');
  assert.equal(validarEtapa(2, {...dinheiroSemResposta, trocoDecidido:true}), null);
  assert.equal(validarEtapa(2, {...base, ...FORMAS_PAGAMENTO.DEBITO_ENTREGA}), null);
});
