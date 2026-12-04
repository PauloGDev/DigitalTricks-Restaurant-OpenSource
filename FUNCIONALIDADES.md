# Funcionalidades da Geste — inventário em 04/12/2026

Este inventário separa o que existe no código do que ainda depende de implementação ou homologação externa. Estado da publicação e evidências: `DEPLOY-VPS.md` e início de `PENDENCIAS.md`. As observações antigas desses arquivos são histórico.

## Cardápio e experiência do cliente

- Página pública de cada restaurante, endereço, horários, categorias, busca, produtos, variações, seleções, adicionais, remoções e observações.
- Ofertas, promoções e cupons; imagens de produtos e logotipo.
- Aparência: cor de destaque, temas claro/escuro/acolhedor, layouts grade/lista/compacto e prévia de celular/desktop antes de publicar. Disponível a partir do Gestão; ao perder o recurso, o público volta ao padrão sem apagar a configuração.
- Carrinho persistente, lateral com abertura sob demanda, acessibilidade por teclado e edição de quantidades/itens.
- Pedido sem conta ou autenticado; criação de conta e vínculo automático dos pedidos elegíveis, sem presumir identidade apenas pelo telefone.
- Delivery, retirada, balcão/presencial, mesa e agendamento conforme modalidade e configuração.
- PIX, cartão online e pagamento na entrega/retirada/estabelecimento; manutenção do mesmo pedido para tentar pagamento novamente.
- Acompanhamento com etapas animadas de aceite, preparo, saída/finalização, incluindo estados de retirada, mesa, pagamento e cancelamento; respeito a movimento reduzido.
- Itens, observações, adicionais, totais, situação do pagamento e retorno ao cardápio da loja correta. Links antigos e histórico direcionam à mesma experiência.
- Histórico de pedidos e conta do cliente com perfil e endereços.

## Operação do restaurante

- Dashboard de pedidos, histórico filtrável, atualização em tempo real e painel de cozinha/TV.
- Transições de estado validadas no servidor, registros de etapas e cancelamento com motivo.
- Aceite e preparo priorizam produtos/observações; etapas de entrega mostram os dados necessários.
- Cadastro/atribuição de entregador e seleção antes da saída, contato com o cliente sobre o pedido e registro de recebimento manual.
- Avisos no painel, histórico de notificações, alertas de demora e preferências; acima de dois pedidos na mesma situação, um aviso resumido por grupo.
- Mesas, comandas, pedidos de conta, transferência e divisão de conta.
- QR Code geral e por mesa, download da imagem e folha de impressão.
- Equipe com papéis e vínculos por restaurante; clientes vinculados à unidade.

## Catálogo, fidelidade e atendimento

- Gestão de produtos, categorias, variações, grupos de opcionais, disponibilidade, necessidade de preparo, imagens e promoções.
- Cupons com regras e vigência; fidelidade com configuração, níveis, pontos e recompensas.
- WhatsApp: conexão, atendimento, mensagens/mídia, fluxo do bot e avisos de pedido, sujeitos à configuração e ao plano.
- Configurações de restaurante, endereço, horários, formas de atendimento, pagamento e conexão Mercado Pago.

## Frete

- Distância calculada no servidor entre coordenadas da loja e do destino por Haversine, em linha reta. **Não é distância de rota viária.**
- Raio máximo, pedido mínimo, taxa fixa, valor por km, taxa mínima e gratuidade por valor de compra ou até determinada distância.
- Taxa mínima é piso: `máximo(taxa mínima, taxa fixa + km × valor por km)`.
- Frete grátis respeita raio máximo e pedido mínimo; coordenadas são atualizadas ao mudar o endereço e podem ser corrigidas pelo dono.

## Estoque

- Básico: unidades de produto/variação, saldo mínimo, baixa atômica e devolução no cancelamento.
- Avançado: ingredientes por unidade, grama ou mililitro, com compras também em kg/litro; recusa conversão entre peso, volume e unidades.
- Compras, perdas e ajustes com motivo, responsável, quantidade, saldo resultante e custo. Custo médio ponderado nas entradas; repetição do mesmo lançamento não duplica saldo.
- Ficha técnica base, rendimento por porção e fichas específicas por variação; novas vendas usam a composição vigente.
- Baixa de todos os ingredientes na confirmação do pedido, com bloqueios transacionais para impedir venda concorrente da última porção.
- Consumo e custo registrados no item do pedido; novas compras ou mudanças na ficha não reescrevem custos antigos.
- Cancelamento antes do preparo devolve os ingredientes ao custo original; depois do preparo preserva o consumo.
- Ativar ingredientes desliga o controle por unidades prontas. Configurações já ativadas continuam baixando ingredientes após downgrade para preservar a integridade do estoque.
- **Limites atuais:** adicionais/remoções não têm ficha própria; seus pedidos ficam fora da cobertura de custo completo. Não há lotes, validade, fornecedores, notas fiscais ou composição histórica de combos. A disponibilidade por ingredientes é validada na confirmação; o catálogo ainda não antecipa o saldo calculado da receita.

## Analytics

- Vendas, pedidos, ticket, descontos, estornos integrais, modalidades, formas de pagamento, status, regiões, dias/horas, produtos, curva ABC e combinações.
- Clientes identificados: novos/recorrentes, recência, frequência e valor, com cobertura de identidade.
- Cozinha, tempo de preparo, entrega, filas, comandas, estoque básico e consolidação das unidades autorizadas.
- Custos históricos de ingredientes, cobertura de custos, CMV e resultado/margem após ingredientes por produto; descontos rateados como no restante do painel.
- **Resultado após ingredientes não é lucro líquido.** Taxas, tributos, embalagens, despesas e repasses ainda não têm razão financeira completa. Custos ausentes não são tratados como zero.
- Períodos, comparação equivalente, filtros, fuso, virada operacional, tabelas acessíveis, seleção de colunas, busca, ordenação e detalhamento.
- Previsão de sete dias com faixa e base mínima, anomalias, sugestões de produção/reposição, metas e alertas gerenciais configuráveis.
- Consulta guiada em linguagem natural com fontes no próprio painel; não inventa indicadores sem dados.
- CSV, Excel e PDF; fila de relatórios, histórico e agendas diária/semanal/mensal. Download revalida permissões; arquivos expiram após sete dias.
- Visões salvas e corte de recursos por plano no servidor.
- **Limites atuais:** até 25 mil pedidos por consulta, incluindo a base histórica; aquisição/funil/CAC/ROAS, estornos parciais, caixa por liquidação, escalas/equipe e envio externo de relatórios dependem de fontes/implementações adicionais. O PDF atual é textual, sem gráficos.

## Planos, segurança e infraestrutura

- Essencial, Gestão e Crescimento por unidade, com teste de 14 dias e bloqueios de recursos no frontend e servidor. Matriz e preços em `PLANOS.md`.
- Mudança de plano em produção registra solicitação; a demo permite aplicação imediata.
- Sessões, renovação/rotação, logout, recuperação de acesso, controle de papéis/vínculos e isolamento entre restaurantes.
- Acompanhamento sem login protegido por código de acesso; custos de ingredientes não são expostos na resposta pública do pedido.
- Canal de privacidade publicado: `contato@digitaltricks.com.br`.
- Frontend/API na VPS, HTTPS, serviço systemd, Nginx, backup diário local e publicação com hashes, backup prévio, migrações transacionais e reversão de artefatos.

## Pendências preservadas

1. Cobrança real das assinaturas Mercado Pago: anual/proporcional, renovação, carência, suspensão, cancelamento e adicionais; franquias de armazenamento e limite contratado do WhatsApp.
2. Rastreio geográfico do entregador em tempo real e fontes avançadas de Analytics listadas acima.
3. Complementos de estoque listados acima e integração de custos dos adicionais/remoções.
4. Homologação com restaurante e contas reais: pagamentos, WhatsApp/Meta, SMTP, Cloudinary/logotipo, geocodificação e push em aparelhos reais. O usuário pediu testes locais enquanto essas contas não existem.
5. Processo operacional de acesso/exclusão de dados e teste da caixa de privacidade; apenas publicar o contato não conclui o processo.
6. Backup complementar e monitoramento reservados pelo usuário para a etapa final. Uma cópia na mesma VPS não protege contra perda da VPS.
7. Dívida preexistente de lint global, desempenho em volumes maiores e acabamento gráfico dos relatórios.
