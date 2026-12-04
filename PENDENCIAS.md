# Plano de execução — Geste

## PONTO DE RETOMADA — 04/12/2026 — aparência, insumos e custos

**Estado atual: publicado na VPS em 04/12/2026 às 09h22 (Fortaleza).** Release `/opt/app/geste/releases/rodada-20261204`; migrações 20261212 a 20261216 aplicadas transacionalmente, backup íntegro e artefatos/HTTPS conferidos. Backend e Nginx ativos, zero reinícios automáticos. Produção continua sem restaurantes cadastrados; não foram usados dados fictícios nela. O usuário autorizou continuar e já havia autorizado publicar na VPS. Não há nova solicitação de desligamento: manter a demo disponível.

### Implementado nesta rodada

- **Aparência:** Meu restaurante > Aparência e logotipo; cor, temas claro/escuro/acolhedor, grade/lista/compacto, prévia celular/desktop, restaurar/descartar/publicar. PUT protegido por dono e plano Gestão; leitura pública volta ao padrão no downgrade sem apagar a configuração. Upload reutiliza Cloudinary existente e continua pendente de homologação externa. Contraste do texto sobre a cor testado em 4.096 combinações.
- **Estoque avançado:** nova aba Insumos e custos, inventário, compras/perdas/ajustes, custo médio ponderado, histórico, base UN/G/ML e conversão KG/L, fichas por produto/variação e rendimento. Quantidade por UN é inteira. Ativação desliga estoque básico; reativar o básico desliga o avançado.
- **Pedidos e custos:** baixa transacional dos ingredientes, custo/composição históricos no item; cancelamento antes do preparo devolve ao custo original, após preparo conserva consumo. Idempotência de compras e baixas; bloqueio concorrente da última porção. Produto vendido é desativado preservando o histórico; excluir produto sem vendas remove sua ficha, preservando os insumos.
- **Analytics:** CMV, vendas cobertas, resultado e margem após ingredientes, cobertura e tabela/exportação por produto. Custos ausentes são null; adicionais/remoções sem ficha ficam fora da cobertura completa; não chamar de lucro líquido. Leitura das datas legadas usa `app.storage-time-zone` ou fuso da JVM, separado do fuso de apresentação, corrigindo a VPS UTC. Descontos usam rateio com resíduo no último item.
- **Acompanhamento:** `/pedido-confirmado/:id` e `/pedido-feito` encaminham à nova página; histórico da conta/modal ganhou acesso ao acompanhamento. Frete, carrinho e acompanhamento da rodada anterior preservados para publicação conjunta.
- **Inventário completo:** `FUNCIONALIDADES.md`, com recursos implementados e pendências, incluindo as anotações do usuário.

### Evidências e limites da validação

- Backend: relatórios consolidados de **199 testes, 0 falhas/erros**; inclui concorrência, histórico de custo, isolamento, planos, exclusão/desativação, conversões e cancelamentos. A primeira execução dos dois testes novos de exclusão teve uma asserção inadequada sobre `toString` de entidade; corrigida, classe reexecutada e pacote gerado. O empacotamento anterior também precisou parar a demo porque Windows não renomeia JAR em uso; a demo passou a executar uma cópia separada.
- Frontend: **93 testes aprovados**, build com a API de produção, lint limpo nos seis arquivos novos/centrais verificados. Não representa lint global limpo; dívida anterior preservada.
- QA local Playwright/Brave: aparência salva e lida no cardápio, mobile/desktop sem overflow, contraste visual corrigido, compra/ficha via interface; pedido guest real da demo com duas pizzas baixou 500g e R$5 de custo, foi retirado e conciliou no Analytics; custos não aparecem na resposta pública.
- Analytics financeiro revisado em 375/1440px, claro/escuro; CSV/XLSX/PDF baixados da demo, XLSX reaberto com tipos numéricos e sem fórmulas, PDF renderizado e inspecionado. PDF textual, sem acabamento gráfico avançado. Não foi teste no Excel desktop nem em dispositivo físico.
- Migrações `20261212_analytics` até `20261216_insumos` executadas duas vezes em PostgreSQL isolado `geste_validacao_20261204`, a partir do schema da produção; novas tabelas pertencem a `geste`. JAR iniciado com Java 21 e Hibernate `validate`. Hash do pacote final validado e conferido na ativação. Banco isolado preservado para auditoria; serviço de validação parado.
- Scripts e capturas no workspace do chat, `work/browser-qa`: `insumos-aparencia-20261204.cjs`, `estoque-pedido-20261204.cjs`, `analytics-20261204.cjs`; arquivos em `evidencias/20261204-*`. Logs em `.publicar/rodada-20261204-*` e pacote privado `.publicar/rodada-20261204/`.

### Demo mantida aberta

- API em `http://localhost:8082`, frontend em `http://localhost:5175/dashboard#insumos`. Conta fictícia `admin.sabor.da.praca` / `123456`.
- Backend executa `.publicar/demo-20261204-rodada-final.jar`, cópia separada do `target` para permitir novos builds. Session exec backend 60274; frontend 73306. Verificar portas/PIDs antes de retomar; IDs de sessão não são persistentes entre reinícios.
- Demo contém ingrediente Farinha QA local, compra de 2kg/R$20, receita base da Pizza Margherita com 250g, pedido #41 com duas pizzas retirado, saldo 1.500g e custo R$5 no Analytics. H2 apaga os dados ao encerrar.

### Pendências reais após esta rodada

1. Cobrança real Mercado Pago, renovação/anual/proporcional/carência/cancelamento, adicionais e limites comerciais conforme `PLANOS.md`.
2. Fichas de adicionais/remoções, lotes/validade/fornecedores/notas e disponibilidade calculada de ingredientes antecipada no catálogo. Hoje o servidor bloqueia falta de ingredientes ao confirmar o pedido.
3. Fontes adicionais de Analytics: despesas/taxas/tributos/repasse, estornos parciais, funil/aquisição/CAC/ROAS, equipe/escalas e envio externo dos relatórios; escala acima do limite atual.
4. Rastreio geográfico do entregador.
5. Homologação externa com primeiro restaurante/contas reais, pagamentos, WhatsApp, SMTP, Cloudinary, geocodificação, push e aparelhos Android/iOS. Não solicitar novamente as contas nesta rodada: o usuário já orientou testes locais.
6. Processo operacional de privacidade/exclusão; contato publicado é `contato@digitaltricks.com.br`.
7. Backup complementar e monitoramento, mantidos como etapa final por decisão do usuário. Backup diário existente na VPS preservado.


## PONTO DE RETOMADA — 04/12/2026, 02h18 (Fortaleza) — rodada concluída; desligamento solicitado

**Registro histórico.** O usuário pediu para finalizar esta rodada e desligar o computador. Alterações salvas localmente; não houve commit, deploy ou migração em produção. A demo será encerrada pelo desligamento. O Analytics/planos do commit `a548a45` foi preservado; esta rodada tratou frete, acompanhamento e carrinho.

### Entregue e validado nesta rodada

- **Frete:** confirmado pelo código e testes que a distância é calculada pela fórmula de Haversine entre coordenadas da loja e do destino, em linha reta, sem roteamento viário. O servidor recalcula o frete na confirmação do pedido; raio máximo continua sendo validado antes de qualquer gratuidade.
- **Taxa mínima:** novo campo `taxaEntregaMinima` é piso da tarifa, não um acréscimo: `max(taxa mínima, taxa fixa + distância × valor por km)`. Zero não impõe piso.
- **Frete grátis até X km:** campo `freteGratisAteKm`; zero desliga. Gratuidade por distância ou pela regra preexistente de valor da compra dispensa a taxa mínima, mas não dispensa raio máximo e pedido mínimo. Valores negativos/não finitos e km grátis acima do raio são recusados.
- **Localização da loja:** editar endereço agora limpa coordenadas antigas e refaz a geocodificação; também aceita latitude/longitude válidas informadas pelo dono. Salvar só dados de pagamento não força geocodificação, preservando o fluxo anterior. Erro de localização mantém a alteração sem salvar e orienta corrigir endereço/coordenadas. Nova tela expõe a localização usada e explica a distância em linha reta.
- **Acompanhamento:** `PedidosLocal.jsx` redesenhado com identidade quente/escura baseada na home, etapas reais animadas em CSS (aceite, preparo, rota/finalização), modalidades específicas para retirada/mesa e estados de pagamento/cancelamento. Movimento reduzido respeitado; itens, seleções, observações, valores, endereço e pagamento organizados; consulta também com sessão do cliente quando não há código local; polling suspende chamadas enquanto a aba está oculta.
- **Retorno ao cardápio:** prefere `empresaSlug` retornado pelo servidor, antes do slug salvo no navegador; não mostra link chamado cardápio que leva à home quando não sabe a loja. Testado com slug local propositalmente incorreto.
- **Vínculo automático:** preservado o componente global já existente; removido o CTA/instrução antiga de vinculação manual na página de pedidos locais. Mensagem explica o vínculo automático de pedidos elegíveis.
- **Carrinho lateral:** refeito com dialog nativo, foco modal, Escape, restauração de foco e bloqueio de rolagem. Removidos Framer Motion, animações por item e filtros de desfoque deste componente; linhas memoizadas, imagens lazy/async e content-visibility. Sem benchmark comparativo de hardware: não declarar porcentagem de ganho. Subtotal identificado como produtos, entrega/descontos na próxima etapa.

### Evidências

- Backend: **190 testes, 0 falhas/erros**, `mvnw package` aprovado. Inclui novos testes de distância, limites, piso, gratuidade, coordenadas inválidas, persistência da configuração e atualização da origem por mudança de endereço.
- Frontend: **91 testes aprovados**; build Vite final aprovado; ESLint sem apontamentos nos cinco arquivos JS/JSX novos/alterados desta rodada verificados. Isso não significa lint global limpo.
- QA real na demo com Playwright/Brave isolado: pedido de retirada criado pela API local e acompanhado na tela; link do servidor correto apesar de slug antigo no navegador; desktop 1440 px e mobile 375 px sem overflow; carrinho abre, remove item e fecha com Escape; configurações do frete em desktop/mobile. Estado de delivery em rota foi simulado somente na resposta do navegador para inspeção visual, sem efetuar entrega real. Nenhum erro JS capturado no fluxo principal.
- Scripts/evidências no workspace do chat: `C:/Users/psnpa/Documents/Codex/2026-12-01/h-arquivos-tricks-servicos-digital-tricks/work/browser-qa/retomada-20261204.cjs`, `frete-20261204.cjs`, imagens `evidencias/20261204-*.png`.
- Logs no projeto: `.publicar/retomada-20261204-final.log`, `retomada-20261204-front-testes.log`, `retomada-20261204-build-final.log`. A primeira execução backend teve regressão ao salvar somente pagamentos; foi corrigida e a suíte completa passou depois.
- **Migração nova, não aplicada em produção:** `restaurante/migrations/20261214_frete.sql`. Ainda validar PostgreSQL isolado junto às migrações anteriores de Analytics e planos antes de publicar.

### Próximos passos preservados

1. Personalização do restaurante: cores, temas, layouts, preview e logotipo conforme regras dos planos registrados.
2. Estoque avançado: insumos, unidades/peso/volume, fichas técnicas, movimentações, custos históricos e integração de CMV/margens ao Analytics.
3. Validar migrações de Analytics/planos/frete em PostgreSQL isolado; revisar exportações em leitor PDF/Excel e completar revisão visual do Analytics. Essas pendências anteriores não foram executadas nesta rodada.
4. Rever outros pontos de entrada legados de acompanhamento (`pedido-feito`, `pedido-confirmado`, modais do histórico) para unificar a experiência; o checkout principal usa `/pedidos-local/:id`, que foi atualizado agora.
5. Homologação externa de geocodificação/endereço real, pagamentos, WhatsApp, SMTP e push; cobrança real/limites conforme pendências do registro anterior. Não usar fixtures na produção.
6. Backup complementar e monitoramento na etapa final. Inventário completo de funcionalidades ao concluir tudo.

### Para voltar a abrir a demo após ligar o computador

- Backend já empacotado: em `restaurante`, `java -jar target/restaurante-0.0.1-SNAPSHOT.jar --spring.profiles.active=demo --server.address=127.0.0.1 --server.port=8082 --cors.allowed-origins=http://localhost:5175 --app.frontend-url=http://localhost:5175 --push.enabled=false`.
- Frontend: em `frontend`, definir `$env:VITE_API_URL='http://localhost:8082/api'` e executar `npm run dev -- --host 127.0.0.1 --port 5175 --strictPort`.
- Demo H2 recria seus dados ao iniciar. Conta fictícia: `admin.sabor.da.praca` / `123456`. Nenhum dado de produção foi alterado.

## PONTO DE RETOMADA — 03/12/2026 (noite) — Analytics finalizado e planos por unidade

**Registro histórico.** Nada foi publicado, commitado ou migrado em produção nesta etapa. Tudo roda só na demo local.

### Planos (definição do dono em `PLANOS.md`)

- Três planos por unidade: Essencial R$ 79,90, Gestão R$ 199,90 (recomendado), Crescimento R$ 299,90; anual = 12 pelo preço de 10. Teste de 14 dias do Crescimento sem cartão.
- **Servidor:** pacote `plano/` (`Plano`, `Recurso`, `PlanoService`, `PlanoController` em `/api/empresas/{id}/plano`, `PlanoInterceptor`, `PlanoInsuficienteException` → 403 com `details.codigo=PLANO`). Campos novos em `empresas` (plano, ciclo, teste_ate, solicitação). Migração `restaurante/migrations/20261213_planos.sql` **não aplicada**.
- **Bloqueios no servidor:** mesas (painel e rotas públicas da mesa, pedido com número de mesa), WhatsApp (atendimento, conexão e webhook do bot), fidelidade (painel e acúmulo de pontos), Analytics recortado por plano (Essencial: vendas, ticket, produtos e CSV de pedidos; Gestão: demais abas, metas, exportação completa e fila; Crescimento: clientes, marketing, unidades, visões salvas, previsões, sugestões, anomalias, alertas e agendas). Downgrade não apaga dados.
- **Troca de plano:** só o dono. Sem cobrança integrada, a escolha fica registrada como solicitação; com `planos.troca-imediata=true` (perfil demo e testes) é aplicada na hora.
- **Painel:** aba **Meu restaurante** substitui "Perfil do restaurante" (o perfil virou a primeira parte dela; `#perfil` continua funcionando) e ganhou "Plano e assinatura". Itens fora do plano aparecem com cadeado e levam à explicação. Analytics some do menu para quem não é dono/gerente.
- **Home:** seção de planos reescrita (`frontend/src/components/home/PlanosPrecos.jsx`), com mensal/anual, matriz e condições. `components/home/PricingCard.jsx` ficou sem uso.
- **Falta:** cobrança real (assinatura Mercado Pago, carência de 7 dias e bloqueio do cardápio), anual/proporcional, adicionais, franquia de armazenamento, limite de 1 número de WhatsApp, temas/cores, insumos e fichas técnicas, rastreio do entregador no mapa, CAC/ROAS. A Home já anuncia condições de cobrança que o sistema ainda não executa. As listas de recursos do topo da Home não dizem em qual plano está cada recurso.

### Analytics — o que foi concluído

- Previsão de 7 dias com faixa provável (mesmo dia da semana, 8 semanas, mínimo de 4), anomalias (mediana ± 3 MAD), sugestões de produção (amanhã) e de reposição (7 dias), metas em lista (indicador, valor, por dia ou recorte, canal; até 20), alertas configuráveis por tipo (limite, amostra mínima, silenciar até) com evidência, impacto, período e caminho de investigação.
- Checagem agendada dos alertas (diária ou às segundas, no horário escolhido) com histórico (`analytics_alerta`) e aviso no sino só para quem configurou.
- Fila de relatórios em segundo plano: estados PENDENTE/PROCESSANDO/PRONTO/ERRO, cálculo fora de transação, travados viram erro após 15 min, agendas diária/semanal/mensal (mês anterior inteiro), arquivo por 7 dias, aviso no sino do solicitante, download e cancelamento revalidando acesso.
- Consulta guiada em linguagem natural (`analyticsPergunta.js`): responde só com números do recorte, diz o que falta quando não há fonte e abre o relatório de origem.
- Operação dividida em Cozinha, Delivery e retirada, Salão e Equipe (Equipe mostra que não há registro por pessoa).
- Migração `20261212_analytics.sql` ganhou `alertas_avaliados_em` e a tabela `analytics_alerta`; **não aplicada**.

### Validação feita

- Backend: suíte completa **182 testes, 0 falhas** (inclui `AnalyticsInteligenciaTest`, `AnalyticsRelatorioTest`, `PlanosTest`).
- Frontend: `npm test` **87 aprovados**; `vite build` aprovado; lint sem erros nos arquivos novos/alterados (erros antigos de prop-types seguem em arquivos não tocados).
- Demo local reconstruída (API 8082, frontend 5175). Conferido na demo: Meu restaurante > Plano e assinatura (teste de 14 dias, cards, troca); no Essencial, Mesas com cadeado e Analytics recortado; de volta ao Crescimento, painéis de alertas/metas/previsão/anomalias, consulta guiada ("produto mais vendido" com fonte e link), fila de relatórios (Na fila → Pronto → XLSX válido baixado) e seção de planos da Home (mensal/anual).
- **Não feito:** migrações em PostgreSQL isolado, abrir os arquivos exportados no Excel/leitor de PDF, teste visual completo em mobile/claro/escuro.

### Solicitações anteriores — situação

1. Cores, temas, layouts e prévia: pendente (plano Gestão).
2. Raio de entrega: não investigado.
3. Taxa mínima e km para frete grátis: pendente.
4. Cardápio sem mostrar quantidade disponível: feito.
5. Carrinho lateral mais leve: pendente.
6. Página de acompanhamento com animações: pendente.
7. Vínculo automático dos pedidos à conta: feito.
8. Voltar ao cardápio: servidor já devolve `empresaSlug`; falta `PedidosLocal.jsx` usar.
9. Estoque básico por unidade: feito.
10. Estoque avançado (insumos, ficha técnica): pendente.
11. Custos e margem: pendente (depende do item 10).
12. Inventário final de funcionalidades: ao terminar tudo.

### Ambientes e decisões preservados

- Repositório: `H:/Arquivos_Tricks/Servicos/Digital Tricks - Restaurantes`; muitas alterações não commitadas. Não limpar/reverter.
- Demo: frontend `http://localhost:5175/dashboard`, API `http://localhost:8082` (perfil demo, H2, push desligado, troca de plano imediata). Credenciais fictícias só da demo: `admin.sabor.da.praca` / `123456`.
- Produção conhecida: frontend `seguranca-20261203`, backend `push-20261203`. Acesso à VPS fica fora do repositório (o repositório é público).
- Backups/monitoramento para a etapa final; sem restaurante real ou contas de integração, seguir com testes locais. Privacidade: `contato@digitaltricks.com.br`.

## Revisão técnica e visual concluída nesta rodada — 03/12/2026, 16h48 (Fortaleza)

Este é o estado atual; registros abaixo preservam o histórico.

- [x] **Sessão:** respostas de refresh/401 iniciadas antes de logout ou troca de conta são descartadas, inclusive quando outra aba altera a sessão. Uma renovação antiga não sobrescreve o login novo nem limpa a renovação nova. Cinco testes frontend cobrem as corridas e o fluxo normal. O logout revoga a família de refresh no servidor; isso não representa uma lista de revogação imediata de todo JWT de acesso já emitido.
- [x] **Permissões revisadas:** testes confirmam bloqueio de equipe inativa com JWT ainda válido, vínculo revogado, redução do papel da empresa mesmo com ROLE_ADMIN antigo e rejeição de Origin externo em refresh/logout. Mantido o controle de acesso existente do servidor.
- [x] **HSTS publicado:** HTTPS por 30 dias no domínio e www, sem includeSubDomains/preload. Conferido em páginas, API e resposta 404 de asset; Nginx validado e recarregado com backup/reversão preparados.
- [x] **Contato de privacidade:** `contato@digitaltricks.com.br`, informado pelo usuário, incluído em `/politica-de-privacidade` para acesso, correção e exclusão de dados. Não atribuído nome de encarregado nem declarada conclusão de toda adequação à LGPD.
- [x] **Erros encontrados no lint:** corrigidos setter inexistente na troca de aba do perfil do cliente, import ausente do modal de produto em ofertas e retorno inseguro no finally do histórico. Histórico usa a lista ordenada; removido log que imprimia dados do pedido. Cache `.vite` e cobertura excluídos da análise.
- [x] **Push na demo:** consulta a disponibilidade antes da ativação; não pede permissão se o servidor não oferece push. Conferidos aviso de indisponibilidade e interruptor desabilitado no navegador; permissão real não solicitada.
- [x] **Validação final:** 159 testes backend e 74 frontend aprovados; build de produção concluído. Logs em `.publicar/seguranca-backend-final.log`, `.publicar/seguranca-frontend-20261203.log` e `.publicar/seguranca-20261203/build.log`.
- [x] **Publicação:** frontend `seguranca-20261203` ativo, contato e correções incluídos; HTML/worker/manifesto e cinco chunks JS públicos conferidos; login/API HTTP 200. Backend e banco não alterados. Detalhes em `DEPLOY-VPS.md`.

### Revisão visual que estava bloqueada — realizada em navegador isolado

Usado Playwright com Brave headless em perfil separado, somente na demo local. Não acessou abas pessoais. Evidências no workspace deste chat: `work/browser-qa/evidencias/` (caminho absoluto em `UX-REDESIGN-NOTAS.md`).

- [x] QR Code universal e mesas em desktop e 375 px, temas claro/escuro, sem overflow horizontal; PNG baixado de 480 × 480; folha de duas mesas gerada e exportada para PDF. Impressora física/leitura pela câmera não testadas.
- [x] Avisos sintéticos renderizados pelo React Toastify real: três pedidos na mesma situação exibem um resumo; mudança de situação desfaz o grupo. Não é homologação de push externo.
- [x] Comanda local com Água Mineral: divisão mostrada corretamente, transferência da mesa 1 para a 2 e pedido confirmado na mesa de destino. Dados apenas fictícios na demo.
- [x] Modais de confirmação de etapa, cancelamento, atribuição de entregador e saída para entrega conferidos no desktop/mobile. Confirmação de etapa executada na demo; cancelamento sem motivo e saída sem entregador ativo bloqueados. A demo não tem entregador ativo; saída real permanece coberta pelos testes de backend, não por uma entrega realizada.
- [x] Formulário e controles de estoque conferidos visualmente no desktop/mobile; regras de baixa/devolução cobertas pela suíte. Nenhuma quantidade de produção alterada.

### O que continua pendente

- **Lint completo:** dívida antiga de contratos PropTypes (mais de mil apontamentos), variáveis/imports sem uso e dependências de hooks. A auditoria de código-fonte está em `.publicar/lint-fonte-20261203.json`; não declarar lint limpo. Sem desativação global de regras para esconder os problemas.
- **Operação externa:** primeiro restaurante, contas/credenciais e homologação de Mercado Pago, WhatsApp/Meta, SMTP, fotos/geocodificação, push real com aba fechada e testes em Android/iOS; painel autenticado na produção.
- **Privacidade operacional:** definir e exercitar o processo de atendimento às solicitações de dados; o canal foi publicado, mas não foi enviado e-mail nem testada sua caixa postal. Documentação anterior não contém inventário completo de conformidade.
- **Decisões adiadas:** planos/cobrança sem regras definidas; backup externo e monitoramento para a etapa final. Demo e servidores locais mantidos disponíveis.

## QR Code e avisos agrupados publicados — 03/12/2026, 16h33 (Fortaleza)

Este registro substitui o estado de implementação/publicação da pausa abaixo; os detalhes da solicitação foram preservados como histórico.

- [x] **QR Code:** prévia em PNG responsivo substitui o canvas cujo tamanho era alterado pela biblioteca; novos cards, instruções, links e ações, grade de mesas e formulários adaptáveis ao celular. Mantidos download, cópia do link e folha de impressão. Conferência visual do cardápio universal no desktop escuro realizada na rodada anterior.
- [x] **Avisos temporários de pedidos:** acima de dois pedidos distintos na mesma situação, um resumo (“3 pedidos atrasados no preparo”, por exemplo). Um ou dois permanecem individuais; eventos repetidos não aumentam a contagem; mudança de etapa remove o aviso antigo; fechar o grupo remove seus avisos temporários; histórico individual preservado. Pagamentos continuam com instruções próprias.
- [x] **Correção na revisão:** IDs novos quando avisos individuais reaparecem após o grupo diminuir, evitando colisão com a animação de saída. Updates sem o atraso padrão de 100 ms, para não reaparecerem depois de mudança de etapa/limpeza da sessão.
- [x] **Validação:** 68 testes frontend aprovados, incluindo oito cenários de agrupamento; build de produção concluído com a API pública. Não houve alteração de backend ou banco nesta publicação, nem reexecução da suíte backend.
- [x] **VPS:** release `qrcode-avisos-20261203` ativa. HTML, worker e manifesto comparados na ativação; seis arquivos JS/CSS públicos conferidos por SHA-256; login e API HTTP 200. Backend/Nginx ativos, zero reinícios automáticos do backend. Procedimento e hashes em `DEPLOY-VPS.md`.
- [ ] **Homologação visual ainda pendente:** QR Code no mobile/tema claro, download e impressão efetivos no navegador, avisos agrupados em interação real; fluxos de transferência/divisão, estoque e modais de pedidos/entrega. Nesta rodada, o navegador integrado estava inacessível e a captura nativa retornou outra aplicação, sem permitir interação confiável. Testes de código e HTTP não substituem essa homologação.
- **Demo mantida:** frontend `http://localhost:5175/dashboard#qrcode` e backend na porta 8082 responderam HTTP 200; abertura da aba solicitada no painel do Codex. Processos não encerrados.
- **Decisões mantidas:** integrações reais e primeiro restaurante aguardam dados/contas; cobrança/planos adiados; backup e monitoramento para a etapa final. Não houve pagamento, mensagem nem push real nesta rodada.

## Histórico do ponto de retomada — 03/12/2026 (pausa solicitada)

O usuário pediu para anotar os ajustes abaixo e o trabalho em andamento para continuar depois. **Os dois ajustes novos ainda não foram implementados nem publicados.** Este registro prevalece sobre conclusões históricas de revisão visual abaixo.

### Notificações dos pedidos — novo pedido

- [ ] Quando houver **mais de 2 notificações da mesma situação de pedido**, apresentar apenas **1 notificação resumida**: **“X pedidos [em situação X]”**. Exemplo: “3 pedidos em preparo”. Agrupar por situação; não juntar situações diferentes. Com 1 ou 2, o pedido não exige agrupamento.
- [ ] Aplicar à exibição simultânea dos avisos do painel, evitando a pilha de notificações individuais. Preservar os registros individuais no histórico; o pedido é de resumo da apresentação, não de exclusão dos avisos.
- Pontos de entrada: `frontend/src/context/RestaurantNotificationContext.jsx`, `frontend/src/utils/notificacoesPainel.js` e `frontend/src/components/dashboard/DashboardNotifications.jsx`. Conferir contagem por pedidos distintos, atualização do grupo e comportamento ao mudar de situação, para não contar avisos repetidos do mesmo pedido.

### QR Code do cardápio — novo pedido

- [ ] **Refatorar o design da aba QR Code cardápio**, que o usuário informou estar quebrado. Conferir desktop e mobile, temas claro/escuro, largura dos blocos, ações e prévia/impressão.
- Pontos de entrada: `frontend/src/components/dashboard/GerenciarQRCode.jsx`, `frontend/src/utils/folhaQRCodes.js` e estilos compartilhados do dashboard. A causa visual ainda não foi diagnosticada; não considerar concluído pelo registro histórico de padronização.

### Trabalho que estava em andamento

- A tarefa era concluir a revisão local dos fluxos e **deixar a demo aberta**. Frontend e backend foram iniciados; ambos responderam HTTP 200 na conferência desta pausa. A demo está aberta no painel do Codex em `http://localhost:5175/dashboard/login`; também foi observado o dashboard autenticado no Brave.
- Nesta rodada de revisão, antes deste registro, **não houve alteração no código da aplicação nem nova publicação na VPS**. As alterações já presentes no diretório de trabalho devem ser preservadas; há diversos arquivos modificados e novos ainda sem commit.
- A revisão visual não terminou: o navegador integrado estava inacessível à automação; o controle nativo retornou imagem de outra janela e detectou interação manual. Não executar cliques sobre essas imagens nem declarar os fluxos visualmente aprovados.
- Continuam pendentes: transferência/divisão de mesas, folha de QR Codes, estoque e modais de confirmação/cancelamento/seleção de entregador/saída para entrega, em desktop e mobile.
- Na leitura do código, ficou uma **hipótese a verificar**, ainda sem correção: `NotificacoesConfig.jsx`/`pushPainel.js` podem pedir permissão do navegador antes de verificar se o servidor disponibiliza push. Na demo, push está desligado; avaliar informar essa indisponibilidade antes de pedir permissão, preservando a exigência de gesto do usuário dos navegadores.
- Última validação concluída anteriormente: **155 testes backend e 60 frontend**, builds aprovados; push publicado na VPS. Recebimento real com aba fechada/dispositivo continua sem homologação. Não houve nova execução das suítes nesta pausa.
- Ordem sugerida para retomar: corrigir o QR Code e agrupar as notificações; revisar visualmente essas alterações e os fluxos restantes; executar os testes/builds pertinentes; conferir a publicação conforme a autorização já dada.

### Demo e limites preservados

- Frontend: `http://localhost:5175`; backend: `http://localhost:8082`; perfil `demo`, H2 em memória, push desativado. Credenciais fictícias da demo: `admin.sabor.da.praca` / `123456`.
- Processos mantidos nas sessões de execução **5336 (frontend)** e **68413 (backend)**. Esses identificadores são desta sessão; verificar as portas antes de reiniciar. Os dados simulados são reiniciados quando o backend encerra.
- Se necessário reiniciar: em `restaurante`, executar `java -jar target/restaurante-0.0.1-SNAPSHOT.jar --spring.profiles.active=demo --server.address=127.0.0.1 --server.port=8082 --cors.allowed-origins=http://localhost:5175 --app.frontend-url=http://localhost:5175 --push.enabled=false`; em `frontend`, definir `$env:VITE_API_URL='http://localhost:8082/api'` e executar `npm run dev -- --host 127.0.0.1 --port 5175 --strictPort`.
- Planos/cobrança continuam adiados; backup/monitoramento ficam para a etapa final. Continuar com testes locais enquanto não houver restaurante e contas de integração reais. Não enviar pagamentos, mensagens ou notificações reais como parte da demo.
- Produção: `ssh a VPS (endereço fora do repositório)`, site `https://www.digitaltricks.com.br`; última publicação documentada: backend `push-20261203`, frontend `push-20261203-ajuste`. Evidências e procedimento em `DEPLOY-VPS.md`; esta pausa não conferiu novamente a VPS.

## Decisões de continuidade — 03/12/2026

- **Planos e cobrança adiados pelo dono:** regras e funcionalidades de cada plano ainda serão definidas. Não ativar cobrança ou limites arbitrários.
- **Backup e monitoramento como pendência final:** retomar somente depois das demais funcionalidades, conforme solicitado. O backup diário atual permanece na própria VPS; isso não equivale a uma cópia externa.
- **Sem restaurante real ou contas de integração por enquanto:** continuar usando testes locais. Não cadastrar dados fictícios na produção nem enviar pagamentos/mensagens reais.
- **Push publicado às 16h15 (Fortaleza):** opt-in em Perfil → Notificações → "Avisar com o painel fechado", por aparelho, categoria, usuário e restaurante; cancelamento ao sair; fila com retentativa e expiração; aviso genérico sem nomes/dados de pedidos. Evita duplicação com o aviso de sistema da aba. **155 testes backend e 60 frontend aprovados**, builds e endpoints HTTPS conferidos. Migração `20261211_push_painel.sql` validada duas vezes em PostgreSQL isolado antes da produção. Chaves VAPID geradas na VPS e preservadas no arquivo de segredos (modo 600); nenhuma inscrição criada e nenhum push real enviado.
- **Homologação ainda pendente:** revisão visual completa dos novos fluxos e teste de push em navegador/dispositivo com a aba fechada e permissão concedida. O acesso ao navegador integrado permanece indisponível neste chat; testes de código e API não substituem essa conferência.

## Publicação verificada — 03/12/2026, 15h54 (Fortaleza)

- **Pacote publicado:** `pacote-20261203-final`, frontend e backend, com as cinco migrações `20261206` a `20261210`. Site e API HTTPS respondem; serviços ativos; 14 colunas novas, tabela de avisos e permissões da aplicação conferidas. Backup anterior à ativação preservado e íntegro. Detalhes e hashes em [DEPLOY-VPS.md](DEPLOY-VPS.md).
- **Falha das comandas corrigida:** normalização dos horários para a precisão de microssegundos do banco. O teste novo reproduziu o total zero antes da correção; depois, a suíte completa passou: **147 testes backend e 54 frontend**, sem falhas, além dos builds de produção.
- **Migrações:** backup restaurado no PostgreSQL isolado `geste_validacao_pacote_20261203`; cinco migrações aplicadas duas vezes sem erro. Na produção, executadas como papel `geste`, que é dono da tabela e sequência novas.
- **Fluxos locais conferidos pela API:** pedido presencial, comanda de R$ 6,50, transferência entre mesas preservando o saldo, pedido de divisão em três pessoas, fechamento da conta e leitura de aviso persistida após novo login. Sem pagamento ou mensagem real.
- **Revisão visual parcial:** login, painel, cadastro de mesas e formulário do pedido presencial abertos na demo. O acesso ao navegador ficou indisponível durante a continuação; a confirmação visual completa de transferência, divisão, impressão e estoque continua pendente. Não confundir os testes de API com homologação visual.
- **Ainda falta para operação real:** cadastrar o primeiro restaurante (produção continua com zero), configurar e homologar integrações externas, revisar o painel logado em produção. Push com painel fechado, cobrança/limites dos planos, backup externo e monitoramento continuam no backlog.

## Histórico da conferência — 03/12/2026, 13h (Fortaleza)

Esta conferência distingue implementação local de publicação. Os itens históricos abaixo podem continuar marcados como pendentes mesmo quando já existe código local.

- **Dashboard:** o redesenho das abas está consolidado no commit `4afe4c2`, seguido pelas melhorias até `06355bd`. Não é necessário reiniciar o redesenho do zero.
- **Validação atual:** 54 testes de frontend aprovados e build de produção concluído. Suíte completa do backend: 146 testes, 145 passaram e 1 falhou (`MesasComandaTest.transferePedidosEntreMesas`, total esperado 40,00, recebido 0,00). A reexecução isolada desse teste passou; investigar a instabilidade antes de considerar a rodada validada. Logs da auditoria no diretório de trabalho deste chat (`auditoria-atual-backend.log` e `auditoria-transferencia.log`).
- **Código local ainda não publicado:** divisão/transferência de mesas, impressão conjunta de QR Codes, histórico do sino no servidor, alertas de preparo/entrega, mídia/status do WhatsApp e controle de estoque têm alterações no diretório de trabalho. Não classificar como funcionalidades homologadas só porque há código.
- **VPS:** Nginx e backend ativos; Home HTTP 200. Backend ativo desde 03/12 às 11:26:15 (Fortaleza). Banco consultado somente para leitura: zero restaurantes; tabela `aviso_painel` e novas colunas das migrações `20261206` a `20261210` ausentes. Aplicar o pacote e as migrações somente após resolver a validação, com backup.
- **Próximos passos:** investigar a falha intermitente de transferência; homologar as cinco migrações em PostgreSQL isolado; concluir a revisão dos novos fluxos no navegador; publicar o pacote consistente; cadastrar/configurar o primeiro restaurante e homologar as integrações externas.
- **Ainda dependem de implementação ou configuração:** push com painel fechado; cobrança e aplicação dos limites dos planos; backup externo e monitoramento; credenciais e homologação de Mercado Pago, WhatsApp/Meta, SMTP, upload de fotos e geocodificação. Não foram enviados pagamentos ou mensagens reais nesta auditoria.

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
- [x] **Outros atrasos e estoque:** alertas por limite de preparo/entrega e estoque baixo implementados, testados e publicados em 03/12. Controle de estoque é opcional por produto; baixa nos pedidos e devolução no cancelamento cobertas pelos testes.
- [x] **Notificações por usuário** (03/12/2026): conexão em tempo real só com usuário do painel logado; histórico do sino e preferências guardados por usuário (outro usuário no mesmo navegador não vê nem marca os avisos do anterior); ao sair, a conexão fecha, os avisos abertos somem e eventos atrasados não tocam som.
- [x] **Histórico no servidor:** avisos e leitura salvos por usuário/restaurante, publicados em 03/12; persistência da leitura conferida após novo login na API local.
- [x] **Aviso com o painel fechado — implementação:** service worker e Web Push com ativação explícita por aparelho publicados em 03/12 às 16h15; detalhes e limites na seção de continuidade acima.
- [ ] **Aviso com o painel fechado — homologação real:** validar recebimento com a aba fechada, clique no aviso, saída da conta e permissões em Android/iOS e desktop. Não declarar essa entrega homologada apenas pelos testes locais.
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
- [x] **HSTS:** publicado e conferido em 03/12, conforme registro atual acima.
- [x] **Sessão do painel e papéis da equipe:** revisão e regressões locais em 03/12; escopo e limites no registro atual.
- [ ] **Privacidade operacional:** contato publicado; processo de atendimento às solicitações e inventário completo ainda pendentes.

### 5. Produto e comercial (dependem de decisão do dono)

- [ ] **Planos e cobrança:** não há cobrança implementada. O site mostra "plano anual com 20% de desconto" e limites de pedidos por mês que o sistema não aplica. Definir o canal e o horário do suporte prometido nos planos (Etapa 07).
- [x] **WhatsApp, implementação de status e mídia:** código de status de entrega/leitura e fotos, áudios e documentos publicado em 03/12, com testes locais. Homologação com Meta e número autorizado continua pendente.
- [ ] **WhatsApp, próximos passos:** aviso de loja fechada e conversa travada; botões; provedor de tecnologia da Meta; homologação real dos avisos de status do pedido (ver item 2).
- [x] **Pedido na mesa — conta e garçom** (03/12/2026): mesas cadastradas no servidor (tela Mesas e QR Code; lista antiga do navegador migra sozinha); comanda por mesa que junta os pedidos até a conta ser fechada; no cardápio da mesa o cliente chama o garçom, vê a conta (total, já pago pelo celular, a pagar) e pede a conta escolhendo cartão, dinheiro ou PIX; no painel, tela Mesas com situação de cada mesa, aviso no sino e contador no menu, atender chamado e fechar a conta (pedidos a pagar no local ficam pagos). Fechar conta: dono ou gerente. Migração `20261204_mesas_comandas.sql`.
- [x] **Mesa, pacote publicado:** divisão simples da conta, transferência de pedidos, folha conjunta de QR Codes e opção "Na mesa" no checkout. Transferência/divisão/fechamento conferidos pela API; cálculo da divisão e geração da folha cobertos nos testes do frontend. Revisão visual completa segue pendente, conforme registro acima.
- [ ] **Mesa, decisão de permissão:** permitir que o atendente feche a conta, se o dono quiser; atualmente dono/gerente.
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
