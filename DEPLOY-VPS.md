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
