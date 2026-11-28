# Roadmap de implementação

Atualizado em 27/11/2026. Fonte integral: [REQUISITOS-ETAPAS.md](REQUISITOS-ETAPAS.md). Passagem de contexto: [HANDOFF-PROJETO.md](HANDOFF-PROJETO.md).

A Etapa 01 foi implementada e verificada localmente. Etapa 02 autorizada em 27/11/2026: implementada com testes locais aprovados e validações complementares pendentes, discriminadas abaixo. O usuário solicitou documentação para continuar em outro Codex ou Claude. Etapas 03–10 aguardam autorização. Não executar reset de dados ou deploy. As alterações anteriores registradas em PENDENCIAS.md não significam conclusão destas etapas.

| Etapa | Funcionalidade | Prioridade | Status |
|---|---|---|---|
| 01 | Gestão de pedidos | Crítica | Concluída localmente (26/11/2026) — sem homologação em PostgreSQL/produção |
| 02 | Painel da cozinha | Crítica | Implementada localmente — validações complementares pendentes |
| 03 | Vendas por peso | Alta | Pendente — não autorizada |
| 04 | Estoque simples e unidades | Alta | Pendente — não autorizada |
| 05 | Estoque avançado e fichas técnicas | Alta | Pendente — não autorizada |
| 06 | Equipe e entregadores | Alta | Pendente — não autorizada |
| 07 | Planos e assinaturas | Alta | Pendente — não autorizada |
| 08 | Central WhatsApp | Média | Pendente — não autorizada |
| 09 | Chatbot WhatsApp | Média | Pendente — depende da 08 |
| 10 | Balanças físicas | Média | Pendente — depende da 03 e equipamentos |

## Etapa 01 — plano específico

Análise: reaproveitar Pedido, ItemPedido, PedidoStatusLog, catálogo, vínculo por empresa, API de atribuição e WebSocket. Corrigir saltos de status, transições sem modalidade, ausência de autor no log, cancelamento sem motivo, listagem ativa paginada junto ao histórico e ausência de eventos nas mudanças. Substituir a gestão atual por quatro filas compactas e detalhes separados. Preservar enums legados para não invalidar registros existentes.

- [x] Fluxo delivery: aceite → preparo → pronto → rota → entregue. (testes + navegador)
- [x] Fluxo retirada: aceite → preparo → pronto → retirado; compatibilidade com AGUARDANDO_RETIRADA. (testes)
- [x] Presencial: lançamento com catálogo real; preparo imediato ou venda de itens sem preparo, com pagamento confirmado no caixa. Somente o necessário para este fluxo, sem módulo financeiro/estoque completo. (testes + navegador)
- [x] Quatro filas com contadores; finalizados e cancelados no histórico paginado. (testes + navegador)
- [x] Cards operacionais sem preços; detalhes financeiros protegidos por papel no backend e frontend. (testes; navegador apenas como dono)
- [x] Atribuição de entregador do mesmo restaurante, reutilizando cadastro da equipe. Nome do entregador no card, nos detalhes e no histórico; atribuição repetida não gera registro. (testes + navegador)
- [x] Transições estritas, motivo de cancelamento, data/hora/responsável, concorrência e isolamento. (testes em H2 + navegador)
- [x] Pagamento independente do fluxo operacional; eventos após commit para sincronizar telas existentes. Observação: pedidos com pagamento online ainda não aprovado não podem avançar — decisão pendente do usuário.
- [x] Responsividade, estados vazio/carregamento/erro e confirmação de ações críticas. Verificado em 375 px e desktop; 768 px e estado de erro não foram exercitados no navegador.
- [x] Migração aditiva, sem executar em banco existente; testes de migração e regressão. (teste em H2; PostgreSQL não testado)
- [x] Relatório final com arquivos, testes, limitações e próxima etapa sugerida.

### Fechamento da Etapa 01 (26/11/2026)

- Conferência no navegador (demo local, perfil `demo`): aceite, cancelamento com motivo obrigatório, atribuição de entregador, saída para entrega, detalhes com histórico, aba Histórico e pedido presencial com notificação em tempo real.
- Correções feitas na conferência: cabeçalho da seção Pedidos compactado (primeiro pedido visível na primeira tela do celular); histórico sem a transição falsa "Pronto → Pronto"; nome do entregador no lugar do ID; atribuição sem mudança vira no-op; situação do pagamento com rótulo legível; Esc fecha os diálogos com qualquer foco; botões de paginação legíveis.
- Limpeza: removidos 10 componentes antigos de pedidos sem uso (cerca de 4.700 linhas) e o endpoint duplicado de atribuição em `OperacaoController`.
- Testes: backend 40/40 (`mvnw test`), frontend 5/5 (`npm test`), `npm run build` sem erros (aviso de bundle de 1,66 MB permanece).
- Limitações: Equipe só vincula usuário existente por ID numérico — não há tela para cadastrar entregador (Etapa 06); usuário com vínculo em mais de um restaurante sempre opera o primeiro vínculo; sem testes em PostgreSQL; lint do projeto acusa erros antigos (`react/prop-types`, variáveis sem uso).

## Etapa 02 — cozinha

Plano: substituir DashboardTV por fila única de preparo; reutilizar autenticação, auditoria, bloqueio de concorrência e eventos após commit. Criar resposta específica da cozinha sem dados pessoais/financeiros, FIFO pela entrada no preparo e duração calculada no servidor. Persistir observações gerais e identificar remoções nos opcionais sem reinterpretar textos antigos. Som opcional, limite de atraso local configurável (inicial 30 min), atualização por eventos e consulta periódica, tela cheia e layout para tablet/monitor. Validar regras, isolamento, migração e interface antes de concluir.

- [x] Resposta própria da API e interface com itens, quantidades, adicionais, remoções e observações; sem campos financeiros/pessoais. Testes de esquema e conferência visual.
- [x] Somente EM_PREPARO e itens com preparo; FIFO pela entrada no preparo, compatibilidade com logs antigos, espera e atraso configurável no dispositivo. Testes automatizados.
- [x] Marcar pronto com confirmação, bloqueio no servidor, auditoria e sincronização da gestão. Conferido entre duas abas.
- [x] Observação geral persistida e campo no pedido presencial; grupos de remoção configuráveis e snapshot da remoção no pedido, sem cobrança extra. Testes e pedido de demonstração.
- [x] Layouts em 375 px e 768 px, além da janela desktop normal; temas claro/escuro sem rolagem horizontal observada.
- [x] Backend 50/50 testes; frontend 9/9; build aprovado. Migração aditiva/reexecutável testada em H2.
- [/] Som opcional: ativação e chegada visual verificadas; confirmar audibilidade e volume no equipamento real da cozinha.
- [/] Tela cheia implementada com tratamento de falha; navegador interno recusou a Fullscreen API. Validar entrada, saída e Escape em Chrome/Edge comum.
- [ ] Complementar teste visual de fila vazia, perda/retorno de rede, sessão expirada, chamadas lentas e operador sem permissão. Estados implementados; não exercitados integralmente no navegador.
- [ ] Homologar migração e comportamento em PostgreSQL com cópia/backup de dados. Não aplicado em banco persistente.

Relatório e orientação para continuação: [HANDOFF-PROJETO.md](HANDOFF-PROJETO.md). Servidores locais mantidos em 5174/8081 por pedido do usuário; demonstração em memória, sem deploy. Etapas 03–10 não foram iniciadas.

## Etapa 03 — peso

- [ ] Produto por unidade/peso, preço/kg, unidade, estoque e preparo.
- [ ] Peso bruto/tara/líquido ou líquido direto; cálculo decimal no frontend/backend.
- [ ] Validações, pedido misto, snapshot de peso/preço, comprovante/caixa/relatórios.
- [ ] Entrada manual e arquitetura para equipamentos futuros, sem simular integração física.

## Etapa 04 — estoque simples

- [ ] Modos sem controle/simples/ingredientes; unidades-base de peso, volume e quantidade.
- [ ] Conversões padrão e personalizadas válidas por produto/unidade.
- [ ] Saldo inicial, reposição, venda, ajuste, perdas, histórico/autor, mínimo e alertas.
- [ ] Baixa na confirmação, idempotência, concorrência, cancelamento com devolução ou perda.

## Etapa 05 — ingredientes

- [ ] Ingredientes, compras, conversões, custos, fornecedores e mínimos.
- [ ] Fichas técnicas por variação/adicional/remoção, embalagens e rendimento de lotes.
- [ ] Consumo, custo, capacidade estimada, perdas e histórico preservado; sem dupla baixa.
- [ ] Seções visão geral/produtos/ingredientes/fichas/movimentações/reposições/alertas.
- [ ] Self-service: preparados por peso, reposições, perdas e rendimento de ingredientes crus.

## Etapa 06 — entregadores

- [ ] Cadastro com contato, veículo, placa, valor, status e observações.
- [ ] Atribuição, histórico/período e contagem por entregador.
- [ ] Remuneração fixa/variável/região/manual/diária/comissão independente do frete, com snapshot.
- [ ] Fechamentos, pagamentos parciais/integrais, saldo e prevenção de duplicidade.

## Etapa 07 — planos

- [ ] Catálogo dinâmico de recursos/limites, preços R$ 89,90–397,90; distribuição final a definir pelo usuário.
- [ ] Assinaturas, trial, upgrade/downgrade, vencimento/cancelamento e preservação de dados.
- [ ] Permissões comerciais no backend e frontend, sem vincular regras ao nome do plano.

## Etapa 08 — central WhatsApp

- [ ] Conversas/contatos, mensagens e painel do cliente/pedidos; busca e notificações.
- [ ] Responsável, transferência, etiquetas, notas, respostas rápidas, encerramento/reabertura.
- [ ] Pedidos no atendimento e envio de cardápio; seis status de atendimento do documento fonte.
- [ ] API oficial por restaurante, autenticidade/idempotência, status, falhas, credenciais e templates.
- [ ] Documentar credenciais externas pendentes e limites efetivos da homologação.

## Etapa 09 — bot

- [ ] Fluxos e mensagens por restaurante, FAQ, horários, disponibilidade e regras de transferência.
- [ ] Catálogo real, adicionais, modalidade, endereço, frete, confirmação e status de pedido.
- [ ] Sem duplicidade/pedido não confirmado; pausar no atendimento humano e preservar histórico.

## Etapa 10 — equipamentos

- [ ] Definir modelos/protocolos com o usuário; avaliar USB/serial/rede/Web Serial/serviço local.
- [ ] Conexão, peso estável, tara, cálculo, desconexão e fallback manual.
- [ ] Homologar e documentar somente equipamentos efetivamente testados.

## Requisitos transversais

Todas as etapas: isolamento entre empresas, permissões frontend/backend, segurança, consistência, componentes/identidade existentes, responsividade, erros/carregamento/vazio, confirmação de ações críticas, auditoria, migrações seguras e testes. Alterações compartilhadas apenas se indispensáveis à etapa autorizada. Não marcar tarefas não verificadas como concluídas.
