# Teste local do Geste

## Checkout sem login — verificação de 02/12/2026

1. Inicie a demo conforme os comandos abaixo, usando H2 descartável.
2. Sem login, abra `/restaurante/sabor-da-praca`, escolha produto/variação/opcionais e abra o carrinho.
3. Informe nome e telefone; escolha retirada e pagamento ao receber.
4. Revise os valores calculados pelo servidor e confirme. Recarregue a página do pedido e confira o acesso em `/pedidos-local`.
5. Para delivery, informe o CEP e o número no checkout. "Salvar endereço neste navegador" usa armazenamento local; o perfil (aba Endereços) mostra a mesma agenda. Na demo, os restaurantes têm coordenadas fixas, então o frete é calculado.
6. Primeiro acesso: em `/register`, use o mesmo telefone do pedido. A conta é assumida e os pedidos do aparelho aparecem em "Meu Perfil → Pedidos".
7. PIX/cartão reais exigem credenciais de teste do Mercado Pago; a demo não as contém.

Suítes verificadas em 02/12/2026: 93 testes backend e 23 frontend, todos aprovados; build frontend aprovado. As portas, pedidos e servidores descritos em registros históricos abaixo não indicam que essas sessões continuam abertas.

## Demonstração mantida aberta em 27/11/2026

- Cozinha: http://localhost:5174/dashboard/tv
- Gestão: http://localhost:5174/dashboard
- Login: http://localhost:5174/dashboard/login
- API: http://localhost:8081/api
- Conta de demonstração: `admin.sabor.da.praca`, senha `123456`.
- O frontend atualiza com as edições. O backend exige reinício para mudanças Java; o banco H2 em memória perde os testes e recria a carga de demonstração nesse reinício.
- Pedido de demonstração **#42** deixado em preparo com adicional, remoção e observações. O ID só vale para a execução atual. O pedido **#41** foi concluído na cozinha e apareceu em Prontos na gestão.
- As instruções originais abaixo usam 5173/8080; não são as portas da sessão atual. Comandos para reproduzir 5174/8081 e estado dos testes estão no [HANDOFF-PROJETO.md](HANDOFF-PROJETO.md).

## Abrir

- Site: http://localhost:5173
- Painel: http://localhost:5173/dashboard/login
- Cardapio: http://localhost:5173/restaurante/sabor-da-praca
- Segundo restaurante: http://localhost:5173/restaurante/burger-king-dom

Contas ficticias ja criadas pela demonstracao:

| Acesso | Usuario/telefone | Senha |
| --- | --- | --- |
| Administrador Sabor da Praca | admin.sabor.da.praca | 123456 |
| Administrador Burger King Dom | admin.burger.king.dom | 123456 |
| Cliente | 85999991001 | 123456 |

## Roteiro

1. Entre no painel como administrador. Explore Pedidos, Produtos, Cupons, Clientes, Analytics e Fidelidade. Os pedidos iniciais sao ficticios, inclusive os marcados como pagos.
2. Confira os horarios em Perfil do restaurante: a carga inicial fecha aos domingos e abre a partir das 18h nos demais dias. Ajuste os horarios para o momento do teste se a loja aparecer fechada.
3. Abra uma janela anonima do navegador para o cliente. Use uma sessao separada: duas abas normais compartilham o login.
4. Abra o cardapio Sabor da Praca, selecione um produto e seus opcionais obrigatorios e adicione ao carrinho.
5. Entre com o telefone do cliente acima. Para o primeiro pedido, escolha retirada e pagamento na entrega/dinheiro. Isso evita depender de geolocalizacao ou pagamento online.
6. Confira o total e finalize. No painel administrativo, acompanhe a chegada do pedido e as mudancas de status.
7. Confira o historico do cliente e teste configuracoes de fidelidade. As funcionalidades ainda em consolidacao estao detalhadas em PENDENCIAS.md.

## Iniciar novamente no Windows

Abra PowerShell na raiz do projeto e execute:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\iniciar-demo.ps1
```

O script inicia backend e frontend em segundo plano, acessiveis apenas nesta maquina. Logs ficam em `.local-run/backend.log`, `.local-run/backend.err.log`, `.local-run/frontend.log` e `.local-run/frontend.err.log`. Se uma porta estiver ocupada, o script informa e nao inicia outro servidor nessa porta. Aguarde o carregamento dos dados antes de entrar.

Para rodar em dois terminais visiveis e encerrar com Ctrl+C, quando as portas estiverem livres:

```powershell
# Terminal 1, na raiz do projeto
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo-backend.ps1
# Terminal 2, na raiz do projeto
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo-frontend.ps1
```

## Limites deste ambiente

- Banco H2 em memoria: os dados sao descartados ao encerrar a API e a carga ficticia volta na proxima inicializacao.
- Perfil `demo` usa chave JWT publica exclusiva para demonstracao. Nao publicar esse perfil.
- Mercado Pago e Cloudinary nao possuem credenciais funcionais nesse perfil. PIX/cartao online e upload nao estao habilitados para teste real.
- WhatsApp nao envia mensagens no perfil demo. Email aponta para localhost:2525, sem servidor SMTP incluido; recuperacao de senha por email ainda exige configurar um capturador local ou SMTP de testes.
- Geocodificacao inicial foi desativada para a demonstracao iniciar sem consultar servicos de endereco. Delivery depende de coordenadas validas e servicos de endereco; comece pela retirada.
- Dados de exemplo nao representam vendas, pagamentos ou clientes reais.

## Verificacao em 15/11/2026

Backend e frontend iniciados; pagina publica retornou HTTP 200; dados Sabor da Praca carregados; login administrativo e painel de pedidos conferidos no navegador; login do cliente conferido pela API. O roteiro completo de checkout ainda precisa de validacao visual.
