> **04/12/2026 — rodada atual:** aparência pública com prévia, estoque avançado, custos históricos no Analytics e unificação dos links de acompanhamento implementados. Estado de publicação, evidências e próximos passos no primeiro bloco de `PENDENCIAS.md`; inventário em `FUNCIONALIDADES.md`.

> **04/12/2026 — última rodada concluída localmente:** acompanhamento de pedido redesenhado com etapas animadas e modalidades reais, retorno ao cardápio do restaurante corrigido, carrinho lateral simplificado com dialog nativo, taxa mínima/frete grátis por km e localização da loja revisados. 190 testes backend e 91 frontend; builds aprovados e conferência desktop/mobile. Sem publicação. O usuário solicitou desligar o computador após concluir; ponto de retomada completo no início de [PENDENCIAS.md](PENDENCIAS.md).
> **Pausa solicitada em 03/12/2026 — estado mais recente:** o novo Analytics foi interrompido em implementação, sem publicação e sem validação final. O ponto exato de retomada, resultados dos testes, pendências técnicas e todas as novas solicitações estão no início de [PENDENCIAS.md](PENDENCIAS.md), seção **PAUSA ATUAL**. Não confundir os registros históricos de conclusão abaixo com a versão nova.
>
> **Novos pedidos registrados:** personalização do perfil (cores, temas, layouts, preview, logotipo); verificar cálculo real do raio; taxa mínima e quilômetros para frete grátis; esconder quantidade disponível no cardápio; otimizar lateral do carrinho; acompanhamento de pedido profissional baseado na home e animado por etapa; vínculo automático à conta existente/criada durante o pedido; corrigir retorno ao cardápio; estoque básico por unidade e avançado por ficha técnica/insumos com custos e integração ao Analytics; ao final de todo o trabalho, listar todas as funcionalidades do sistema. Nenhum desses novos pedidos foi implementado nesta pausa.
# Redesenho de UX/UI — notas para retomar (01/12/2026)

## Revisão visual retomada e realizada — 03/12/2026

O bloqueio da automação das janelas pessoais foi contornado com um navegador **isolado** de teste (Playwright + Brave headless), somente em localhost e com dados fictícios. Não é necessário continuar registrando os fluxos abaixo como “não foi possível abrir”.

- QR Code universal e mesas: desktop 1440 px e mobile 375 px; temas claro e escuro; PNG de 480 × 480 baixado; folha de duas mesas exportada em PDF. Sem overflow horizontal nos estados conferidos. Não houve impressão física.
- Notificações: três avisos sintéticos de atraso na entrega apareceram como um resumo no React Toastify real; retirada de um pedido do grupo voltou aos avisos individuais. Captura `avisos-final.png`.
- Mesas: criação de pedido local, divisão de R$ 3,50 em duas partes de R$ 1,75 e transferência da mesa 1 para a 2 pela interface, preservando pedido e valor. Capturas de divisão/transferência em mobile e desktop.
- Pedidos: confirmação de etapa, motivo obrigatório de cancelamento, atribuição e conferência de saída para entrega. Sem entregador ativo na demo, confirmação de saída corretamente desabilitada. Modais conferidos em 375 px e desktop.
- Estoque: formulário e seção “Controle de estoque” conferidos no mobile e desktop, com ações acessíveis. Regras funcionais validadas pelos testes backend.
- Perfil → Notificações: push indisponível na demo agora aparece desabilitado e não solicita permissão. Contato público de privacidade definido pelo usuário e publicado.
- Evidências: `C:/Users/psnpa/Documents/Codex/2026-12-01/h-arquivos-tricks-servicos-digital-tricks/work/browser-qa/evidencias/`. Scripts de conferência no diretório pai; usam dados locais e alguns alteram pedidos fictícios. Capturas `qr-claro-final.png` e `qr-claro-mobile-final.png` substituem capturas transitórias feitas durante troca de tema.
- 159 testes backend, 74 frontend e build aprovados. Frontend publicado como `seguranca-20261203`; demo mantida. Restam integrações/dispositivos reais e dívida de lint, detalhados no topo de `PENDENCIAS.md`.

## QR Code e notificações publicados — 03/12/2026, 16h33 (Fortaleza)

- QR Code universal e mesas redesenhados com PNG responsivo, cards com ações organizadas, instruções e formulários que se reorganizam no celular. Prévia não depende mais do tamanho de canvas definido pela biblioteca.
- Avisos temporários agrupam mais de dois pedidos distintos por situação, mantêm histórico individual e atualizam/removem a contagem ao mudar de etapa ou fechar o grupo. Corrigidas colisões de IDs durante animações de saída e updates atrasados.
- 68 testes frontend e build aprovados. Release `qrcode-avisos-20261203` publicada e arquivos públicos conferidos por hash. Backend e banco mantidos.
- Conferido visualmente na rodada anterior: QR Code universal no desktop escuro. Ainda faltam mobile/tema claro, download/impressão no navegador e fluxo real dos avisos. Nesta rodada, controle visual indisponível/inconsistente; não classificar como revisão visual completa. Demo local mantida aberta/disponível. Estado completo em `PENDENCIAS.md`.

## Histórico da retomada solicitada — 03/12/2026

O usuário pediu para **registrar e continuar depois**. Pendências novas, ainda sem implementação/publicação:

- **Notificações:** acima de 2 avisos de pedidos na mesma situação, substituir a exibição simultânea por um único resumo **“X pedidos [em situação X]”**; exemplo: “3 pedidos em preparo”. Agrupar por situação e preservar o histórico individual.
- **QR Code cardápio:** refatorar o design da aba, informado pelo usuário como quebrado. Diagnosticar e conferir desktop/mobile e os dois temas, incluindo ações e impressão. Este pedido reabre a revisão dessa aba apesar dos registros anteriores de padronização.

Estava em andamento a revisão local de mesas (transferência/divisão), impressão de QR Codes, estoque e modais de pedidos/entrega. A demo foi iniciada e deixada aberta em `http://localhost:5175/dashboard/login`, com backend local na porta 8082. A automação visual não concluiu a conferência por indisponibilidade do navegador integrado e inconsistência no controle da janela nativa. Não houve mudança no código da aplicação nesta rodada. Contexto completo, comandos para reiniciar, resultados anteriores e ordem de continuidade: **seção “Ponto de retomada — 03/12/2026” de [PENDENCIAS.md](PENDENCIAS.md)**.

Pedido do usuário: retrabalhar o UX/UI do projeto **antes** de resolver as demais pendências, com estilo e cores baseados em `H:\Arquivos_Tricks\Servicos\Digital Tricks\public_html` (site da Digital Tricks).

## Padrão único do dashboard — 03/12/2026

Atualização: o quadro de Pedidos e a janela de pedido presencial também passaram para o padrão (variáveis `--dw-*` em `pedidos/orders.css`), e o Perfil ganhou a aba Notificações. Publicado junto com o sistema de notificação (ver `PENDENCIAS.md`).

Este é o estado mais recente; registros abaixo preservam o histórico e podem mencionar pendências já concluídas.

- Base comum em `frontend/src/components/dashboard/DashboardUI.jsx` (`Workspace`, `PageHeading`, `Metrics`, `EmptyState`, `SectionNav`) e `dashboard-ui.css` (variáveis `--dw-*` para tema claro e escuro, tabelas, listas no celular, botões `dw-button`).
- No padrão: Cardápio, Equipe, Clientes, Pedidos, Atendimento, Cupons, Analytics, QR Code, Fidelidade e Perfil (com a conexão do WhatsApp e a aba Notificações).
- Clientes passou a ler o nome de `nomeCompleto` (a tela mostrava "Cliente" para todos).
- Sobras do redesign removidas (imports, animações e componentes sem uso). Filtros das barras de busca ocupam a largura toda no celular.
- Conferido na demo: desktop 1440 px nos temas escuro e claro, celular 375 px sem rolagem lateral em todas as seções, conversas do Atendimento com dados simulados no navegador. 37 testes e build aprovados.

## Atualização publicada em 03/12/2026 — dashboard simplificado

- Cabeçalho redundante removido: sem cartão de título, ícones repetidos ou “Operação ao vivo”. Cada seção mantém seu próprio título.
- Notificações junto ao tema na lateral desktop e no topo compacto do mobile. O painel mostra a conexão, permite abrir pedidos, limpar avisos e fechar por Escape ou clique fora.
- Menu fechado no mobile deixa de receber foco/interações de acessibilidade; busca dos pedidos ganhou nome acessível explícito.
- Carregamento do contexto de notificações separado das páginas públicas. JavaScript inicial caiu de 547,27 kB para 456,24 kB (aproximadamente 17%); gzip de 172,67 kB para 145,23 kB. Build sem aviso de chunk acima de 500 kB.
- Validação: 37 testes de frontend aprovados e build de produção concluído. Conferidos localmente com dados fictícios: dashboard desktop, notificações, histórico/busca/detalhes, conferência de entrega e mobile em 360 px. A confirmação de entrega ficou corretamente desabilitada sem entregador ativo no ambiente de demonstração.
- Checkout local completo de retirada agendada e pagamento em dinheiro: pedido #41, total R$ 9,90, mantido após recarga. Nenhum pedido de teste foi criado em produção.
- Frontend publicado na VPS, arquivos conferidos por SHA-256 e HTML público igual ao novo build. Home e login abriram no navegador sem erros de console; Nginx e backend ativos. Backend e banco não foram alterados nesta publicação.
- Restam: homologação externa de Mercado Pago (PIX/cartão/webhooks), WhatsApp integrado e geocodificação real, dependentes dos ambientes ainda não configurados. A revisão autenticada dos fluxos em produção continua distinta da validação local concluída.

## Estado verificado em 03/12/2026 — publicação concluída

Este registro substitui as pendências antigas de publicação abaixo. As alterações foram reunidas no commit `81842a4` e houve publicação posterior à preparação deste chat. A conferência SSH confirmou o serviço iniciado em 02/12/2026 às 18:49:39 (Fortaleza), ativo e sem reinícios automáticos.

- Home, login do dashboard e API pública responderam HTTP 200 por HTTPS.
- JAR ativo contém confirmação idempotente, início de entrega e filtros de histórico; frontend ativo contém contato pelo WhatsApp, confirmação da saída, troco e chave de confirmação do checkout.
- Coluna `conteudo_confirmacao_hash` e índice único válido `ux_pedido_chave_lancamento` confirmados no PostgreSQL de produção.
- Backup diário com `pipefail` ativo. Arquivo `geste-20261203-033001-y3CvoD.sql.gz` restaurado com sucesso em banco separado: 32 tabelas, índice de confirmação válido e nenhum endereço órfão de pedido. Banco de verificação mantido na VPS: `geste_validacao_backup_20261203_0136`.
- Não foi necessário reenviar o pacote anterior nem reiniciar a produção nesta conferência.
- Pendências daquela conferência: cabeçalho, revisão local e bundle foram tratados na atualização acima. Homologação externa e revisão autenticada em produção continuam pendentes.

## Solicitação concluída — cabeçalho do dashboard

Pedido do usuário em 02/12/2026, para depois da publicação: readaptar os layouts e remover redundâncias do cabeçalho. O título da seção, os ícones repetidos e o texto **Operação ao vivo** são desnecessários. Reorganizar também as notificações para manter a função sem repetir informações do conteúdo. Solicitação implementada e publicada em 03/12/2026, conforme a atualização mais recente acima.

## Contato com cliente pelo pedido — 02/12/2026

Atalho de WhatsApp nos cards de todas as etapas, nos detalhes (inclusive histórico) e na conferência de saída para entrega. Abre nova aba com mensagem sobre o número do pedido; o operador revisa e envia. Não realiza envio automático. Contato indisponível quando falta telefone válido. Telefones nacionais recebem DDI 55 sem duplicar o prefixo; internacionais explícitos são preservados. Cliente e telefone continuam sem texto visível nos cards de aceite/preparo. Validação: 37 testes de frontend e build aprovados. Alteração local, sem publicação.

## Refinamento dos cards e saída para entrega — 02/12/2026

- Aceite/preparo sem contato ou endereço nos cards. Prontos/em rota exibem destinatário, telefone e endereço, incluindo complemento e CEP.
- Ícone e modalidade ao lado do número. Produtos em 16 px; variações, adicionais, remoções e observações em 14 px. Seleções completas e observação geral visíveis na fila.
- Iniciar entrega sempre abre conferência com seleção de entregador ativo, destino, contato, itens, observações e pagamento/troco conforme as permissões existentes. Entregador já atribuído vem selecionado, quando ainda ativo.
- Novo `POST /api/pedidos/admin/{pedidoId}/iniciar-entrega`: atribuição e saída na mesma transação, com bloqueio do pedido, validação da empresa/entregador/modalidade/etapa e auditoria. Só muda a etapa após confirmar.
- Validação desta alteração: 30 testes de pedidos no backend, 35 testes de frontend e build aprovados. Testes de renderização cobrem ocultação dos dados nas primeiras etapas, endereço nas últimas e conferência de troco/permissões. Alterações locais, sem publicação nesta rodada.

## Pedidos e histórico — 02/12/2026

Implementação local, ainda não publicada:
- Filas com identidade por etapa, contadores, tempo desde a criação, modalidade e ações destacadas. No mobile, seleção de uma etapa por vez.
- Busca por número, nome ou telefone e filtro de modalidade na operação. Mesa/QR Code separado de retirada no balcão.
- Histórico com lista responsiva, situação, resumo de itens, paginação e filtros de busca/modalidade/situação/período de criação. Os filtros são aplicados no servidor antes da paginação, sempre limitados ao restaurante autorizado.
- Detalhes em painel lateral com cliente, itens/adicionais, pagamento e linha do tempo. Valores permanecem restritos aos detalhes e aos perfis autorizados; cancelamento continua exigindo motivo.
- Validação: 122 testes de backend e 32 de frontend aprovados; build aprovado. Depois, o caso de busca por telefone foi reexecutado e aprovado com telefone armazenado formatado. Bundle principal: 547,26 kB; permanece o aviso de tamanho.
- Conferida renderização das filas no navegador local, em tema escuro. A sessão voltou ao login durante a conferência; revisão visual interativa do histórico, painel de detalhes e mobile ainda pendente. Filtros, paginação, isolamento de empresas e restrições financeiras cobertos pelos testes de integração.

## Verificação atual — 02/12/2026

- Base atual conferida: commit `dc4db77`, incluindo as novas seções da Home e os ajustes de mesa/QR Code. As correções de integridade do checkout e publicação continuam como alterações locais sem commit.
- Checkout ativo: `CarrinhoPage` usa `CheckoutSemLogin`. Preços, cupom, frete e horário são validados no servidor; a mesa aparece somente na retirada. Componentes antigos de finalização/endereço foram removidos.
- Correções desta revisão, ainda sem commit: visitante não herda o e-mail de uma conta pelo telefone; confirmação repetida usa chave persistida para devolver o mesmo pedido, inclusive após recarga ou resposta perdida; backup e publicação propagam falhas corretamente.
- Evidências atualizadas em 02/12/2026: **117 testes de backend**, **31 testes de frontend** e **build aprovados novamente** no estado atual. Os **7 cenários dos scripts** passaram na rodada anterior. Concorrência de confirmações coberta com cliente novo e existente. As migrações de 01, 04 e 05/12 foram reexecutadas em PostgreSQL 18 isolado, com dados fictícios; endereço histórico preservado e backup SQL restaurado em outro banco com dados conferidos.
- Bundle principal atual: **540,99 kB** (170,59 kB gzip), com aviso de tamanho; Analytics separado: 417,88 kB. Browserslist atualizado; o aviso de base desatualizada não aparece mais no build.
- Revisão visual atual: cardápio/modal e checkout a 360 px, pagamento a 1366 px, foco por teclado, nome/endereço obrigatórios, cupom inválido, decisão de troco e total de R$ 9,90 conferidos. A confirmação fictícia foi acionada, mas a sessão foi interrompida antes de conferir a tela final e a recarga; o acesso ao navegador ficou indisponível na retomada.

### Pendências confirmadas no código

1. **Homologação externa:** PIX/cartão e webhooks do Mercado Pago, mensagens reais do WhatsApp e delivery com geocodificação real. O usuário confirmou que ainda não há ambiente de testes e pediu concluir os testes locais; não foram enviados pagamentos ou mensagens reais.
2. **Banco da VPS:** o ensaio com PostgreSQL 18 local e dados fictícios foi aprovado. Falta validar uma cópia do banco real da VPS e seu backup antes da migração de produção. Os binários locais estão em `C:/Program Files/PostgreSQL/18/bin`; a instância temporária usa somente `127.0.0.1:55432`.
3. **Publicação:** acesso SSH à VPS autorizado pelo usuário e confirmado. Backend, PostgreSQL e Nginx ativos; API responde HTTP 200. A VPS recebeu atualização em 02/12 às 17:54 (Fortaleza), mas a inspeção do JAR, JavaScript, script de backup e esquema confirmou ausência da confirmação idempotente, do `pipefail` e da coluna `conteudo_confirmacao_hash`. Publicar as correções locais após backup e validação. O script local exige HTTP 200, mas ainda não faz rollback automático.
4. **Revisão visual final e desempenho:** concluir a conferência da tela após confirmação e recarga, incluindo as alterações recentes de mesa/QR Code; avaliar redução do bundle inicial. A atualização do Browserslist já foi concluída.

A garantia contra repetição vale para o checkout atualizado e integrações que enviam `X-Pedido-Requisicao`. Clientes antigos sem esse cabeçalho mantêm o comportamento anterior. A chave fica no navegador até o código do pedido ser salvo e o carrinho limpo; o banco guarda apenas hashes. Se o armazenamento impedir a gravação da chave, a confirmação não é enviada.

As seções abaixo preservam o histórico do redesenho; este levantamento tem precedência sobre estados e próximos passos antigos.

## Estado da identidade em 01/12/2026
**Identidade aplicada e commitada.** Conferido no navegador: Home, cardápio, login, Termos, Política, painel (Pedidos, Cardápio, Cupons, Fidelidade) e TV da cozinha.

- **Tokens no `tailwind.config.js`:**
  - `brand` (escala do roxo `#7c5cff`, 50–950), `ink #17151d`, `night #050505`, `canvas #f5f3f9`;
  - fontes `sans` (Inter) e `display` (Manrope);
  - sombras `card` e `brand`.
- **Vermelho da marca antiga (`#E5252A`, gradientes, botões principais vermelhos) trocado por `brand-*`** em cerca de 70 arquivos:
  - Home, cardápio, carrinho, checkout, login/cadastro, painel, produtos, usuários, cupons e fidelidade;
  - histórico do cliente, aguardando pagamento e Termos (agora com fundo escuro, antes ilegível).
- **Vermelho mantido de propósito:**
  - erros e validação;
  - status cancelado e pagamento recusado;
  - exclusões (`ConfirmDialog`) e botão "Sair";
  - notificação de erro;
  - queda de métrica no analytics;
  - preço de oferta, "esgotado" e "obrigatório".
- **Âmbar mantido de propósito:**
  - avisos ("Atrasado" na cozinha, tutorial);
  - troféu e estrelas da fidelidade ("ouro");
  - pagamento na entrega e cupons.
- **Cores por seção no painel** (violeta, fúcsia etc. em `Dashboard.jsx`/`SideBar.jsx`) mantidas como identificação de cada seção.
- **Acentos corrigidos** nos textos visíveis da fidelidade (painel e modal do cliente).

### Revisão de 01/12/2026 (segunda rodada)
- **Conferido:**
  - desktop: analytics, QR Code, equipe, clientes e perfil da loja;
  - celular 390 px: painel, cardápio, carrinho/checkout, histórico e perfil do cliente.
  - Sem rolagem horizontal em nenhuma dessas telas.
- **Painel no celular:** não havia botão para abrir o menu lateral (defeito antigo, nunca existiu). Criada uma barra superior só no celular (`md:hidden`) com "Abrir menu", marca e seção atual.
- **Clientes:** o destaque "Total gasto" estava meio vermelho, meio roxo; agora é roxo. O foco do campo na edição de usuário também passou para o roxo.
- **"Meus pedidos":**
  - fundo bege/laranja antigo → `canvas`;
  - rótulos para os status reais (Recebido, Em preparo, Pronto, Pronto para retirada, Saiu para entrega, Retirado). Antes apareciam crus, como "EM_PREPARO".
- **Fundo das páginas:** cinza → `canvas` + texto `ink` em App (carregamento/erro), PrivateRoute, Aguardando pagamento, Pedido feito, cardápio por QR (`MenuPublico`), painel do usuário e painel claro.
- **Fotos de produto:** `/placeholder-food.jpg` e `/placeholder.png` não existiam (o Vite devolvia HTML e a imagem aparecia quebrada).
  - Criado `public/placeholder-food.svg` no estilo da marca.
  - Todas as imagens de produto agora têm `onError` com fallback (cardápio, ofertas, modal, carrinho, popup, pedido confirmado).

### Painel mais leve (01/12/2026)
- **Medição antes:** rede rápida (cada aba com 1–2 requisições, cerca de 0,2 s), então o peso era outro.
  - Três cabeçalhos empilhados antes do conteúdo: card da seção com frase genérica, "Painel de gerenciamento" com data, e o cabeçalho do próprio componente.
  - Conteúdo dentro de uma moldura extra (card dentro de card).
  - Barra lateral esticando até 5.181 px com `backdrop-blur`.
  - Arquivo principal de 1,67 MB com todas as abas.
- **Agora:**
  - um cabeçalho compacto por aba (ícone, nome, selo, tempo real, sino), sem moldura extra;
  - barra lateral `md:sticky md:h-screen` com rolagem própria e sem blur;
  - topo do desktop sem os 80 px vazios;
  - no celular, o título fica só na barra superior;
  - cada aba carregada sob demanda (`React.lazy` + `Suspense`): arquivo principal **961 KB**; o Analytics, com 417 KB de gráficos, só baixa ao abrir a aba.
- **Resta:** o Analytics leva cerca de 0,1 s para montar os gráficos. As abas Pedidos e Analytics ainda têm um título interno ("Gestão de pedidos", "Analytics") abaixo da faixa, porque é ali que ficam os botões Atualizar e Novo pedido.

### Fotos de exemplo (01/12/2026)
- Os 20 produtos da demonstração (12 do Sabor da Praça e 8 do Burger King Dom) agora têm foto: `ProdutoInitializer.FOTOS_EXEMPLO`.
  - Fotos do Unsplash (licença gratuita), referenciadas pelo endereço e padronizadas em 800×600; nenhum arquivo no repositório.
  - Escolhidas sem marcas registradas visíveis.
  - Os itens dos pedidos de exemplo herdam a foto, então carrinho e histórico também mostram.
- Validadas no navegador (todas carregam). Teste `FotosExemploTest` garante foto para todo produto criado pelo seed.
- A demo precisa de internet para exibir as fotos. Sem conexão, aparece a ilustração "Sem foto".
- Sugestão: o restaurante de exemplo "Burger King Dom" lembra uma marca registrada real. Vale renomear antes de publicar a demo.

## Ainda falta
- ~~Analytics com números que não fecham~~ — **corrigido em 01/12/2026.** Havia três definições diferentes:
  - o card contava só pedidos entregues/retirados;
  - o ticket médio dividia esse valor por todos os pedidos não cancelados;
  - gráfico e períodos somavam até pedidos não pagos;
  - e nenhuma delas descontava estornos.

  Agora tudo usa `AnalyticsService.pagamentoRecebido`: pagamento online aprovado, ou pagamento na entrega de pedido concluído, sem cancelados/estornos/reembolsos. "Mais vendidos" não conta pedidos cancelados. O "Total gasto" do perfil do cliente usa a mesma regra, e os textos de apoio dos cards explicam o critério. Teste: `AnalyticsTest`. Na demo, card, gráfico e período batem (R$ 1.920,12).
- ~~Checkout: campo "Número da mesa" no delivery~~ — corrigido no checkout sem login; campo e payload somente na retirada.
- Revisar acentuação no restante do sistema (fora da fidelidade, quase tudo que sobrou são nomes de campo no código, não texto).
- Decisões do usuário: o vermelho virou só cor de erro/perigo (proposta atual); o painel segue escuro com alternância claro/escuro existente.

## Referência levantada (`public_html/src/index.css` + build em `dist/`)
- **Stack igual à nossa:** React 18, Vite, Tailwind 3, framer-motion, lucide-react. O `tailwind.config.js` não tem tema próprio: os tokens estão no `index.css` (`@layer components`).
- **Fontes:** Inter (texto) e Manrope (títulos, nav e botões), via Google Fonts, pesos 400–700.
- **Cores:**
  - fundo escuro `#000` / `#050505`;
  - acento violeta `#7c5cff` (Tailwind `violet-600`/`violet-500`), foco `#9f8cff`;
  - tinta em seções claras `#17151d`; textos secundários `#4f4956`, `#726b77`, `#756f7b`;
  - destaque claro `#eee9ff` / `#f2eeff`;
  - select escuro `#0d0c11`; scrollbar `#2f2f36`.
- **Visual:**
  - topo escuro com gradiente violeta;
  - seções claras levemente lilás com cards brancos `rounded-3xl`;
  - cards escuros `#17151d` para contraste;
  - menu em pílula branca flutuante com CTA escuro `rounded-full`.
- **Componentes de referência** (`index.css`):
  - layout: `.page-shell` (largura máx. 1440), `.section-space`;
  - botões: `.button-primary` (violeta, reto), `.button-secondary`, `.home-button-dark` / `.home-button-light` (pílula);
  - formulários: `.field-input` (rounded-xl, foco violeta), `.choice-card`;
  - rótulos: `.home-eyebrow` (rótulo em caixa alta com tracking e linha antes).
- **Para ver:** `python -m http.server 4321 --bind 127.0.0.1` dentro de `public_html/dist` e abrir `http://localhost:4321/`. As subpáginas do build ficam em `dist/__pages/*.html`; `/sistema-gestao` dá 404 nesse servidor simples.

## Nosso frontend hoje
- Vermelho `#E5252A` / `#ff4b4f` com gradientes, fundo `#0D0D0D` no painel, tema claro/escuro manual (`navbar-theme-override`).
- Estilos espalhados em classes Tailwind por componente.
- Regra global `button:disabled { background:#272727 }` em `src/index.css`.

## Próximos passos sugeridos
1. Criar tokens (cores, fontes, raios, sombras) no `tailwind.config.js` e no `index.css`, com componentes base equivalentes aos da referência.
2. Trocar a identidade vermelha pela violeta: Home, cardápio público, checkout, painel e cozinha.
3. Revisar estados (carregando, vazio, erro), acessibilidade e larguras de 360 a 1366 px.
4. Conferir no navegador e rodar `npm test` / `npm run build`. Os testes de rotas e links protegem contra regressões.

Decisões a confirmar com o usuário:
- O vermelho sai totalmente ou fica como cor secundária?
- O painel do restaurante segue escuro, claro ou os dois temas?
