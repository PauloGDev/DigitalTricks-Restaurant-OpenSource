# Plano de execução — Geste

## Pendências atuais — levantamento de 03/12/2026

Lista mais recente do que falta. Seções mais abaixo preservam o histórico. Estados: `[ ]` pendente; `[/]` em andamento.

### 1. Dashboard no padrão novo — concluído em 03/12/2026

- [x] Todas as telas do dashboard no padrão (`DashboardUI.jsx` e `dashboard-ui.css`), incluindo o quadro de Pedidos e a janela de pedido presencial. Conferido na demo no desktop, nos dois temas, e no celular. Detalhes em [UX-REDESIGN-NOTAS.md](UX-REDESIGN-NOTAS.md).
- [ ] Não conferido na tela: janelas de confirmação de etapa, cancelamento, entregador e saída para entrega no tema novo (abrir muda dados da demo); TV da cozinha não foi alterada.

### 2. Sistema de notificação — primeira versão feita em 03/12/2026

Feito:

- [x] **Para o restaurante (sino do painel):** histórico salvo no navegador por restaurante (últimos 100), lida/não lida por aviso, filtro Todas/Não lidas, ícone por tipo, horário relativo e clique que leva à seção certa (Pedidos ou Atendimento). Tipos: novo pedido, problemas de pagamento, cliente pedindo atendente e nova mensagem do cliente numa conversa com a equipe. Som, aviso do sistema (aba em segundo plano) e toast conforme as preferências. Código em `frontend/src/utils/notificacoesPainel.js`, `context/RestaurantNotificationContext.jsx` e `components/dashboard/DashboardNotifications.jsx`.
- [x] **Para o cliente:** aviso pelo WhatsApp (e e-mail, se ligado) quando o pedido é aceito, fica pronto para retirada ou mesa, sai para entrega, é entregue/retirado ou cancelado. Sem modelo aprovado na Meta, só envia a quem escreveu nas últimas 24h; com o modelo de status cadastrado, envia sempre. Os avisos aparecem no histórico do Atendimento. Backend em `restaurante/.../notificacao/` (evento publicado em `PedidoStatusService`).
- [x] **Atendimento:** o backend passou a marcar a mensagem do cliente (`MENSAGEM_CLIENTE`) e a situação da conversa no evento em tempo real.
- [x] **Preferências:** aba Perfil → Notificações. "Neste aparelho": som, aviso do navegador (com pedido de permissão e aviso de teste) e tipos de aviso, salvos no navegador. "Avisos para os clientes": canais, situações e nome do modelo da Meta, salvos no servidor (`GET/PUT /api/empresas/{id}/notificacoes/preferencias`, tabela `preferencia_notificacao`, migração `20261203_preferencias_notificacao.sql`).

Falta:

- [x] **Pedido parado sem aceite** (03/12/2026): job a cada minuto avisa a equipe no sino quando um pedido fica em "Recebido" além do limite (padrão 5 min, configurável em Perfil → Notificações; 0 desliga). Conta a partir da entrada em "Recebido" e, nos agendados, de quando aparecem para a equipe. Um aviso por pedido (coluna `pedido.alerta_aceite_em`).
- [ ] **Outros atrasos e estoque:** atraso no preparo ou na entrega (limite por etapa) e estoque baixo (depende do estoque das Etapas 04/05).
- [x] **Notificações por usuário** (03/12/2026): conexão em tempo real só com usuário do painel logado; histórico do sino e preferências guardados por usuário (outro usuário no mesmo navegador não vê nem marca os avisos do anterior); ao sair, a conexão fecha, os avisos abertos somem e eventos atrasados não tocam som.
- [ ] **Histórico no servidor:** o histórico de cada usuário ainda fica no navegador; em outro computador ele começa vazio.
- [ ] **Aviso com o painel fechado:** notificação push (service worker) para avisar mesmo sem nenhuma aba do painel aberta.
- [ ] **Modelo de status na Meta:** o restaurante precisa criar e aprovar o modelo (texto mostrado na aba Notificações) para avisar clientes fora da janela de 24h.
- [ ] **E-mail aos clientes:** depende do SMTP configurado na produção; sem ele, os envios falham em silêncio (só no log).
- [ ] **Homologação real:** testar com WhatsApp conectado de verdade, aviso do navegador em celular (Android/iOS) e e-mail real.
- [x] **Contador de conversas não lidas** no item Atendimento do menu lateral (03/12/2026), atualizado em tempo real e a cada minuto.

### 3. Para a produção receber clientes reais

- [ ] **Primeiro restaurante:** a produção ainda não tem restaurante cadastrado (cadastro em "Quero ser parceiro").
- [ ] **Credenciais no servidor** (arquivo de segredos da VPS, fora do repositório):
  - Mercado Pago: PIX e cartão online, webhook e `MP_WEBHOOK_SECRET`;
  - Cloudinary: envio de fotos dos produtos;
  - SMTP: e-mails;
  - WhatsApp: segredo do app e token de verificação do webhook, para o bot receber mensagens.
- [ ] **Homologação com contas reais:** PIX, cartão, cancelamento e estorno no Mercado Pago (P05); bot e confirmação no WhatsApp; SMTP (W03); frete por distância com geocodificação real.
- [ ] **Revisão logada em produção:** fluxos do painel só foram testados na demo local.

### 4. Segurança e operação

- [ ] **Backup fora da VPS:** o backup diário existe e foi restaurado com sucesso num banco de teste, mas fica no mesmo servidor.
- [ ] **Monitoramento:** aviso quando o site ou a API caírem.
- [ ] **HSTS:** obrigar o navegador a usar sempre HTTPS.
- [ ] **Sessão do painel e papéis da equipe:** revisar (S06, A02).
- [ ] **LGPD:** tratar as pendências levantadas na análise de produção de 02/12/2026.

### 5. Produto e comercial (dependem de decisão do dono)

- [ ] **Planos e cobrança:** não há cobrança implementada. O site mostra "plano anual com 20% de desconto" e limites de pedidos por mês que o sistema não aplica. Definir o canal e o horário do suporte prometido nos planos (Etapa 07).
- [ ] **WhatsApp, próximos passos:** status de entrega das mensagens; aviso de loja fechada e conversa travada; avisos de status do pedido (ver item 2); mídia e botões; provedor de tecnologia da Meta.
- [x] **Pedido na mesa — conta e garçom** (03/12/2026): mesas cadastradas no servidor (tela Mesas e QR Code; lista antiga do navegador migra sozinha); comanda por mesa que junta os pedidos até a conta ser fechada; no cardápio da mesa o cliente chama o garçom, vê a conta (total, já pago pelo celular, a pagar) e pede a conta escolhendo cartão, dinheiro ou PIX; no painel, tela Mesas com situação de cada mesa, aviso no sino e contador no menu, atender chamado e fechar a conta (pedidos a pagar no local ficam pagos). Fechar conta: dono ou gerente. Migração `20261204_mesas_comandas.sql`.
- [ ] **Mesa, próximos passos:** dividir a conta entre pessoas; transferir pedidos entre mesas; folha de QR Codes para imprimir todas as mesas de uma vez; no checkout pela mesa, deixar só "Na mesa" (hoje usa "Retirar no local" com a mesa preenchida); permitir que o atendente feche a conta, se o dono quiser.
- [ ] **Qualidade do código:** o lint aponta regras antigas (prop-types ausentes e dependências de hooks); corrigir com cuidado, porque mexer nas dependências pode mudar o comportamento das telas.

---

> Atualização de contexto em 27/11/2026: este arquivo preserva o levantamento original. O estado recente das etapas 01/02, os testes atuais (50 backend e 9 frontend) e as pendências de continuidade estão em [HANDOFF-PROJETO.md](HANDOFF-PROJETO.md) e [ROADMAP.md](ROADMAP.md). Os números de 15/11 abaixo são históricos; itens antigos não foram automaticamente considerados concluídos.

Autorizado em 14/11/2026. Estados: `[ ]` pendente; `[/]` em execução; `[x]` implementado e verificado. Integrações reais e infraestrutura externa serão identificadas separadamente.

## Segurança e integridade

- [/] S01 — Isolar notificações por restaurante e autorizar assinaturas STOMP.
- [/] S02 — Validar vínculo e papel nas APIs administrativas por empresa.
- [/] S03 — Isolar carrinhos guest por sessão e empresa.
- [/] S04 — Recalcular frete, descontos e validar itens no servidor.
- [/] S05 — Consolidar checkout ativo e remover caminhos mortos.
- [/] S06 — Harmonizar roles globais e papéis da equipe.

## Configuração e pagamento

- [/] P01 — Padronizar URL da API em todas as telas.
- [/] P02 — Unificar configuração/inicialização Mercado Pago.
- [/] P03 — Tratar falha, autenticidade, repetição e estorno de webhooks.
- [/] P04 — Alinhar divulgação comercial ao pagamento implementado (boleto).
- [ ] P05 — Homologar PIX/cartão/cancelamento/estorno em sandbox com credenciais do provedor.

## Fidelidade

- [x] F01 — Persistir configuração geral e aplicar regras configuradas.
- [/] F02 — Estatísticas reais, sem números demonstrativos.
- [/] F03 — Consistência de níveis, resgates e estornos, inclusive concorrência.

## Acesso e mensagens

- [/] A01 — Recuperação de senha com email real, URL configurável e expiração.
- [/] A02 — Refresh de sessão, revogação e logout.
- [/] A03 — Proteção contra abuso nas rotas públicas e autenticação.
- [/] W01 — Webhook WhatsApp acessível com validação de autenticidade.
- [ ] W02 — Inbox de atendimento humano e fluxo de pedido pelo bot.
- [ ] W03 — Homologação externa de WhatsApp e SMTP.

## Operação e produto

- [/] O01 — Gestão de entregadores e atribuição ao pedido.
- [/] O02 — Rastreamento de entrega com atualização autorizada de localização.
- [/] O03 — Pedidos agendados.
- [/] O04 — Relatórios CSV/PDF.
- [ ] O05 — Cobrança recorrente dos planos anunciados.

## Qualidade e infraestrutura

- [/] Q01 — Perfis dev/test/prod, banco persistente e migrações.
- [ ] Q02 — Procedimento de backup/restauração e configuração de deploy.
- [/] Q03 — Testes de autorização, checkout, pagamento e fidelidade; CI.
- [ ] Q04 — Corrigir assets e dividir bundle do frontend.
- [/] Q05 — Documentar configuração, limitações e evidências dos testes.

## Registro

- 14/11/2026: inventário registrado antes das alterações. Repositório inicialmente limpo; base `722493f`. A implementação começa pelos riscos de acesso entre empresas e valores de pedidos.

## Situação verificada em 15/11/2026

O projeto ainda não está concluído nem homologado para produção. `[/]` significa implementação parcial ou código aguardando validação completa; não significa entrega pronta.

### Evidências locais

- Backend: `restaurante/mvnw.cmd -q test` terminou com sucesso: **17 testes, nenhuma falha, nenhum erro** (16 testes de fluxos críticos + 1 de inicialização).
- Cobertura atual: bloqueio de acesso entre empresas; cliente sem acesso administrativo; recálculo de frete; rejeição de quantidade negativa/produto de outra empresa; configuração e pontuação de fidelidade; estorno sem duplicação; rotação, logout, reutilização de refresh e cliente inativo; webhook sem assinatura; geração de PDF/CSV; bloqueio de avanço de pedido sem pagamento.
- A falha encontrada na revogação foi corrigida sincronizando/limpando o contexto de persistência após as atualizações em lote de sessões. Incluídos testes de reutilização e cliente inativo.
- Frontend: `npm run build` terminou com sucesso, com avisos de duas imagens ausentes (`Websites.png`, `Design.png`), bundle JS de **1.779,09 kB** (493 kB gzip) e base Browserslist antiga.
- Os testes usam H2 e substitutos locais de Mercado Pago e email. Não comprovam integração real, concorrência em produção, compatibilidade PostgreSQL nem funcionamento visual das telas.

### Trabalho que falta

1. **Segurança e checkout:** concluir revisão de permissões em todas as rotas, testes STOMP/carrinho guest, consistência de opcionais, restrições de cupons, repetição de pedidos e limpeza dos caminhos antigos de checkout.
2. **Sessões e pagamentos:** validar fluxo de refresh no navegador, múltiplas abas/logout, recuperação de senha, limites de requisição; testar assinaturas válidas/inválidas, repetição, falhas e estornos de webhooks e idempotência de cartão.
3. **Fidelidade:** ampliar testes de resgate, concorrência, níveis e isolamento de recompensas; validar a interface de configuração/estatísticas.
4. **Operação:** as APIs de entregadores, atribuição, localização e relatórios já existem; faltam telas integradas e testes completos. Agendamento possui campo no checkout e rotina no backend, mas falta validar regras de funcionamento, notificações e o ciclo completo.
5. **WhatsApp:** concluir inbox humano, pedidos pelo bot, persistência e tratamento de reentregas/falhas. A validação de assinatura do webhook já foi adicionada.
6. **Planos:** implementar e testar cobrança recorrente dos planos anunciados.
7. **Infraestrutura:** perfis dev/prod, migrações PostgreSQL, deploy, backup/restauração e CI. Apenas a configuração isolada de testes está preparada.
8. **Frontend e documentação:** corrigir imagens ausentes, dividir carregamento do bundle, validar telas e concluir guias de configuração, operação e homologação.

### Dependências externas

O usuário informou que ainda não existe ambiente com credenciais e autorizou preparar **testes locais e documentação**. Mercado Pago, WhatsApp e SMTP permanecem sem homologação externa. Nenhuma mensagem ou cobrança real deve ser considerada validada pela suíte local. P05 e W03 dependem da configuração futura dos provedores.

## UX/UI — revisão registrada em 15/11/2026

Solicitação do usuário: registrar todas as melhorias discutidas. Detalhamento, evidências, critérios de conclusão e métricas em [UX-UI-PENDENCIAS.md](UX-UI-PENDENCIAS.md). Os itens abaixo estão pendentes; o registro não significa implementação.

### P0 — Navegação e confiança

- [ ] UX01 — Corrigir cadastro da Home, acesso ao painel e link Visitar Loja para destinos válidos e adequados ao restaurante.
- [ ] UX02 — Corrigir retomada de pagamento no histórico; continuar o mesmo pedido sem duplicá-lo.
- [ ] UX03 — Substituir marca/texto de perfumaria no aviso de privacidade e esclarecer as escolhas.
- [ ] UX04 — Remover promessas de funções indisponíveis, incluindo boleto, e distinguir recursos atuais de futuros.

### P1 — Compra, operação e qualidade da interface

- [ ] UX05 — Organizar checkout em itens, entrega/retirada, pagamento e revisão; preservar carrinho e escolhas após autenticação ou retorno.
- [ ] UX06 — Manter total, frete, descontos e previsão claros antes da confirmação; atualizar valores quando as escolhas mudarem.
- [ ] UX07 — Exibir pagamentos habilitados por restaurante; distinguir pedido criado de pagamento aprovado e permitir recuperação de falhas.
- [ ] UX08 — Oferecer horários válidos de agendamento e informar próxima abertura quando a loja estiver fechada.
- [ ] UX09 — Mostrar erros junto aos campos, focar o primeiro problema e orientar a correção sem mensagens técnicas cruas.
- [ ] UX10 — Compactar cabeçalhos e cards do painel; priorizar fila, tempo de espera e próxima ação; abrir detalhes em painel lateral.
- [ ] UX11 — Implementar busca e filtros operacionais por pedido, cliente, modalidade e atraso, com contagens coerentes.
- [ ] UX12 — Adaptar operação no celular para listas por status e ações explícitas; manter Kanban em telas maiores.
- [ ] UX13 — Manter carrinho acessível no celular com quantidade/total, sem sobrepor navegação, avisos ou conteúdo.
- [ ] UX14 — Exibir restaurante ativo e menus conforme o papel; permitir troca de empresa somente com vínculo autorizado.
- [ ] UX15 — Adicionar ações rápidas para pausar pedidos e ajustar prazo, refletindo o resultado no cardápio.
- [ ] UX16 — Padronizar carregamento, vazio, erro, sem permissão, offline e reconexão, com próxima ação adequada.
- [ ] UX17 — Remover espera artificial de abertura, dividir bundle por rota e corrigir imagens/fallbacks sem saltos de layout (relacionado a Q04).
- [ ] UX18 — Revisar foco inicial/contenção/retorno nos modais, teclado, contraste, labels, leitura de erros e áreas de toque; validar larguras 360/390/768/1366 px.

### P2 — Completar funções e ativação

- [ ] UX19 — Integrar telas de entregadores, disponibilidade, atribuição e fila pessoal (O01).
- [ ] UX20 — Integrar rastreamento com etapas e horário da última atualização; mapa condicionado à localização recente (O02).
- [ ] UX21 — Criar fila de agendados com horário prometido e momento de iniciar preparo (O03).
- [ ] UX22 — Expor filtros de período e exportação CSV/PDF nas telas de relatórios (O04).
- [ ] UX23 — Implementar inbox WhatsApp, responsável, não lidas e transferência bot/humano (W02).
- [ ] UX24 — Exibir plano atual, limites, cobrança, histórico e cancelamento após integração de assinaturas (O05).
- [ ] UX25 — Criar onboarding com checklist de dados, horários, modalidades, produtos, pagamento e publicação; incluir prévia e link compartilhável.
- [ ] UX26 — Unificar detalhe do pedido do cliente com etapas, previsão, pagamento e ajuda; permitir recompra validando preços/disponibilidade atuais.
- [ ] UX27 — Explicar pontos, progresso, regras e condições de resgate de fidelidade em linguagem simples.
- [ ] UX28 — Medir conclusão/abandono por etapa do checkout, erros de pagamento, tempo para encontrar/aceitar pedidos e sucesso do primeiro cadastro.

Ordem: UX01–UX04; checkout; painel e celular; estados/acessibilidade/desempenho acompanhando esses fluxos; telas operacionais; atendimento, planos e onboarding. Validar critérios descritos na revisão antes de marcar qualquer item como concluído.

## Auditoria e correções críticas — 27/11/2026

Auditoria do código real (não da documentação) em todo o projeto. Os itens `[/]` acima continuam parciais; o detalhamento por item está abaixo.

### Corrigido e verificado (testes automatizados + demo local)

- [x] **Acesso entre restaurantes por URL codificada.** `EmpresaAccessInterceptor` comparava a URI bruta: `/api/empresas/%31/...` e `/api/empresas/0x1/...` chegavam ao controller do restaurante 1 sem verificação (confirmado com chamada real: 200 para o admin do restaurante 2). Agora o id vem do padrão de rota resolvido pelo Spring, e formatos ambíguos são recusados (400). Testes: `idDeEmpresaCodificadoNaUrlNaoEscapaDaVerificacao`, `idDeEmpresaEmFormatoAmbiguoERecusado` (ambos falham com o código antigo).
- [x] **Sequestro de endereço.** `POST /api/enderecos` aceitava `id`, coordenadas e `ativo` do corpo: dava para puxar o endereço de outro cliente e forjar coordenadas para reduzir o frete. Agora cria sempre um registro novo só com os campos de texto; coordenadas vêm apenas da geocodificação no servidor (também na edição). Teste: `novoEnderecoIgnoraIdECoordenadasDoCliente`.
- [x] **Banco recriado a cada inicialização.** `ddl-auto=create` fixo e dialeto H2 fixo em `application.properties`. Agora `${JPA_DDL_AUTO:update}` (nunca apaga) e dialeto detectado automaticamente; `.env.example` e `application.properties.example` atualizados.
- [x] **Edição de produto quebrada (3 causas encadeadas).**
  1. `EditProductModal.jsx` e `ProductCard.jsx` montavam `/api/api/...`.
  2. As variações eram apagadas e recriadas: produto com variação já vendida falhava com 409 (FK de `item_pedido`).
  3. Os grupos de opcionais eram apagados e recriados: falha do Hibernate (500).

  Agora variações, grupos e itens são atualizados no lugar, pelo id. Remover uma variação já vendida é recusado com mensagem clara. Testes: `editarProdutoPreservaVariacaoJaVendida`, `editarProdutoComOpcionaisAtualizaNoLugar` e `frontend/tests/apiUrls.test.js`. Conferido na demo: 409 → 500 → 200.
- Resultado: backend 55/55, frontend 11/11, build OK.

### Pagamentos — corrigido em 27/11/2026 (testes + demo local, sem homologação no Mercado Pago real)

- [x] **Conta errada.** Uma loja sem Mercado Pago conectado recebia na conta da plataforma, sem aviso. Agora isso só acontece com `MP_PERMITIR_CONTA_GLOBAL=true`; o padrão é não.
  - Sem conta recebedora, o pedido com PIX/cartão é recusado antes de ser criado (400) e as cobranças retornam 409.
  - O checkout esconde PIX e cartão e avisa o cliente.
  - `/mp/public-key` informa `pagamentoOnline`. Também deixou de quebrar (500) quando a chave da loja não é encontrada.
- [x] **Cobrança em dobro.**
  - A chave de idempotência do cartão passou a ser pedido + hash do token do cartão. Antes usava o horário: reenvio ou duplo clique cobrava de novo.
  - O pedido fica travado durante a cobrança.
  - Não cobra pedido cancelado, já pago ou com cartão aprovado/em análise.
  - PIX pendente devolve o mesmo QR code.
  - Débito só vale em pedido de cartão (antes passava em pedido "na entrega").
- [x] **CPF fictício removido.** Usa o CPF do formulário do cartão ou do pedido; sem CPF válido, a identificação é omitida.
  - O frontend parou de registrar no console o token do cartão.
  - Mensagens de erro do cartão aparecem legíveis.
  - `totalComFrete` indefinido no checkout foi corrigido.
- Testes: `PagamentosTest` (7) e `MercadoPagoServiceTest` (3). Backend 65/65, frontend 11/11, build OK.
- **Atenção na implantação:** se algum ambiente real usa a conta global de propósito, os restaurantes não conectados param de oferecer PIX/cartão até alguém definir `MP_PERMITIR_CONTA_GLOBAL=true` ou cada loja conectar a própria conta.
- **Pendente:** homologar PIX, cartão e débito no sandbox do Mercado Pago (P05). O webhook ainda aceita repetição de eventos, ignora `topic` e não cancela o pedido em estorno (item 3 abaixo).

### Webhook do Mercado Pago — corrigido em 01/12/2026 (testes automatizados; sem homologação real)

- [x] Só notificações de pagamento são processadas. Outros tipos (merchant_order etc.) recebem 200 em vez de 500 com reenvio infinito.
- [x] Idempotente: notificação repetida sem mudança não regrava nem avisa a equipe de novo.
  - Não há janela de tempo no `ts` de propósito: a situação é sempre consultada na API do Mercado Pago, então uma repetição só ressincroniza, e uma janela curta poderia descartar reenvios legítimos.
- [x] Notificação atrasada de um pagamento antigo (ex.: cartão recusado antes de outro aprovado) não sobrescreve mais o pagamento atual.
- [x] Segundo pagamento aprovado no mesmo pedido: nada é alterado e a loja recebe o alerta "reembolse um deles".
- [x] Pagamento aprovado em pedido já cancelado: a loja recebe o alerta para reembolsar.
- [x] Estorno/chargeback/reembolso: pagamento atualizado, fidelidade estornada e alerta à loja. O pedido **não** é cancelado sozinho (pagamento e operação são independentes, Etapa 01), mas não avança enquanto o pagamento online não estiver aprovado.
- [x] Referência ou valor divergente: registrado em log, nada alterado, 200 (reenvio não resolveria).
- [x] Pagamento ainda não associado ao pedido: 503, para o Mercado Pago tentar de novo (cobre a corrida entre a cobrança e o aviso).
- [x] PIX expirado/recusado pode ser gerado de novo: a chave de idempotência inclui a tentativa. Antes, o Mercado Pago devolvia sempre o PIX vencido.
- [x] Painel: os três alertas de pagamento aparecem como aviso fixo e no sino de notificações.
- Código morto removido do webhook. Testes: `WebhookMercadoPagoTest` (8) e mais 1 em `PagamentosTest`. Backend 74/74, frontend 11/11, build OK.
- **Pendente:** configurar `MP_WEBHOOK_SECRET` e a URL de notificação no painel do Mercado Pago e homologar no sandbox (P05). Notificações IPN antigas (sem `x-signature`) continuam recusadas: use "Webhooks", não IPN.

### Riscos ainda abertos (por prioridade)

1. ~~Pagamento~~ e ~~webhook~~ — corrigidos (ver acima), exceto a homologação no sandbox.
2. **Dados expostos a papéis operacionais:** GET em `/api/empresas/{id}/**` exige só vínculo; ENTREGADOR e ATENDENTE leem clientes, analytics, equipe e estatísticas.
3. ~~Webhook do Mercado Pago~~ — corrigido em 01/12/2026 (ver acima).
4. **Sessão:**
   - access token no localStorage, válido por 24h e não revogável;
   - `app.cookie-secure` falso por padrão;
   - duas abas renovando ao mesmo tempo derrubam a sessão.
5. **Rate limit:** usa `getRemoteAddr` (atrás de proxy todos dividem o mesmo IP); com o mapa cheio, todo IP novo recebe 429; o WebSocket aceita qualquer origem.
6. **Seed de demonstração** (`ProdutoInitializer`) roda em qualquer perfil diferente de `test`: num banco real, insere restaurantes e pedidos fictícios. O H2 console fica habilitado por padrão.
7. **Fidelidade:**
   - crédito e estorno de pontos sem lock;
   - resgate sem idempotência (duplo clique gera 2 cupons);
   - card do cardápio com limites 5/10/15 fixos;
   - o programa aparece mesmo desativado.
8. **Recuperação de senha:** só existe para equipe, mas a tela do cliente leva a ela; a nova senha vai na query string.

### Funções com backend pronto e sem tela

Entregador (fila, concluir entrega, GPS), rastreamento para o cliente, relatórios CSV/PDF, fila de agendados (o agendamento também ignora o horário de funcionamento) e atendimento WhatsApp (o bot só tem 2 opções e não avisa a loja).

### Ausentes

Cobrança de planos, Dockerfile/deploy, CI, backup, Flyway/Liquibase (as migrações manuais não cobrem `agendado_para`, `entregador_usuario_id`, `entrega_latitude` nem as tabelas de sessão/OAuth).

### Textos e links — corrigido em 01/12/2026 (UX01–UX04)

- [x] Marca "Sublime Perfumes" removida dos textos exibidos: aviso de cookies, Política de Privacidade, Termos (`/direitos`) e títulos das páginas de pagamento.
  - Os textos agora falam da Geste/Digital Tricks e descrevem o que o sistema faz de fato: pedidos ao restaurante, Mercado Pago, CEP/mapas, WhatsApp, fidelidade.
- [x] Aviso de cookies honesto: só armazenamento essencial e nenhum rastreador. Sem "ao continuar você concorda" e sem um "Recusar" que não mudava nada.
- [x] Links corrigidos:
  - CTAs de cadastro e planos (`/cadastro`) → `/dashboard/register`;
  - "Acessar painel" (`/login`) → `/dashboard/login`;
  - "Quero ser parceiro" no rodapé (ia para o cadastro de cliente) → cadastro de restaurante;
  - "Visitar Loja" (`/produtos`) → cardápio real da loja;
  - "Voltar ao cardápio" e "Meus pedidos" após o pedido (`/cardapio`, `/pedidos`) → rotas reais;
  - página de pagamento cancelado (`/checkout`) → `/meus-pedidos`.
- [x] "Pagar agora" no histórico retoma o **mesmo** pedido: PIX devolve o QR pendente ou gera um novo; cartão abre o formulário de cartão.
  - O botão não aparece mais em pedido cancelado e só aparece para pagamento online pendente ou recusado.
  - `/api/pedidos/me` passou a trazer `tipoPagamento` e `empresaId`.
- [x] "Boleto" removido da Home: plano e FAQ.
- [x] **Build em Linux:** imports `components/cardapio/...` (a pasta é `Cardapio`) e `./PedidosView` (o arquivo é `pedidosView.jsx`) quebrariam a publicação. Corrigidos.
- [x] Removidos 11 arquivos órfãos com a marca antiga ou links quebrados, incluindo dados e imagens de perfumes.
- [x] Testes de guarda: `frontend/tests/rotasELinks.test.js` barra link para rota inexistente, import com grafia errada e reaparecimento da marca antiga/"boleto".
- **Pendente (decisão sua):**
  - contato do Encarregado de Dados na Política de Privacidade (LGPD art. 41). O contato antigo era de outra empresa e foi removido.
  - Os planos da Home prometem itens ainda inexistentes: limite de pedidos/mês, "até 5 unidades", "domínio personalizado", "KDS multi-estação", "WhatsApp bot integrado" e "14 dias grátis". É decisão comercial ligada à Etapa 07.

### Interface

- ~~UX01–UX04~~ — corrigidos (ver acima). Antes estavam abertos: `/cadastro`, `/produtos` e `/checkout` inexistentes; "Sublime Perfumes" em 10 arquivos, inclusive no aviso de cookies; "Boleto" na Home.
- Cerca de 35 arquivos órfãos no frontend.
- Bundle de 1,66 MB sem divisão por rota, atraso artificial de 1,2 s no `App.jsx` e 2 imagens ausentes.
- O ROADMAP cita um `HANDOFF-PROJETO.md` que não existe.
