-- Atendimento pelo WhatsApp no painel: histórico das conversas e estado do atendimento.
-- Aditiva e reexecutável (PostgreSQL). Aplicar com backup, depois de 20261202_whatsapp_e_pagamento_na_entrega.sql.

ALTER TABLE conversa ADD COLUMN IF NOT EXISTS nome_contato VARCHAR(255);
ALTER TABLE conversa ADD COLUMN IF NOT EXISTS ultima_mensagem_em TIMESTAMP WITH TIME ZONE;
ALTER TABLE conversa ADD COLUMN IF NOT EXISTS ultima_entrada_em TIMESTAMP WITH TIME ZONE;
ALTER TABLE conversa ADD COLUMN IF NOT EXISTS ultima_previa VARCHAR(200);
ALTER TABLE conversa ADD COLUMN IF NOT EXISTS nao_lidas INTEGER DEFAULT 0;
ALTER TABLE conversa ADD COLUMN IF NOT EXISTS atendente VARCHAR(255);
ALTER TABLE conversa ADD COLUMN IF NOT EXISTS atendente_solicitado_em TIMESTAMP WITH TIME ZONE;

-- Uma conversa por telefone e loja (a restrição antiga apontava para uma coluna inexistente).
CREATE UNIQUE INDEX IF NOT EXISTS uk_conversa_telefone_empresa ON conversa (telefone, empresa_id);

CREATE TABLE IF NOT EXISTS mensagem_whatsapp (
    id BIGSERIAL PRIMARY KEY,
    conversa_id BIGINT NOT NULL REFERENCES conversa (id),
    direcao VARCHAR(10) NOT NULL,
    autor VARCHAR(10) NOT NULL,
    atendente VARCHAR(255),
    texto VARCHAR(4096),
    wamid VARCHAR(255),
    falha VARCHAR(500),
    criado_em TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mensagem_whatsapp_conversa ON mensagem_whatsapp (conversa_id, criado_em);
