-- Opt-in por navegador, usuário e restaurante. Sem dados de pedidos no push.
CREATE TABLE IF NOT EXISTS inscricao_push (
 id VARCHAR(64) PRIMARY KEY,
 usuario_id BIGINT NOT NULL,
 empresa_id BIGINT NOT NULL,
 endpoint VARCHAR(2048) NOT NULL,
 categorias VARCHAR(100) NOT NULL,
 expira_em TIMESTAMP(6) WITH TIME ZONE NOT NULL,
 pendente_em TIMESTAMP(6) WITH TIME ZONE,
 proxima_tentativa TIMESTAMP(6) WITH TIME ZONE,
 falhas INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_push_pendente ON inscricao_push(proxima_tentativa);
