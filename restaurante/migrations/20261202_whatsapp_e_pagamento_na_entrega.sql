-- WhatsApp no painel, recuperação de senha por WhatsApp e formas de pagar na entrega por loja.
-- Aditiva e reexecutável (PostgreSQL). Aplicar com backup, depois de 20261201_pedido_sem_login.sql.

-- Formas de pagamento na entrega/retirada aceitas pela loja (todas ligadas por padrão).
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aceita_dinheiro BOOLEAN DEFAULT TRUE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aceita_credito_entrega BOOLEAN DEFAULT TRUE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aceita_debito_entrega BOOLEAN DEFAULT TRUE;

-- Conexão do WhatsApp feita no painel. O token passa a ser guardado cifrado (APP_SECRETS_KEY).
ALTER TABLE numero_whatsapp ALTER COLUMN token_criptografado TYPE VARCHAR(2048);
ALTER TABLE numero_whatsapp ADD COLUMN IF NOT EXISTS nome_verificado VARCHAR(255);
ALTER TABLE numero_whatsapp ADD COLUMN IF NOT EXISTS modelo_codigo VARCHAR(255);
ALTER TABLE numero_whatsapp ADD COLUMN IF NOT EXISTS idioma_modelo VARCHAR(255) DEFAULT 'pt_BR';
ALTER TABLE numero_whatsapp ADD COLUMN IF NOT EXISTS conectado_em TIMESTAMP WITH TIME ZONE;
ALTER TABLE numero_whatsapp ADD COLUMN IF NOT EXISTS ultimo_erro VARCHAR(500);

-- Números conectados antes desta versão têm o token em texto puro: continuam funcionando e passam a ser
-- cifrados quando a loja conectar de novo pelo painel. Opcional, se houver o exemplo antigo do seed:
--   UPDATE numero_whatsapp SET ativo = FALSE, token_criptografado = NULL WHERE token_criptografado = 'SEU_TOKEN';

-- Códigos de recuperação de senha do cliente (só o HMAC do código; vale 10 minutos).
CREATE TABLE IF NOT EXISTS codigo_recuperacao_senha (
    id BIGSERIAL PRIMARY KEY,
    cliente_id BIGINT NOT NULL,
    codigo_hash VARCHAR(64) NOT NULL,
    criado_em TIMESTAMP WITH TIME ZONE NOT NULL,
    expira_em TIMESTAMP WITH TIME ZONE NOT NULL,
    tentativas INTEGER NOT NULL DEFAULT 0,
    usado BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_codigo_recuperacao_cliente ON codigo_recuperacao_senha (cliente_id, criado_em);
