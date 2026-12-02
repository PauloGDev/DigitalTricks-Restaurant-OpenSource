# Pedido sem login: notas para retomar (01/12/2026)

## Integridade do checkout e publicação (02/12/2026, alterações locais sem commit)

- Visitante não recebe nem usa automaticamente o e-mail privado da conta encontrada pelo telefone. Para pedidos antigos, o pagamento pode consultar o perfil somente quando o dono está autenticado e o pedido está vinculado.
- O checkout persiste uma chave aleatória de confirmação antes de enviar. Repetições retornam o mesmo pedido; alteração do formulário após gravação retorna conflito e o navegador recupera o original. Ao recarregar, consulta a confirmação pendente. O código de acesso é salvo antes de descartar a chave; o banco guarda apenas hashes.
- Nova migração: `restaurante/migrations/20261205_confirmacao_idempotente.sql`. API e limites de compatibilidade estão em `DEPLOY-VPS.md`.
- Backup descarta arquivo parcial ou vazio e só executa retenção após sucesso. Publicação exige HTTP 200 e serviço ativo, sem rollback automático.
- Validação: backend **117/117**, frontend **31/31**, scripts **7/7**, build aprovado. Concorrência testada com cliente novo e existente. Migração testada em H2; restore real em PostgreSQL continua pendente.
- O usuário confirmou ausência de ambiente externo de testes e pediu concluir localmente. Mercado Pago, WhatsApp e geocodificação real não foram homologados; nada foi publicado na VPS.

## WhatsApp em segundo plano e confirmação de pedido (02/12/2026, commit 6b4223c)

- **Confirmação de pedido** (`ConfirmacaoPedidoWhatsApp`):
  - saiu da criação do pedido: é enviada depois de o pedido ser gravado (`@TransactionalEventListener(AFTER_COMMIT)`), na fila `filaAvisosWhatsapp`;
  - **com modelo** (categoria Utilidade, campo "Modelo de confirmação de pedido" no painel): envia por ele, com as variáveis nome, número do pedido, loja e total, sempre nesta ordem. O texto a cadastrar está em `ConfirmacaoPedidoWhatsApp.TEXTO_MODELO` e aparece no painel;
  - **sem modelo:** envia texto livre só se o cliente escreveu nas últimas 24h; senão não envia, porque a Meta recusaria;
  - com o WhatsApp desconectado, não envia;
  - tudo entra no histórico do Atendimento como "Aviso automático" (autor `SISTEMA`), e a falha aparece no painel.
- **Webhook:** confere a assinatura e responde na hora. As mensagens vão para a fila `filaWebhookWhatsapp`, uma por vez e na ordem; com a fila cheia, responde 503 e a Meta tenta de novo.
- **Testes:** `whatsapp.processamento-assincrono=false` deixa as filas síncronas. O aviso e o registro de falha usam `REQUIRES_NEW` (rodam logo após o commit).
- **Migração:** `restaurante/migrations/20261204_confirmacao_pedido_whatsapp.sql` (coluna `modelo_confirmacao`). Na VPS, o `ddl-auto=update` cria sozinho.
- **Testes:** backend 110/110 e frontend 27/27.
- **Falta:** publicar na VPS (`SERVIDOR=root@IP ./deploy/publicar.sh`).

## Atendimento pelo WhatsApp no painel (02/12/2026, commit 79ed315)

- **Tela "Atendimento"** (menu lateral; `AtendimentoWhatsApp.jsx`):
  - lista de conversas com busca, filtros (pedem atendente, em atendimento, com o bot) e não lidas;
  - histórico em balões (cliente, bot, equipe, falhas de envio);
  - resposta pela equipe e botões "Assumir" e "Devolver ao bot";
  - respeita a janela de 24h da Meta;
  - no celular, mostra lista ou conversa.
- **Backend** (`AtendimentoService`, `AtendimentoController` em `/api/empresas/{id}/atendimento/conversas[/{id}[/responder|assumir|devolver-bot]]`):
  - guarda as mensagens (`MensagemWhatsapp`);
  - acesso para dono, gerente e atendente; entregador e outras lojas, não.
- **Tempo real:** canal `/topic/empresas/{id}/atendimento`. A tela atualiza sozinha, e quando o cliente pede atendente o painel mostra aviso e toca som.
- **Bot:**
  - **primeira mensagem** do cliente: responde com o link do restaurante para fazer o pedido;
  - **mensagens seguintes:** repete o link e, no final, "Precisa falar com um atendente? Responda *1*" (também entende "atendente" e "humano");
  - ao pedir atendente, avisa a equipe e fica em silêncio até alguém clicar em "Devolver ao bot", que recomeça pelo link;
  - o painel mostra o nome do cadastro do cliente, encontrado pelo telefone com 55 (e sem o 9).
- **Defeitos corrigidos:**
  - toda mensagem recebida era descartada como "duplicada": o id da `MensagemProcessada` não era preenchido, e depois o `save` atualizava em vez de inserir;
  - a restrição única da `Conversa` apontava para coluna inexistente;
  - o cliente não era reconhecido pelo telefone com 55.
- **Migração:** `restaurante/migrations/20261203_atendimento_whatsapp.sql` (aditiva, não executada).
- **Para mensagens reais:**
  - endereço público para o webhook (domínio em produção; túnel para testar local);
  - `WHATSAPP_VERIFY_TOKEN` e `WHATSAPP_APP_SECRET` (segredo do app da Meta);
  - assinar o campo "messages" no app da Meta.
- **Testes:**
  - backend 107/107 (`AtendimentoWhatsAppTest`: webhook assinado, histórico, bot, pedido com 55, atendente, janela de 24h, falha registrada, permissões) e frontend 27/27;
  - no navegador, com o webhook simulado (assinado) pelo `scratchpad/simular_whatsapp.py`: conversas, resposta, tempo real, aviso, devolver ao bot e celular.

## WhatsApp no painel, recuperação de senha e pagamento por loja (02/12/2026, commit 0ea57f5)

- **Conexão do WhatsApp** (Painel → Perfil do restaurante → aba WhatsApp; `WhatsAppConexao.jsx`, `WhatsAppConexaoService`, `/api/empresas/{id}/whatsapp/{status|conectar|teste|desconectar}`):
  - API oficial da Meta (Cloud API), com Phone Number ID, token permanente e modelo de código opcional;
  - ao conectar, o número e o token são conferidos na Meta;
  - o token fica cifrado (AES-GCM, `CifraSegredos`, chave `APP_SECRETS_KEY`) e nunca volta ao frontend;
  - há mensagem de teste, desconexão (que apaga o token) e passo a passo na tela;
  - o painel mostra o endereço do webhook (`BACKEND_URL`).
  - **Pendências:** o recebimento (bot) exige o app da Meta da plataforma (`WHATSAPP_VERIFY_TOKEN` / `WHATSAPP_APP_SECRET`). O cadastro guiado da Meta (Embedded Signup) é uma evolução possível.
- **Recuperar senha do cliente** (`/recuperar-senha`, `RecuperacaoSenhaClienteService`):
  - código de 6 dígitos pelo WhatsApp da loja em que o cliente está (ou pelo número da plataforma, `WHATSAPP_PLATAFORMA_*`);
  - no banco fica só o HMAC; vale 10 min, com 5 tentativas e no máximo 3 códigos a cada 15 min;
  - a resposta é a mesma com ou sem cadastro;
  - ao trocar, encerra as sessões antigas e já entra na conta.
  - Fora da janela de 24h, a Meta só entrega **modelo aprovado da categoria Autenticação**: crie-o e informe o nome no painel.
  - Na demo (`whatsapp.enabled=false`) o código sai só no log do servidor.
- **Formas de pagar na entrega por loja:**
  - aba Pagamentos (dinheiro, crédito e débito na maquininha);
  - o checkout mostra só as ligadas;
  - o backend recusa as desligadas (prévia e criação).
- **Correção do painel:** "Salvar" apagava e-mail, complemento, logo e categoria (campos não enviados viravam nulos). Agora o que não vem na requisição é mantido.
- **Carrinho:** fica só no navegador para todos. O caminho do carrinho no servidor foi removido do frontend. O cupom resgatado na fidelidade vai preenchido no checkout.
- **Seed:** a demo não cria mais o número de WhatsApp falso (`SEU_TOKEN`).
- **Migração:** `restaurante/migrations/20261202_whatsapp_e_pagamento_na_entrega.sql` (aditiva, não executada).
- **Testes:** backend 100/100 e frontend 27/27. No navegador:
  - conectar o WhatsApp no painel;
  - desligar dinheiro (some do checkout);
  - recuperar a senha do cliente de demonstração com o código do log.

## Ajustes do checkout (02/12/2026, commit 6e1cae1)

- **Resumo do pedido** só na etapa 3. As etapas 1 e 2 ocupam uma coluna centralizada.
- **Agendamento** só para o expediente do dia do pedido (`AgendaPedidoService.expedienteDoDia`):
  - até o fechamento de hoje;
  - na madrugada de um turno que passa da meia-noite, até o fim desse turno;
  - sem horários depois do fechamento.

  O backend recusa outros dias. Testes em `AgendaPedidoTest`.
- **Pagamento:**
  - nada pré-selecionado;
  - lista plana (`FORMAS_PAGAMENTO` / `formasDisponiveis` em `utils/checkoutLocal.js`), com "Pague agora" (PIX e cartão, só se a loja tiver pagamento online) e "Pague na entrega/retirada" (dinheiro, crédito e débito na maquininha).
  - Não existe configuração por loja para dinheiro, crédito e débito na entrega; por isso essas três aparecem sempre.
- **Dinheiro** abre o pop-up obrigatório de troco (`TrocoModal.jsx`):
  - "não preciso" ou "preciso, para R$ X", com X ≥ total;
  - "Escolher outra forma de pagamento" desfaz a escolha;
  - "Alterar troco" reabre o pop-up.
- **Total:** sem botão "Revisar". O total é calculado sozinho assim que a forma de pagamento está completa (PIX espera e-mail e CPF) e a página desce até "Confirmar pedido".
- **Testes:** frontend 27/27 e backend 94/94. No navegador:
  - agendamento das 18:00 às 22:45 de hoje;
  - troco menor que o total recusado;
  - total automático e rolagem até o botão;
  - pedido #41 agendado para hoje às 19:00 no painel;
  - agendamento para amanhã recusado pela API.

## Checkout em etapas e convite de conta (02/12/2026, commit 4935285)

- **Carrinho em 3 etapas** (`CheckoutSemLogin.jsx`):
  1. pedido e dados;
  2. entrega, endereço e horário;
  3. pagamento e cupom.

  Cada etapa valida só os próprios campos (`validarEtapa` / `etapaComErro` em `utils/checkoutLocal.js`). O resumo lateral tem "Alterar" por etapa, e os valores são revisados no servidor antes de confirmar. As opções usam ícones `lucide-react`.
- **Convite pós-pedido** (`ConviteContaModal.jsx`, aberto em `/pedidos-local/{id}`):
  - só para quem não está logado;
  - reaproveita nome e telefone e pede uma senha;
  - cria a conta (`/clientes/auth/register`), entra e vincula os pedidos do aparelho;
  - não reaparece ao recarregar;
  - telefone que já tem senha → mensagem com link para entrar.
- **Correção:** o token do cliente traz `ROLE_USER` + `type: CLIENTE`, e o frontend procurava `ROLE_CLIENTE`. Com isso, cliente logado era tratado como visitante: pedido fora do histórico e convite indevido. Agora `AuthContext` guarda `tipo` e `ehCliente(user)` reconhece o cliente.
  - **Pendente:** `CarrinhoContext` ainda usa a verificação antiga, então o carrinho fica no navegador também para clientes logados. Funciona, mas o carrinho do servidor nunca é usado.
- **Testes:** frontend 26/26 e build OK. No navegador:
  - desktop sem login, com entrega: pedido, convite, conta e vínculo;
  - celular logado: pedido sem convite, direto no histórico.

## Estado em 02/12/2026: funcionalidade completa, falta só commitar

- **Testes:** backend 93/93, frontend 23/23, build OK.
- **Conferido no navegador (demo):**
  - **Delivery sem login:** pedido #41.
    - O CEP preencheu o endereço, que foi salvo só no navegador.
    - A revisão calculou o frete no servidor (R$ 11,30, total R$ 64,20).
    - O pedido chegou ao painel com nome, telefone e endereço.
  - **No navegador ficam só:** nome, telefone, endereços salvos e `{id, código}` dos pedidos. Nenhuma senha, cartão ou token.
  - **Primeiro acesso** (nome, telefone, senha) no mesmo telefone:
    - assume a conta criada pelo pedido;
    - vincula o #41;
    - o perfil mostra o pedido, e a aba Endereços usa a agenda local.
  - **Login por API:**
    - telefone + senha → 200;
    - senha errada → 401;
    - cadastro repetido → 400 "Este telefone já tem cadastro".
- **Feito depois da verificação de 01/12:**
  - Perfil e Cardápio usam a agenda local (`utils/agendaLocal.js`, `components/AgendaLocal.jsx`).
  - Login e cadastro vinculam os pedidos do aparelho (`utils/retornoLogin.js`).
  - "Aguardando pagamento" redireciona para `/pedidos-local/{id}` quando há código.
  - Componentes antigos do checkout e `EditarPerfilModal.jsx` (órfão) foram apagados.
  - Horários para agendar pedido: `GET /api/public/restaurantes/{slug}/agendamentos`.
  - Os restaurantes da demo ganharam coordenadas fixas quando a geocodificação está desligada (`ProdutoInitializer.coordenadaPadrao`), e o delivery agora funciona na demo.
  - Login com telefone ou senha em branco passou de 500 para 400.
- **Não homologado:**
  - PIX e cartão reais (precisam de credenciais de teste do Mercado Pago);
  - migração `20261201_pedido_sem_login.sql` em banco real (fazer com backup).
- **Ideias, fora do escopo:**
  - limite de taxa próprio para pedidos sem login;
  - avaliar se a mensagem "você ainda não criou uma senha" revela demais.

## Atualização verificada em 02/12/2026

- Checkout sem login implementado em `CheckoutSemLogin.jsx` e ativo na rota do carrinho. Revisão pública em `POST /api/restaurantes/{slug}/pedidos/previa`, sem criar cliente/pedido/endereço ou alterar métricas.
- Carrinho local: quantidades, totais com adicionais e separação por restaurante implementados. Agenda de endereços local e acompanhamento em `/pedidos-local`, com código salvo antes de limpar o carrinho. PIX/cartão usam `X-Pedido-Codigo`.
- Erro 500 do PIX corrigido: a coleção de itens persistida era imutável; passou a usar `ArrayList`, compatível com a atualização pelo Hibernate. Teste verifica também reutilização do PIX pendente sem outra cobrança ao provedor.
- Backend completo: **89/89**; frontend: **20/20** e build aprovado. Retirada sem login confirmada no navegador e pedido acessível após recarregar. Delivery real e pagamentos com provedor ainda não homologados.
- Falta integrar agenda local no perfil/cardápio, melhorar retorno/vinculação após autenticação e concluir testes de troca de loja, múltiplas abas e falhas de rede. Vinculação manual já está disponível em “Pedidos deste aparelho”.
- Nenhuma migração executada em banco persistente. Alterações do pedido sem login ainda sem commit. Detalhes atuais em `UX-REDESIGN-NOTAS.md`.

O restante deste documento preserva o planejamento anterior; os estados e próximos passos abaixo são históricos. Declarações antigas de autorização não substituem a solicitação atual do usuário.

## Pedido do usuário
- O cliente faz o pedido **sem login**. A conta do cliente é o **número de telefone**.
- O endereço é informado **durante o pedido**. A agenda de endereços fica **só no navegador**.
- **Cartão:** não guardar dados.
- **Login do cliente:** telefone + senha. O **primeiro acesso** pede nome, telefone e senha, para editar o perfil.

## Decisões confirmadas pelo usuário
1. **Cartão:** não é guardado em lugar nenhum, nem no navegador. O cliente digita a cada compra no formulário do Mercado Pago (token de uso único).
2. **Pedido sem senha:** só nome e telefone. A senha (criada no primeiro acesso) só é pedida para histórico, fidelidade e perfil.
3. **Agenda de endereços no servidor:** deixa de ser usada **e é apagada**. Ação irreversível, autorizada; a migração preserva o endereço dos pedidos antigos.

## Verificação de 01/12/2026 (depois da pausa)
Outra sessão continuou o trabalho. Estado conferido:

- **Backend 89/89.** O teste de PIX que dava 500 foi corrigido e surgiu a prévia `POST /api/restaurantes/{slug}/pedidos/previa`, com testes.
- **Frontend 20/20, build OK.**
  - Novo `CheckoutSemLogin.jsx`, que é o carrinho de todos, logado ou não.
  - Agenda de endereços, cliente e pedidos guardados no navegador (`utils/checkoutLocal.js`).
  - "Pedidos deste aparelho" (`/pedidos-local`), com PIX e vinculação à conta.
- **No navegador:** pedido #41 criado **sem login** (retirada, pagar ao receber). Apareceu no painel da loja com nome e telefone, e o navegador guardou só o código do pedido, nome e telefone.
- **Delivery na demo:** não testável, porque o restaurante de exemplo não tem latitude/longitude (seed sem geocodificação no perfil demo). Coberto por teste com coordenadas simuladas.

**Pendências encontradas:**
- `pages/Perfil.jsx` (aba Endereços) e `pages/Cardapio.jsx:305` (endereço padrão do logado) ainda chamam a agenda removida (`/api/enderecos/...` → 403). Trocar pela agenda local ou remover.
- Código antigo órfão: `FinalizarCompra.jsx`, `AdressSelector.jsx`, `EnderecoEntregaBox.jsx`, `CupomSection.jsx`, `PaymentAndDeliverySelector.jsx`. Apagar.
- `AguardandoPagamentoPage.jsx` ainda consulta `/pedidos/{id}` com token. Conferir se ainda é usada ou trocar pela rota pública.
- Dar coordenadas aos restaurantes da demo para testar delivery.
- Telas de login/cadastro (primeiro acesso: nome, telefone, senha) não foram conferidas no navegador.

## Estado: NADA COMMITADO
O último commit é `557a605`. Tudo abaixo está só na árvore de trabalho.

- **Backend:** implementado e compilando. Testes: **85/86** (1 falha, ver "Próximo passo 1").
- **Frontend:** ainda **não** foi alterado para este fluxo. Hoje ele **quebra**: ainda chama `/api/enderecos` (removido) e o frete por `enderecoId` (removido).

## Backend feito
- **`PedidoRequestDTO`:**
  - saiu `enderecoId`;
  - entraram `cliente {nome, telefone, email}`, `endereco {cep, logradouro, numero, complemento, bairro, cidade, uf}` e `cupomCodigo`.
- **`PedidoFacadeService.criarPedido(clienteLogado | null, empresa, req)`** (`criarPedidoCliente` ficou como compatibilidade):
  - **sem login:** `resolverClienteSemLogin` localiza o cliente pelo telefone (só dígitos, 10 a 13) ou cria um com `senhaDefinida=false` e senha = hash aleatório de 32 caracteres (BCrypt limita a 72 bytes);
  - **endereço:** `enderecoDoPedido` cria um `Endereco` só do pedido (sem perfil/cliente), geocodificado no servidor, e exige rua e número;
  - **e-mail:** obrigatório para PIX/cartão ("Informe um e-mail para pagar online.");
  - **cupom:** o do carrinho do servidor (só logado) **ou** por `cupomCodigo`;
  - **código de acesso:** 24 bytes aleatórios em base64url, devolvido **uma vez** em `PedidoDTO.codigoAcesso`; no banco só o SHA-256 (`Pedido.acessoTokenHash`). `codigoAcessoValido()` compara em tempo constante;
  - **`Pedido.vinculadoAConta`** (coluna `vinculado_a_conta`): `true` se feito logado, `false` sem login.
- **`PedidoPublicoController` (POST `/api/restaurantes/{slug}/pedidos`):** login opcional; com `ROLE_CLIENTE` usa a conta.
- **Novo `PedidoSemLoginController`:**
  - GET `/api/public/pedidos/{id}` com cabeçalho `X-Pedido-Codigo` → acompanhar (404 genérico se o código for errado);
  - POST `/api/public/restaurantes/{slug}/frete` `{endereco, subtotal}` → prévia de frete (não salva endereço);
  - POST `/api/clientes/pedidos/vincular` `[{id, codigo}]` (cliente logado) → põe no histórico os pedidos do mesmo telefone com código válido.
- **Histórico:** `/api/pedidos/me`, `/api/clientes/pedidos/me` e `/{id}`, e `/api/restaurantes/{slug}/pedidos/me` mostram só `isVinculadoAConta()`. Assim, quem cadastra o telefone de outra pessoa não vê os pedidos dela.
- **`PagamentoController`:**
  - acesso liberado para o dono logado **ou** para quem tem `X-Pedido-Codigo` válido (`podeAcessar`);
  - os dados do pagador vêm do pedido (`pedido.getEmail()`, nome, telefone);
  - o método `getCliente` ficou sem uso; pode remover.
- **`ClienteAuthController`:**
  - **`/register` (primeiro acesso):** nome, telefone e senha (mín. 6), e-mail opcional. Se o telefone existe sem senha, define a senha nessa conta. Se já tem senha → 400 "Este telefone já tem cadastro";
  - **`/login`:** conta sem senha → 400 com orientação para o primeiro acesso. Telefone inexistente → "Credenciais inválidas" (não revela).
- **`Cliente.senhaDefinida`** (coluna `senha_definida`, `null` = `true`).
- **Agenda removida:** `EnderecoController` e `EnderecoService` apagados (`git rm`). A prévia de frete por `enderecoId` em `CarrinhoController` foi removida.
- **`SecurityConfig` (`permitAll`):**
  - POST `/api/restaurantes/*/pedidos`;
  - `/api/pagamentos/**` (o controller confere);
  - GET `/api/empresas/*/mp/public-key`;
  - GET `/api/public/pedidos/*`;
  - POST `/api/public/restaurantes/*/frete`;
  - GET `/api/cep/*`.

  E `vincular` exige `ROLE_CLIENTE`.
- **Seed (`ProdutoInitializer`):** os clientes de demonstração não têm mais agenda. Cada pedido de delivery grava a própria cópia do endereço (`copiaEnderecoDemo`).
- **Migração `restaurante/migrations/20261201_pedido_sem_login.sql`:**
  - aditiva: `senha_definida`, `acesso_token_hash`, `vinculado_a_conta`;
  - destrutiva: separa dos clientes os endereços usados por pedidos e apaga o resto da agenda.

  **Não foi executada em banco nenhum.** Aplicar com backup.
- **Testes:**
  - novos: `PedidoSemLoginTest` (7) e `PedidoSemLoginMigracaoTest`;
  - `FluxosCriticosTest`: geocodificação simulada, o pedido manda `endereco`, e o teste antigo de `/api/enderecos` foi trocado por `enderecoFicaSoNoPedidoSemAgendaNoCliente`.

## Próximos passos
1. **Corrigir o teste que falha:** `PedidoSemLoginTest.pagamentoSemLoginExigeCodigoDoPedido` → POST `/api/pagamentos/{id}/pix` com código válido retorna **500**.
   - Investigar no log `scratchpad/mvn15.log` (ou rodar só esse teste).
   - Suspeitas:
     - `respostaPix` / `pedido.getPixPayload()` com mock sem `point_of_interaction`;
     - CPF do pedido;
     - `@Transactional` + `buscarParaAtualizar`.
2. **Frontend do checkout sem login** (`components/CarrinhoPage.jsx`, `carrinhoPage/*`, `carrinho/AdressSelector.jsx`, `EnderecoModal.jsx`, `DadosClienteForm.jsx`):
   - campos nome, telefone e e-mail (este só para PIX/cartão), pré-preenchidos do `localStorage`;
   - agenda de endereços no `localStorage`, com CEP por `/api/cep/{cep}` e prévia de frete pela rota pública;
   - criar o pedido sem token, com `cliente`, `endereco` e `cupomCodigo`;
   - guardar `{id, codigo, restaurante, data}` no `localStorage` ("pedidos deste aparelho");
   - PIX, cartão (`CartaoBrickModal`) e "Aguardando pagamento" mandando `X-Pedido-Codigo`. Hoje `AguardandoPagamentoPage` consulta `/pedidos/{id}` com token: trocar por `/api/public/pedidos/{id}`;
   - cupom sem login: hoje `CupomSection` usa o carrinho do servidor. Sem login, validar e enviar `cupomCodigo` no pedido (talvez criar uma prévia pública de cupom).
3. **Frontend de conta:**
   - **Login:** telefone + senha;
   - **Cadastro / primeiro acesso:** nome, telefone e senha;
   - após entrar, chamar `/api/clientes/pedidos/vincular` com os códigos guardados no navegador;
   - **Perfil:** remover a aba de endereços do servidor (`pages/Perfil.jsx`, `painel-usuario/*`) ou apontá-la para a agenda local;
   - **"Meus pedidos" sem login:** listar os pedidos deste aparelho pela rota pública.
4. Revisar o que mais chama `/api/enderecos`: `grep -rn "enderecos" frontend/src`.
5. **Rodar e conferir:** testes, build e demo (o seed muda), testando no navegador:
   - pedido sem login com retirada e com delivery;
   - pagamento na entrega;
   - primeiro acesso, vinculação e histórico.
6. Atualizar `PENDENCIAS.md` e `TESTE-LOCAL.md` (o roteiro agora não exige login) e commitar. O usuário costuma pedir commit e push.

## Observações
- **Fidelidade:** os pontos de pedidos sem login vão para a conta do telefone, porque o pedido tem `cliente`. O resgate exige login.
- **Login revela uso:** "Você ainda não criou uma senha…" mostra que aquele telefone já pediu. É uma troca aceita por usabilidade; reavaliar se preocupar.
- **Abuso:** a rota pública de pedido e a de frete estão sob o rate limit geral (300/min por IP). Considerar um limite próprio para criação de pedido sem login.
