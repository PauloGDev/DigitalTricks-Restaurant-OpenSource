# Publicação na VPS

## Publicação — 04/12/2026, 09h22 (Fortaleza)

Release `/opt/app/geste/releases/rodada-20261204`, frontend e backend publicados; inclui Analytics/planos da rodada anterior, frete mínimo/km grátis, acompanhamento/carrinho, aparência e estoque avançado/custos.

- JAR SHA-256: `78787efc4d3e9a42069c968bd4b6f10ec71c3e4d1d0769406f1f9653945c541f`.
- `dist/index.html` SHA-256: `48f7b31d22fe2b6dee6b187bab63c0aec228bd953f0547550d4c87171ae72487`.
- Migrações `20261212_analytics.sql`, `20261213_planos.sql`, `20261214_frete.sql`, `20261215_aparencia.sql` e `20261216_insumos.sql` aplicadas com `SET ROLE geste` em transação.
- Antes da publicação: schema da produção copiado para `geste_validacao_20261204`, dupla execução das migrações, inicialização do JAR final em Java 21/Hibernate `validate`, checagem HTTP 200. Serviço temporário `geste-validacao-20261204` encerrado após conferir hashes; banco isolado preservado.
- Na ativação: hashes do pacote e versão anterior conferidos; Nginx validado; backup `backup-pre-ativacao.sql.gz` íntegro; JAR/configuração anteriores no diretório privado; frontend anterior em `/opt/app/geste/frontend/dist.antes-rodada-20261204`. Assets antigos preservados para abas abertas. Reversão automática disponível no script; não foi usada.
- HTML, worker, manifesto e API HTTPS comparados/verificados; backend e Nginx ativos, `NRestarts=0`. Produção continua com zero restaurantes; homologação autenticada com restaurante real permanece pendente.
- Leitura dos timestamps legados no Analytics: `app.storage-time-zone` pode definir explicitamente a origem; padrão usa o fuso da JVM (UTC na VPS). Apresentação e virada de dia continuam seguindo o filtro escolhido, normalmente Fortaleza.
- Testes e limitações funcionais no primeiro bloco de `PENDENCIAS.md` e em `FUNCIONALIDADES.md`.


A VPS (Ubuntu 24.04) já hospeda outros sites pelo **Nginx**, cada um com backend Java como serviço do sistema e HTTPS pelo **Certbot**. O Geste segue o mesmo padrão:

| Peça | Onde |
| --- | --- |
| Site (React) | `/opt/app/geste/frontend/dist`, servido pelo Nginx |
| Backend (Spring Boot, perfil `prod`) | `/opt/app/geste/backend/app.jar`, serviço `geste-backend`, só em `127.0.0.1:9095` |
| Banco | PostgreSQL local, banco e usuário `geste` |
| Segredos | `/opt/app/geste/geste.env` (chmod 600) |
| Nginx | `/etc/nginx/sites-available/geste` → `/api`, `/ws` e `/webhooks` vão ao backend |
| Backup | `/opt/app/geste/backup.sh`, diário, em `/opt/geste-backups` (14 dias) |

Os arquivos-modelo estão em `deploy/`.

## Sessão, privacidade e HSTS — 03/12/2026, 16h48 (Fortaleza)

Frontend atual: `seguranca-20261203`; backend permanece `push-20261203`.

- Correções de respostas de sessão atrasadas, perfil/ofertas/histórico do cliente, disponibilidade de push antes de pedir permissão e canal `contato@digitaltricks.com.br` na Política de Privacidade.
- HTML ativo SHA-256: `e5ff634521518fdeba0c58775c87a2d7d6f5b670e580525305385a170ea8b002`. JAR preservado: `35b0aff78ff85037617f28785f8fac2c03730d71561c962192d8b683d399675f`.
- Artefatos e logs: `/opt/app/geste/releases/seguranca-20261203/`; frontend anterior em `/opt/app/geste/frontend/dist.antes-seguranca-20261203`. Marcador de publicação: `2026-12-03T19:48:37+00:00`. Sem migração nem reinício de backend.
- HSTS: `max-age=2592000`, sem preload/includeSubDomains. Script `deploy/configurar-hsts.py` prepara outro arquivo somente após detectar HTTPS no virtual host. Configuração anterior, nova, script de ativação e log preservados na release. Nginx validado antes de reload, com rollback preparado; conferidos domínio raiz, www, API e 404 de asset. Marcador `hsts-publicado`: `2026-12-03T19:44:16+00:00`.
- Cabeçalho repetido nos locations que definem Cache-Control, conforme a [regra de herança do Nginx](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header); header do upstream ocultado para evitar duplicação. Não utiliza `add_header_inherit`, indisponível no Nginx 1.24 da VPS.
- Validação: **159 testes backend e 74 frontend**, build de produção com API pública. HTML, manifesto e worker conferidos pela ativação; cinco JS públicos (index, Perfil, GerenciarPerfil e Política) com SHA-256 igual ao build. Login/API/página de privacidade HTTP 200, backend ativo e `NRestarts=0`.
- Revisão visual local concluída por navegador isolado: QR desktop/mobile/temas, download e folha PDF, avisos agrupados, divisão/transferência, modais e estoque. Limites e evidências em `UX-REDESIGN-NOTAS.md`. Nada disso constitui homologação de integrações externas ou painel autenticado na produção.

## QR Code e avisos agrupados publicados — 03/12/2026, 16h33 (Fortaleza)

Frontend atual: `qrcode-avisos-20261203`; backend permanece `push-20261203`. Publicação apenas de frontend, com QR Code responsivo e agrupamento de avisos temporários por situação, preservando histórico individual.

- HTML ativo SHA-256: `a4788cc59f1a03c08baad699c49177795213b9cb3f2c21a56f11608fed982229`.
- JAR preservado SHA-256: `35b0aff78ff85037617f28785f8fac2c03730d71561c962192d8b683d399675f`. Sem migrações, mudança de configuração ou reinício do backend.
- Release privada: `/opt/app/geste/releases/qrcode-avisos-20261203`, com pacote, `SHA256SUMS`, script, log, HTML/worker/manifesto conferidos e hashes ativos. Marcador `2026-12-03T19:33:25+00:00`.
- Versão anterior preservada em `/opt/app/geste/frontend/dist.antes-qrcode-avisos-20261203`. Ativação com lock, verificação do hash anterior e rollback de diretórios em caso de erro; assets antigos mantidos para abas abertas. Reversão não foi necessária.
- Validação local: 68 testes frontend e build de produção, `VITE_API_URL=https://www.digitaltricks.com.br/api`. Pacote e evidências locais em `.publicar/qrcode-avisos-20261203/`.
- Verificação pública: HTML/worker/manifesto iguais aos artefatos ativos; JS/CSS de QR Code, contexto de notificações e arquivos index (seis arquivos) HTTP 200 e SHA-256 iguais ao build. Login e API de disponibilidade HTTP 200; Nginx/backend ativos, `NRestarts=0`.
- Limite: visual desktop escuro conferido na rodada anterior; mobile/tema claro, impressão/download e interação real dos avisos ainda aguardam revisão. Automação visual indisponível/inconsistente nesta rodada. Nenhum dado de teste criado em produção nem envio externo realizado.

## Push do painel publicado — 03/12/2026, 16h15 (Fortaleza)

Versão atual do backend: `push-20261203`; frontend final: `push-20261203-ajuste` (evita avisos duplicados entre aba e push e serve o manifesto com tipo JSON). As publicações abaixo são históricas.

- JAR ativo: SHA-256 `35b0aff78ff85037617f28785f8fac2c03730d71561c962192d8b683d399675f`.
- HTML ativo: SHA-256 `b5014ee651b901de17800103a9d85585214568ea0464c88308b7de6e080ffb70`.
- Artefatos, manifests e scripts guardados em `/opt/app/geste/releases/push-20261203` e `/opt/app/geste/releases/push-20261203-ajuste`. Marcador da ativação final: `2026-12-03T19:15:50+00:00`.
- Backup do banco anterior à ativação em `push-20261203/backup-pre-ativacao.sql.gz`, íntegro; JAR anterior em `app.anterior.jar` e configuração anterior em `geste.env.anterior` no mesmo diretório privado. Frontends anteriores em `/opt/app/geste/frontend/dist.antes-push-20261203` e `dist.antes-push-20261203-ajuste`. Scripts revertem artefatos/configuração se a ativação falhar; não houve reversão.
- Migração `20261211_push_painel.sql` aplicada duas vezes na cópia restaurada `geste_validacao_push_20261203`, sob papel `geste`, antes da produção. Tabela `inscricao_push` na produção pertence a `geste` e estava vazia na conferência.
- `deploy/configurar-push.py` gera o par VAPID ES256 via OpenSSL diretamente na VPS; não imprime chaves, preserva chaves existentes e grava com modo 600. A geração/idempotência foi testada em arquivo fictício. `PUSH_ENABLED=true`; `PUSH_PUBLIC_KEY` é a chave pública não comprimida em base64url; `PUSH_PRIVATE_KEY` é PKCS8 DER em base64url. Nunca colocar a privada em variáveis `VITE_*`. O contato VAPID é a URL pública do site.
- Validação: **155 testes backend e 60 frontend aprovados**, builds concluídos. Cobertura inclui isolamento entre usuário/loja, papéis, opt-in/categorias, bloqueio de endpoints indevidos, JWT VAPID assinado, fila/retentativas, inscrição expirada, vínculo revogado, atualização concorrente, logout e clique no service worker. Transporte externo simulado nos testes; nenhum push real enviado.
- Verificação pública: Home, login, API de disponibilidade, `/dashboard-manifest.json` (`application/json`) e `/dashboard-push-sw.js` (`application/javascript`) responderam 200. API de configuração push sem login respondeu 403. Nginx e backend ativos, zero reinícios automáticos e nenhum `ERROR` observado após a ativação.
- A ativação fica em **Perfil → Notificações → Avisar com o painel fechado**. A inscrição vale por 30 dias e é renovada ao abrir o painel; ao sair, o navegador cancela a inscrição e fecha os avisos exibidos. O servidor revalida o vínculo antes do envio. As mensagens externas são sinais sem payload; o aparelho mostra um texto genérico e abre o painel autenticado. O service worker não intercepta requisições nem armazena páginas ou credenciais em cache.
- **Ainda não homologado:** recebimento real com a aba fechada, permissões e comportamento do sistema operacional, revisão visual completa dos fluxos. Navegador integrado indisponível; manter a homologação em aberto até testar no aparelho. Produção continua sem restaurante real, conforme decisão do dono.

Referências de protocolo usadas na implementação: [VAPID — RFC 8292](https://www.rfc-editor.org/rfc/rfc8292), [Web Push Protocol](https://web.dev/articles/push-notifications-web-push-protocol) e [Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API).

## Pacote completo publicado — 03/12/2026, 15h54 (Fortaleza)

Versão ativa: `pacote-20261203-final`, preparada a partir do diretório de trabalho sobre `06355bd`, incluindo as alterações locais de mesas, avisos, mídia/status de WhatsApp e estoque, além da correção de precisão dos horários das comandas. Frontend compilado com `VITE_API_URL=https://www.digitaltricks.com.br/api`.

- **JAR ativo:** SHA-256 `675ecefa60dd5c90a39618ae9946c30e654e6adb8b8bae5fb4b82213815c277a`.
- **HTML ativo:** SHA-256 `d5bd0e94051597e58d26a4c54e49f129c19f5c62755ef830db04f2b39b2ecf5f`.
- **Pacote e evidências na VPS:** `/opt/app/geste/releases/pacote-20261203-final/`. Contém `SHA256SUMS`, `ativar.sh`, `migracoes.sql`, logs de validação/produção, `artefatos-ativos.sha256` e marcador `publicado` (`2026-12-03T18:54:46+00:00`).
- **Backup anterior à ativação:** `backup-pre-ativacao.sql.gz` no mesmo diretório, com acesso restrito e integridade gzip conferida. JAR anterior em `app.anterior.jar`; frontend anterior em `/opt/app/geste/frontend/dist.antes-pacote-20261203-final`. Assets antigos preservados no novo `dist/assets` para abas abertas.
- **Migrações aplicadas:** `20261206_mesa_transferir_dividir`, `20261207_aviso_painel`, `20261208_atraso_preparo_entrega`, `20261209_whatsapp_status_midia`, `20261210_controle_estoque`. Antes da produção, restauração de backup e dupla execução no PostgreSQL isolado `geste_validacao_pacote_20261203`. Na produção, execução transacional com `SET ROLE geste`; 14 novas colunas, tabela de avisos, proprietário e acesso à sequência confirmados.
- **Validação:** 147 testes backend e 54 frontend aprovados; builds concluídos. API local conferiu pedido presencial, transferência de R$ 6,50 entre mesas, pedido de divisão em três pessoas, quitação da conta e leitura do sino persistida após novo login. Teste de regressão reproduziu o total zero antes da correção.
- **Ativação:** verifica hashes e versão anterior, preserva artefatos, para o backend, faz backup, aplica migrações e reinicia. Reverte os artefatos automaticamente se a ativação/saúde falhar; as migrações aditivas permanecem. Não foi necessário reverter. Nginx passou na checagem de configuração.
- **Verificação pública:** Home, login, API de disponibilidade e assets do HTML responderam HTTP 200; HTML público igual ao build. API de mesas sem autenticação respondeu 403. Backend e Nginx ativos, zero reinícios automáticos e nenhum registro `ERROR` observado na inicialização conferida.
- **Limites da homologação:** revisão visual dos novos fluxos ficou parcial quando o acesso ao navegador se tornou indisponível. Produção ainda sem restaurantes; painel logado em produção, pagamentos, WhatsApp e demais serviços externos não foram homologados com contas reais.

As seções abaixo preservam o histórico de publicações anteriores; os hashes acima identificam a versão atual.

## Publicação do frontend — 03/12/2026

Dashboard simplificado e divisão do bundle publicados a partir de `.publicar/dashboard-20261203/dist`, com API `https://www.digitaltricks.com.br/api`. Não houve alteração do JAR, banco, configuração do Nginx ou reinício do backend.

- Novo `index.html`: SHA-256 `79b6419039acedc2ba7814e8ba595f4ce27db2adbf60dbedc5f26133d89ec233`.
- Manifesto validado: `/opt/app/geste/frontend/release-header-20261203/SHA256SUMS`, relativo a `/opt/app/geste/frontend`.
- Versão anterior preservada em `/opt/app/geste/frontend/dist.antes-header-20261203` para eventual reversão. Assets anteriores também preservados no novo `dist/assets` para abas já abertas.
- Ativação verificou `nginx -t`, igualdade do HTML público com o build e resposta da API; o script restaura o diretório anterior se a verificação de ativação falhar.
- Conferência posterior: todos os hashes do manifesto válidos, frontend servido igual ao build, serviços `geste-backend` e `nginx` ativos. Home e login carregaram no navegador sem erros de console.
- Backend preservado com SHA-256 `562b388ed88cdedfe2b58dc1d6509bc5898251f9ce1092ef1eb06e875db86713`.

## Última conferência — 03/12/2026

Publicação posterior à preparação do pacote `20261202-1841` confirmada na VPS, com serviço ativo desde 02/12 às 18:49:39 (Fortaleza). Funcionalidades do commit `81842a4` presentes no JAR e frontend ativos. Migração de confirmação idempotente aplicada e índice único válido. HTTPS e API responderam HTTP 200.

Backup diário de 03/12 restaurado com sucesso no banco separado `geste_validacao_backup_20261203_0136` (mantido para conferência): 32 tabelas e integridade referencial dos endereços verificada. A produção não foi modificada durante esse ensaio.

## DNS (feito no provedor do domínio)

| Tipo | Nome | Valor |
| --- | --- | --- |
| A | `@` | IP da VPS |
| A | `www` | IP da VPS |

- **Remova** os registros que apontam para a Vercel.
- **Não mexa** nos registros de e-mail (MX, SPF, DKIM).

Depois que o DNS propagar, ative o HTTPS:

```sh
certbot --nginx -d digitaltricks.com.br -d www.digitaltricks.com.br --redirect
```

## Instalação (uma vez)

```sh
apt-get install -y postgresql
useradd --system --home /opt/app/geste --shell /usr/sbin/nologin geste
mkdir -p /opt/app/geste/backend /opt/app/geste/frontend
cp deploy/env.producao.example /opt/app/geste/geste.env
```

No `geste.env`:
1. Gere os segredos.
2. Copie a senha do banco para `DB_PASSWORD`.
3. Ajuste o dono e as permissões: `chown geste:geste /opt/app/geste/geste.env && chmod 600 /opt/app/geste/geste.env`.

Banco:

```sh
sudo -u postgres psql -c "CREATE ROLE geste LOGIN PASSWORD '...';" -c "CREATE DATABASE geste OWNER geste;"
```

Serviço, Nginx e backup:

```sh
cp deploy/geste-backend.service /etc/systemd/system/ && systemctl daemon-reload && systemctl enable geste-backend
cp deploy/nginx-geste.conf /etc/nginx/sites-available/geste && ln -s /etc/nginx/sites-available/geste /etc/nginx/sites-enabled/geste
nginx -t && systemctl reload nginx     # nginx -t protege os outros sites de um erro de configuração
cp deploy/backup.sh /opt/app/geste/backup.sh && chmod 700 /opt/app/geste/backup.sh
(crontab -l; echo "30 3 * * * /opt/app/geste/backup.sh >> /var/log/geste-backup.log 2>&1") | crontab -
```

## Publicar e atualizar

No computador de desenvolvimento, na raiz do projeto (Git Bash):

```sh
SERVIDOR=root@IP_DA_VPS ./deploy/publicar.sh
```

O script:
1. compila o backend e o site;
2. envia os dois para a VPS;
3. faz backup do banco;
4. troca a versão e reinicia o serviço;
5. exige HTTP 200 da API e serviço ativo antes de informar “Publicado”. Timeout, falha de conexão e HTTP 404/500 encerram com erro. A troca de versão não tem rollback automático; consulte os logs e restaure a versão anterior se necessário.

O backup usa Bash com `pipefail`: falhas no `pg_dump` ou na compressão descartam o arquivo temporário, sem executar a retenção. Só um dump não vazio, com gzip íntegro, recebe o nome final. Isso não substitui um ensaio de restauração em PostgreSQL isolado.

Verificação local dos scripts (usa substitutos para `pg_dump` e HTTP, sem acessar a VPS):

```sh
bash deploy/testes.sh
```

Se a versão trouxer arquivos em `restaurante/migrations/`, aplique-os antes, com backup:

```sh
sudo -u postgres psql -v ON_ERROR_STOP=1 -d geste < ARQUIVO.sql
```

Num banco novo, as tabelas são criadas automaticamente.

A migração `20261205_confirmacao_idempotente.sql` adiciona o hash de conteúdo e a unicidade da chave de confirmação. Ela preserva pedidos anteriores. O checkout envia `X-Pedido-Requisicao`; repetir essa chave recupera o mesmo pedido, e alterar os dados de uma confirmação já gravada retorna HTTP 409. A recuperação usa `GET /api/public/restaurantes/{slug}/confirmacao` com o mesmo cabeçalho. A chave é secreta: não deve ir na URL ou nos logs; o banco guarda apenas hashes. Integrações antigas que não enviam esse cabeçalho continuam funcionando, mas não têm essa garantia contra repetição.

**Primeiro acesso:** o primeiro restaurante é criado em **Quero ser parceiro** (`/dashboard/register`). Em produção não há dados nem contas de exemplo.

## Integrações (depois do HTTPS)

**WhatsApp** (no app da Meta):
- **Webhook:** use a URL `https://www.digitaltricks.com.br/webhooks/whatsapp` e o `WHATSAPP_VERIFY_TOKEN` do `geste.env`. Assine o campo **messages**.
- **Número:** conecte em Painel → Perfil do restaurante → WhatsApp.

**Mercado Pago:**
- **Retorno da conexão:** `https://www.digitaltricks.com.br/api/empresas/mp/callback`
- **Notificações:** `https://www.digitaltricks.com.br/api/webhooks/mercadopago`

**Depois de mudar o `geste.env`:** `systemctl restart geste-backend`.

## Comandos úteis

| Para | Comando |
| --- | --- |
| Estado | `systemctl status geste-backend` |
| Logs | `journalctl -u geste-backend -f` |
| Reiniciar | `systemctl restart geste-backend` |
| Testar o Nginx | `nginx -t` |
