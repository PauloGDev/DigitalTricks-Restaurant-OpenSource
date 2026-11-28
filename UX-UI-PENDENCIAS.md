# Revisão de UX/UI — Geste

> Atualização de contexto em 27/11/2026: a gestão de pedidos e a cozinha receberam mudanças nas etapas 01/02; consulte [HANDOFF-PROJETO.md](HANDOFF-PROJETO.md). A proposta antiga de exibir total no card foi substituída pelos requisitos posteriores: cards operacionais e cozinha não exibem valores. As demais sugestões permanecem como backlog a conferir, não como entregas comprovadas.

Data: 15/11/2026. Base: painel observado em execução, código das rotas, cardápio, checkout, navegação e checklist funcional. Não substitui teste de usabilidade com usuários nem auditoria completa em celulares/leitores de tela. Este arquivo registra propostas, sem indicar que já foram implementadas.

## P0 — Corrigir caminhos interrompidos e confiança

- Home usa /cadastro, sem rota correspondente no App. Direcionar cadastro de restaurante para /dashboard/register.
- CTAs de painel na Home/Footer usam /login, que pertence ao cliente. Usar /dashboard/login.
- Sidebar possui fallback /produtos, sem rota. Resolver slug da empresa para abrir o cardápio correto.
- PedidosPage encaminha pagamento pendente para /checkout, sem rota. Criar retomada de pagamento do mesmo pedido, sem duplicá-lo.
- PrivacyNotice ainda cita Sublime Perfumes Fracionados/aromas. Corrigir identidade e explicar a escolha sem tratar simples navegação como concordância.
- Home ainda inclui boleto no plano Empresarial. Mostrar apenas meios implementados; separar funções disponíveis de futuras.
- Aceite: todos os CTAs chegam ao destino correto, nenhum fluxo principal termina em 404 e marcas/ofertas são consistentes.

## P1 — Checkout e cardápio

- Fluxo progressivo: itens > entrega/retirada > pagamento > revisão; preservar carrinho e escolhas ao autenticar ou voltar.
- Exibir preço total, frete, descontos e horário previsto antes de confirmar; revisar total se produto/endereço/opcional mudar.
- Mostrar somente pagamentos habilitados para o restaurante, com explicação quando indisponíveis.
- Agendamento com horários válidos do restaurante, limites e disponibilidade, em vez de apenas datetime-local livre.
- Loja fechada: informar próxima abertura e permitir agendar somente quando a operação suportar.
- Erro próximo do campo, foco no primeiro problema e instrução concreta. Não depender exclusivamente de toast nem exibir resposta técnica crua do servidor.
- Separar pedido criado de pagamento aprovado; oferecer retomada do mesmo pagamento após falha/recarregamento.
- Reforçar carrinho acessível no celular com quantidade/total, sem sobrepor menu inferior ou avisos.
- Aceite: completar pedido por retirada no celular, voltar/entrar sem perder itens e retomar pagamento sem duplicar pedido.

## P1 — Painel operacional

- Reduzir os cabeçalhos repetidos (Pedidos, Painel de gerenciamento, Painel de pedidos, Operação em tempo real). Priorizar a fila na primeira dobra.
- Cards compactos com número, tempo, cliente, modalidade, total e próxima ação. Abrir detalhes em painel lateral.
- Diferenciar status do pedido e do pagamento. Dar menos destaque às descrições auxiliares.
- Busca/filtros operacionais por pedido, cliente, modalidade e atraso, com contagens coerentes.
- Celular: lista por status com ações explícitas; manter Kanban para telas maiores. Não depender de arrastar.
- Ação rápida de pausar pedidos/ajustar prazo, com resultado visível no cardápio.
- Menus por papel de equipe e identificação explícita do restaurante ativo; trocar empresa apenas com vínculo autorizado.
- Aceite: localizar e avançar um pedido sem percorrer blocos introdutórios nem abrir informações irrelevantes.

## P1 — Estados, acessibilidade e desempenho

- Padronizar carregando, vazio, erro, sem permissão, offline e reconectando, sempre com próxima ação adequada.
- Remover atraso artificial de 1,2 segundo no App; usar carregamento ligado aos dados e dividir bundle por rota.
- Corrigir imagens ausentes e manter fallback/altura para evitar saltos de layout.
- Modais com foco inicial, contenção e retorno do foco; o seletor de pagamento tem Escape, mas falta a gestão completa do foco.
- Validar contraste, foco visível, labels, leitura de erros e áreas de toque. Botões fixos não devem esconder conteúdo/foco.
- Referência: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Aceite: testar teclado e larguras 360/390/768/1366 px; nenhuma ação principal escondida por navegação fixa.

## P2 — Funções com interface pendente

- Entregadores: cadastro, disponibilidade, atribuição e fila pessoal.
- Rastreamento: etapas e horário da última atualização; mapa apenas quando houver localização recente.
- Agendados: fila própria, horário prometido e indicação de quando preparar.
- Relatórios: período, filtros e exportação CSV/PDF nas telas existentes.
- Atendimento: inbox WhatsApp, responsável, não lidas e transferência bot/humano.
- Planos: plano atual, limites, cobrança, histórico e cancelamento, após a integração estar pronta.
- APIs já iniciadas não equivalem a uma experiência pronta para o usuário.

## P2 — Ativação e retorno

- Checklist inicial do restaurante: dados, horários, retirada/entrega, produtos, pagamento e publicação.
- Prévia do cardápio e link compartilhável, com teste antes da publicação.
- Cliente: detalhe de pedido único com etapas, previsão, pagamento e ajuda; recompra respeitando disponibilidade/preço atuais.
- Fidelidade: explicar pontos, regra de ganho, progresso e condições de resgate em linguagem simples.

## Ordem sugerida

1. Rotas e identidade.
2. Checkout e pagamentos retomáveis.
3. Painel compacto e operação móvel.
4. Estados/acessibilidade/desempenho, acompanhando os fluxos acima.
5. Telas de entregadores, agendados e relatórios.
6. Atendimento, planos e onboarding completo.

Medir antes/depois: conclusão e abandono do checkout por etapa, erros de pagamento, tempo para encontrar/aceitar pedido e sucesso do primeiro cadastro de restaurante. Estas são métricas propostas; não há resultado de pesquisa com usuários nesta revisão.
