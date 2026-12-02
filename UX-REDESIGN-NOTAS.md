# Redesenho de UX/UI — notas para retomar (01/12/2026)

Pedido do usuário: retrabalhar o UX/UI do projeto **antes** de resolver as demais pendências, com estilo e cores baseados em `H:\Arquivos_Tricks\Servicos\Digital Tricks\public_html` (site da Digital Tricks).

## Verificação atual — 02/12/2026

- Identidade visual e simplificação do painel já estão nos commits `e0a8de4` e `557a605`. A integração do pedido sem login está na árvore de trabalho, sem commit.
- Checkout ativo: `CarrinhoPage` usa `CheckoutSemLogin`, com nome/telefone, agenda local, revisão de preços/cupom/frete no servidor, confirmação e acompanhamento por código. Mesa aparece somente na retirada.
- Verificado no navegador na implementação anterior: retirada sem login, alteração de quantidade, revisão, confirmação do pedido fictício #41 por R$ 39,80 e acompanhamento após recarregar; correção da largura do checkout a 360 px.
- Evidências: suíte completa do backend com 89 testes aprovados; frontend reexecutado nesta revisão com 20 testes aprovados e build aprovado. Bundle principal atual: cerca de 922 kB, ainda com aviso de tamanho.

### Pendências confirmadas no código

1. **Agenda antiga no perfil e cardápio:** `Perfil.jsx` ainda lista/salva/exclui por `/enderecos`; `Cardapio.jsx` consulta `/enderecos/me/padrao`. O controller dessas rotas foi removido. Integrar a agenda local e refletir o endereço salvo no cardápio.
2. **Variação confundida com falta de estoque:** `ProdutoModal.jsx` assume estoque zero sem seleção e mostra “Esgotado” antes de “Selecione uma opção”.
3. **Continuidade após login/cadastro:** a vinculação já existe por botão em “Pedidos deste aparelho”; falta retornar automaticamente para essa tela ou concluir a vinculação ao autenticar. O cadastro volta para a Home.
4. **Agendamento:** valida antecedência de 30 minutos a 7 dias, mas não restringe a seleção aos horários de funcionamento da loja.
5. **Validação restante:** delivery com geocodificação real, PIX/cartão com credenciais de teste, troca de restaurante/múltiplas abas e retorno após falha de rede. Os testes locais usam substitutos de Mercado Pago e geocodificação.
6. **Acabamento e manutenção:** remover componentes antigos sem uso (`FinalizarCompra`, seletores de endereço antigos), completar revisão de teclado/foco/erros e reduzir o bundle inicial.
7. **Banco persistente:** migração do pedido sem login ainda precisa de homologação em PostgreSQL e execução controlada; não foi aplicada nesta revisão.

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
