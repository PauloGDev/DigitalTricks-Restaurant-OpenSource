# Publicação na VPS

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
