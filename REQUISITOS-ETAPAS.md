# Alterações e novas funcionalidades do sistema

Precisamos realizar uma série de alterações e implementar novas funcionalidades no sistema atual.

Utilize o contexto que você já possui do projeto, respeitando a arquitetura, as tecnologias, os componentes e a identidade visual existentes.

## Instruções de execução

- Não implemente todas as funcionalidades de uma vez.
- Divida o desenvolvimento nas etapas descritas abaixo.
- Antes de iniciar uma etapa, analise o que já existe e identifique o que precisa ser alterado, reaproveitado ou desenvolvido.
- Implemente apenas a etapa autorizada.
- Evite alterações desnecessárias em outros módulos.
- Preserve as funcionalidades e os dados existentes.
- Não utilize dados fictícios como solução definitiva.
- Garanta que todas as funcionalidades estejam integradas ao frontend, backend e banco de dados, quando necessário.
- Execute os testes, verifique possíveis regressões e corrija os problemas encontrados.
- Mantenha um arquivo `ROADMAP.md` atualizado com as etapas, tarefas e respectivos status.

**Obrigatório: ao concluir uma etapa, interrompa a implementação, apresente um resumo das alterações realizadas, informe possíveis pendências e pergunte qual etapa deve ser implementada a seguir. Aguarde minha autorização antes de prosseguir.**

---

# ETAPA 01 — Gestão de pedidos

**Prioridade: Crítica**

Reorganizar a interface e o fluxo de gerenciamento de pedidos.

## Organização dos pedidos

Separar os pedidos em quatro etapas:

- Em aceite.
- Em preparo.
- Prontos.
- Em rota de entrega.

Pedidos finalizados e cancelados devem ficar disponíveis no histórico.

## Fluxo de pedidos delivery

Em aceite → Em preparo → Prontos → Em rota de entrega → Entregue.

- Novos pedidos externos devem entrar em "Em aceite".
- Ao aceitar um pedido, encaminhá-lo para "Em preparo".
- Quando a cozinha finalizar o pedido, movê-lo para "Prontos".
- Permitir atribuir um entregador ao pedido.
- Quando o pedido sair para entrega, movê-lo para "Em rota de entrega".
- Ao confirmar a entrega, finalizar o pedido.

## Fluxo de pedidos para retirada

Em aceite → Em preparo → Prontos → Retirado.

- Pedidos para retirada não devem passar pela etapa "Em rota de entrega".
- Ao entregar o pedido ao cliente, finalizar como retirado.

## Fluxo de pedidos presenciais

- Pedidos realizados presencialmente que necessitam de preparo podem ser encaminhados diretamente para "Em preparo".
- Produtos que já estão prontos para consumo podem ser vendidos diretamente pelo caixa, sem passar pela cozinha.

## Visualização dos cards

Nas etapas "Em aceite" e "Em preparo", mostrar apenas:

- Número do pedido.
- Produtos.
- Quantidades.
- Nome do cliente, quando disponível.
- Telefone do cliente, quando disponível.
- Modalidade do pedido: delivery, retirada ou presencial.
- Ações necessárias para avançar ou cancelar o pedido.

Não exibir preços ou informações financeiras desnecessárias nos cards. Essas informações devem continuar disponíveis nos detalhes do pedido, conforme as permissões do usuário.

## Regras adicionais

- Impedir transições inválidas entre status.
- Registrar data, horário e responsável pelas mudanças de status.
- Permitir cancelamento com registro do motivo.
- Manter o status de pagamento independente do status operacional do pedido.
- Atualizar os pedidos em tempo real.
- Exibir a quantidade de pedidos em cada etapa.
- Garantir sincronização entre gestão de pedidos, cozinha, caixa e entregas.

---

# ETAPA 02 — Painel da cozinha

**Prioridade: Crítica**

Simplificar e otimizar a interface utilizada pelos funcionários da cozinha.

## Informações exibidas

- Número do pedido.
- Produtos.
- Quantidades.
- Adicionais.
- Ingredientes removidos.
- Observações dos itens.
- Observações gerais do pedido.

## Informações que não devem ser exibidas

- Preços.
- Valor total.
- Forma de pagamento.
- Telefone do cliente.
- Endereço do cliente.
- Informações financeiras.

## Funcionalidades

- Receber automaticamente pedidos aceitos que necessitam de preparo.
- Organizar os pedidos por ordem de recebimento.
- Exibir o tempo de espera.
- Destacar pedidos atrasados.
- Permitir marcar pedidos como prontos.
- Atualizar automaticamente a gestão principal de pedidos.
- Adicionar alerta sonoro para novos pedidos, com opção de desativar.
- Permitir utilização em tela cheia.
- Otimizar a interface para tablets e monitores de cozinha.

Produtos que não necessitam de preparo não devem aparecer no painel da cozinha.

---

# ETAPA 03 — Sistema de balança e vendas por peso

**Prioridade: Alta**

Implementar suporte a restaurantes self-service e estabelecimentos que comercializam produtos por peso, como sorveterias, açaíterias e restaurantes de comida a quilo.

## Cadastro de produtos

Permitir selecionar o tipo de comercialização:

- Por unidade.
- Por peso.

Ao selecionar venda por peso, permitir configurar:

- Preço por quilograma.
- Unidade de medida.
- Controle de estoque.
- Necessidade de preparo na cozinha.

## Lançamento do pedido

Ao adicionar um produto vendido por peso, permitir informar:

- Peso em gramas ou quilogramas.
- Peso bruto.
- Tara do recipiente, quando necessário.
- Peso líquido.

Também deve ser possível informar diretamente o peso líquido caso a balança já esteja tarada.

O sistema deve calcular automaticamente o valor proporcional ao peso.

## Exemplo

Produto: Self-service.

Preço por kg: R$ 79,90.

Peso bruto: 500g.

Tara do prato: 50g.

Peso líquido: 450g.

Valor final: R$ 35,96.

## Regras de negócio

- Calcular automaticamente o preço conforme o peso.
- Atualizar o valor em tempo real durante o lançamento.
- Não permitir peso igual a zero ou negativo.
- Não permitir tara superior ou igual ao peso bruto.
- Não descontar a tara duas vezes.
- Permitir combinar produtos por peso e por unidade no mesmo pedido.
- Registrar o peso e o preço por kg aplicado no momento da venda.
- Exibir essas informações nos detalhes do pedido e comprovantes.
- Integrar corretamente com o caixa, estoque e relatórios financeiros.
- Utilizar precisão adequada para cálculos monetários.
- Validar os cálculos também no backend.
- Permitir finalizar vendas de self-service diretamente no caixa.

## Integração com balanças físicas

Inicialmente, implementar o lançamento manual do peso informado pelo funcionário.

Preparar a arquitetura para uma futura integração automatizada com balanças comerciais via USB, porta serial ou rede local, conforme os protocolos suportados.

A integração física deverá ser implementada posteriormente, em uma etapa separada, após a definição dos modelos de balança compatíveis.

Não simular uma integração funcional com equipamentos que não foram efetivamente testados.

---

# ETAPA 04 — Estoque simples e unidades de medida

**Prioridade: Alta**

Reorganizar o módulo de estoque para suportar diferentes tipos de produtos e unidades de medida.

O sistema deverá possuir três opções de controle por produto:

- Sem controle de estoque.
- Estoque simples.
- Estoque avançado por ingredientes.

Nesta etapa, implementar o estoque simples e a estrutura de unidades de medida.

## Estoque simples

Controle diretamente pela quantidade disponível do produto final.

Exemplo:

- Produto: Pizza de calabresa.
- Estoque inicial: 15 unidades.
- Venda: 2 unidades.
- Estoque restante: 13 unidades.

Também deve funcionar para produtos vendidos por peso ou volume.

## Unidades de medida

Organizar as unidades por categoria.

**Peso:**

- Miligramas (mg).
- Gramas (g).
- Quilogramas (kg).

**Volume:**

- Mililitros (ml).
- Litros (L).

**Quantidade e porcionamento:**

- Unidades.
- Fatias.
- Porções.
- Dúzias.
- Pacotes.
- Caixas.
- Garrafas.
- Latas.

Permitir cadastrar fatores de conversão personalizados.

Exemplos:

- 1kg = 1000g.
- 1L = 1000ml.
- 1 dúzia = 12 unidades.
- 1 caixa de refrigerantes = 12 unidades.
- 1 pacote de pão = 10 fatias.

Utilizar unidades-base internamente para organizar as quantidades e evitar inconsistências.

Não permitir conversões entre unidades incompatíveis sem um fator de conversão específico e válido.

## Funcionalidades

- Cadastro de estoque inicial.
- Entrada e reposição.
- Baixa automática por venda.
- Ajuste manual.
- Registro de perdas e descartes.
- Histórico de movimentações.
- Estoque mínimo.
- Alertas de estoque baixo.
- Configuração para permitir ou impedir vendas sem estoque.

## Regras de negócio

- Realizar a baixa de estoque na confirmação do pedido.
- Não realizar baixas duplicadas durante mudanças de status.
- Tratar corretamente pedidos cancelados.
- Restaurar estoque quando o produto puder ser reaproveitado.
- Registrar perdas quando o produto já tiver sido consumido ou preparado e não puder retornar ao estoque.
- Garantir consistência em vendas simultâneas.
- Registrar o responsável por cada movimentação.

---

# ETAPA 05 — Estoque avançado e fichas técnicas

**Prioridade: Alta**

Implementar o controle de estoque por ingredientes.

## Cadastro de ingredientes

Permitir cadastrar:

- Nome.
- Categoria.
- Unidade de medida.
- Unidade de compra.
- Fator de conversão.
- Quantidade disponível.
- Estoque mínimo.
- Custo de aquisição.
- Fornecedor, quando aplicável.

## Fichas técnicas

Permitir associar ingredientes e respectivas quantidades a cada produto.

Exemplo de ficha técnica de uma pizza de calabresa:

- 200g de queijo.
- 100g de calabresa.
- 120g de massa.
- 80g de molho de tomate.
- 2g de orégano.
- 1 unidade de embalagem.

Ao confirmar a venda de duas pizzas, descontar automaticamente o dobro das quantidades cadastradas.

## Funcionalidades

- Cadastro de ingredientes.
- Cadastro de fichas técnicas.
- Conversão automática de unidades compatíveis.
- Controle de ingredientes por variação de produto.
- Controle de ingredientes adicionais.
- Controle de ingredientes removidos.
- Registro de embalagens utilizadas.
- Cálculo do custo de produção.
- Cálculo da quantidade estimada de produtos que podem ser produzidos com o estoque disponível.
- Histórico de consumo.
- Alertas de ingredientes com estoque baixo.
- Registro de perdas.
- Controle de rendimento de produção, quando aplicável.

## Regras de negócio

- Considerar corretamente tamanhos, variações e adicionais.
- Não descontar simultaneamente ingredientes e produto final, salvo em um fluxo de produção devidamente configurado.
- Preservar o histórico de consumo dos pedidos anteriores.
- Impedir movimentações duplicadas.
- Utilizar a estrutura de unidades de medida implementada na etapa anterior.

Para restaurantes self-service, permitir controlar o estoque de alimentos preparados por peso, incluindo reposições e perdas.

Quando houver controle por ingredientes crus, considerar o rendimento das receitas e dos lotes de produção.

## Organização da aba de estoque

Organizar a interface nas seguintes seções:

- Visão geral.
- Produtos.
- Ingredientes.
- Fichas técnicas.
- Movimentações.
- Reposições.
- Alertas.

A interface deve ser simples para restaurantes que utilizam apenas o estoque básico e completa para aqueles que utilizam o estoque avançado.

---

# ETAPA 06 — Gerenciamento de equipe e entregadores

**Prioridade: Alta**

Expandir o módulo de gerenciamento de equipe para incluir o cadastro e controle financeiro dos entregadores.

## Cadastro de entregadores

- Nome.
- Telefone.
- Tipo de veículo.
- Placa, quando aplicável.
- Valor padrão por entrega.
- Status: ativo ou inativo.
- Observações.

## Gerenciamento de entregas

Permitir:

- Atribuir entregadores aos pedidos.
- Consultar entregas em andamento.
- Consultar entregas concluídas.
- Consultar entregas canceladas.
- Visualizar a quantidade de entregas realizadas.
- Filtrar entregas por período.
- Consultar o histórico individual de cada entregador.

## Remuneração

Permitir configurar:

- Valor fixo por entrega.
- Valor variável por entrega.
- Valor por região.
- Valor informado manualmente.
- Diária fixa.
- Diária mais comissão por entrega.

A remuneração do entregador deve ser independente da taxa de entrega cobrada do cliente.

Preservar o valor acordado no momento da atribuição de cada entrega.

## Controle de pagamentos

Exibir:

- Quantidade de entregas concluídas.
- Valor total devido.
- Valor já pago.
- Saldo pendente.
- Histórico de pagamentos.

Permitir registrar pagamentos integrais e parciais, selecionar períodos de fechamento e identificar entregas já pagas.

Impedir pagamentos duplicados.

---

# ETAPA 07 — Preços, planos e assinaturas

**Prioridade: Alta**

Estruturar os planos comerciais do SaaS, considerando mensalidades entre R$ 89,90 e R$ 397,90.

## Funcionalidades

- Criar e gerenciar planos.
- Definir nome, descrição e preço de cada plano.
- Definir funcionalidades disponíveis.
- Configurar limites de utilização.
- Controlar assinaturas.
- Permitir upgrade e downgrade.
- Gerenciar períodos de teste.
- Controlar assinaturas ativas, vencidas e canceladas.
- Preservar os dados do restaurante quando houver downgrade.

## Recursos configuráveis por plano

- Gestão de pedidos.
- Cardápio digital.
- Caixa.
- Painel da cozinha.
- Estoque simples.
- Estoque avançado.
- Fichas técnicas.
- Vendas por peso.
- Integração com balanças.
- Gerenciamento de equipe.
- Gerenciamento de entregadores.
- Relatórios.
- Central de atendimento.
- Chatbot para WhatsApp.
- Quantidade de funcionários.
- Quantidade de estabelecimentos.
- Demais funcionalidades existentes.

Não vincular a liberação de recursos diretamente ao nome do plano no código.

Utilizar uma estrutura dinâmica, permitindo alterar as funcionalidades e limites de cada assinatura sem modificar o código da aplicação.

Validar as permissões comerciais no backend, não apenas no frontend.

A definição dos preços intermediários e da distribuição final das funcionalidades será realizada posteriormente.

---

# ETAPA 08 — Central de atendimento para WhatsApp

**Prioridade: Média**

Desenvolver um sistema próprio de chat e atendimento integrado ao WhatsApp, permitindo que os restaurantes atendam seus clientes diretamente pelo SaaS.

## Estrutura da interface

- Coluna esquerda: lista de conversas e contatos.
- Área central: histórico de mensagens e atendimento.
- Coluna direita: informações do cliente, pedidos e dados relacionados.

## Funcionalidades

- Enviar e receber mensagens.
- Receber notificações em tempo real.
- Consultar histórico de conversas.
- Buscar contatos.
- Gerenciar atendimentos.
- Atribuir conversas aos funcionários.
- Transferir atendimentos.
- Criar etiquetas.
- Adicionar observações internas.
- Configurar respostas rápidas.
- Encerrar e reabrir atendimentos.
- Consultar histórico de pedidos do cliente.
- Criar pedidos diretamente pelo atendimento.
- Enviar o link do cardápio digital.

## Status de atendimento

- Novo atendimento.
- Aguardando atendimento.
- Em atendimento.
- Atendimento automatizado.
- Aguardando cliente.
- Finalizado.

## Integração

Utilizar a plataforma oficial do WhatsApp Business.

Implementar:

- Configuração individual por restaurante.
- Webhooks.
- Validação de autenticidade dos eventos.
- Processamento idempotente.
- Status das mensagens.
- Tratamento de falhas.
- Armazenamento seguro das credenciais.
- Suporte a modelos de mensagens.
- Respeito às regras e limites da plataforma.

Caso a integração dependa de credenciais ou configurações externas ainda indisponíveis, documentar as pendências.

---

# ETAPA 09 — Chatbot para WhatsApp

**Prioridade: Média**

Após a conclusão da central de atendimento, desenvolver um chatbot configurável individualmente por restaurante.

## Funcionalidades

- Mensagem de boas-vindas.
- Atendimento automático.
- Consulta ao cardápio.
- Consulta de produtos e categorias.
- Consulta de preços.
- Consulta de disponibilidade.
- Montagem de pedidos.
- Seleção de adicionais.
- Identificação de delivery ou retirada.
- Solicitação de endereço.
- Consulta da taxa de entrega.
- Confirmação do pedido.
- Registro automático de pedidos.
- Consulta do status do pedido.
- Consulta de horários de funcionamento.
- Respostas para perguntas frequentes.
- Transferência para atendimento humano.

## Configurações por restaurante

- Ativação e desativação do chatbot.
- Mensagens personalizadas.
- Horários de atendimento.
- Mensagens fora do horário de funcionamento.
- Fluxos de atendimento.
- Perguntas frequentes.
- Regras de transferência para funcionários.

## Regras de negócio

- Utilizar preços, produtos e informações reais do sistema.
- Não registrar pedidos sem confirmação do cliente.
- Validar disponibilidade antes de confirmar a venda.
- Impedir duplicação de pedidos.
- Respeitar os horários de funcionamento.
- Pausar o chatbot durante atendimento humano.
- Preservar o histórico das conversas.
- Integrar os pedidos gerados ao fluxo principal de gerenciamento.

Inicialmente, desenvolver um chatbot baseado em fluxos e regras configuráveis, preparando a arquitetura para futuras implementações com inteligência artificial.

---

# ETAPA 10 — Integração automatizada com balanças físicas

**Prioridade: Média**

Expandir o sistema de vendas por peso implementado na Etapa 03.

## Funcionalidades

- Configurar balanças compatíveis.
- Testar conexão.
- Receber automaticamente o peso.
- Identificar peso estável, quando suportado pelo equipamento.
- Aplicar corretamente a tara.
- Exibir status da conexão.
- Calcular automaticamente o valor do produto.
- Permitir lançamento manual em caso de desconexão.

Analisar as possibilidades de integração considerando:

- USB.
- Porta serial.
- Rede local.
- Web Serial API.
- Aplicativo ou serviço local de comunicação.

A implementação dependerá dos modelos de equipamentos e protocolos disponíveis.

Documentar os modelos efetivamente suportados e testados.

---

# Requisitos gerais para todas as etapas

Independentemente da etapa implementada, garantir:

- Isolamento completo dos dados entre restaurantes.
- Validação de permissões no frontend e backend.
- Segurança das informações.
- Consistência dos dados.
- Responsividade.
- Reaproveitamento de componentes existentes.
- Padronização visual.
- Compatibilidade com funcionalidades existentes.
- Tratamento de erros.
- Estados de carregamento.
- Estados vazios.
- Confirmação de ações críticas.
- Registro das operações relevantes.
- Migrations seguras, quando necessárias.
- Testes dos fluxos implementados.
- Ausência de regressões nas funcionalidades existentes.

Não realizar alterações destrutivas no banco de dados, resetar dados ou realizar deploy em produção sem autorização.

---

# Roadmap de implementação

| Etapa | Funcionalidade | Prioridade | Status inicial |
|---|---|---|---|
| 01 | Gestão de pedidos | Crítica | Pendente |
| 02 | Painel da cozinha | Crítica | Pendente |
| 03 | Vendas por peso | Alta | Pendente |
| 04 | Estoque simples e unidades de medida | Alta | Pendente |
| 05 | Estoque avançado e fichas técnicas | Alta | Pendente |
| 06 | Gerenciamento de equipe e entregadores | Alta | Pendente |
| 07 | Preços, planos e assinaturas | Alta | Pendente |
| 08 | Central de atendimento WhatsApp | Média | Pendente |
| 09 | Chatbot para WhatsApp | Média | Pendente |
| 10 | Integração com balanças físicas | Média | Pendente |

A ordem apresentada é uma recomendação. A próxima etapa deverá ser escolhida por mim, respeitando as dependências técnicas entre os módulos.

---

# Protocolo obrigatório de execução

## Antes de iniciar uma etapa

1. Analisar as funcionalidades existentes relacionadas à etapa.
2. Identificar o que precisa ser alterado ou implementado.
3. Identificar dependências técnicas.
4. Definir um plano de implementação específico.
5. Atualizar o roadmap.

## Durante a implementação

1. Trabalhar exclusivamente na etapa autorizada.
2. Reaproveitar a estrutura existente.
3. Implementar as regras de negócio.
4. Integrar frontend, backend e banco de dados.
5. Executar testes.
6. Corrigir erros e regressões encontrados.

Alterações compartilhadas entre módulos somente devem ser realizadas quando forem necessárias para concluir a etapa atual, sem antecipar funcionalidades de outras etapas.

## Após concluir uma etapa

Apresente um relatório contendo:

- Etapa implementada.
- Funcionalidades adicionadas.
- Funcionalidades alteradas.
- Arquivos criados e modificados.
- Alterações no banco de dados.
- Migrations necessárias.
- Testes executados e seus resultados.
- Problemas encontrados.
- Pendências e bloqueios.
- Status atualizado do roadmap.
- Sugestão da próxima etapa.

Não marque como concluídas tarefas que não foram efetivamente implementadas e validadas.

**Após apresentar o relatório, encerre sua execução e pergunte:**

"Etapa finalizada. Qual etapa você deseja que eu implemente agora?"

Não avance automaticamente, mesmo que a próxima etapa esteja definida no roadmap.

# Instrução inicial

Crie ou atualize o arquivo `ROADMAP.md` com todas as etapas descritas neste documento.

Comece exclusivamente pela **Etapa 01 — Gestão de pedidos**.

Ao concluir a Etapa 01, apresente o relatório de implementação e aguarde minha autorização para continuar.

Não implemente nenhuma outra etapa até receber uma nova instrução.