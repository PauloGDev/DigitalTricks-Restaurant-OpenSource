-- Sino do painel guardado no servidor: um aviso por pessoa da equipe, com o "lida" de cada uma.
-- Aditiva e reexecutável.
CREATE TABLE IF NOT EXISTS aviso_painel (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    chave VARCHAR(120) NOT NULL,
    categoria VARCHAR(30) NOT NULL,
    titulo VARCHAR(160) NOT NULL,
    mensagem VARCHAR(500),
    secao VARCHAR(30),
    alerta BOOLEAN NOT NULL DEFAULT FALSE,
    fixo BOOLEAN NOT NULL DEFAULT FALSE,
    lida BOOLEAN NOT NULL DEFAULT FALSE,
    pedido_id BIGINT,
    conversa_id BIGINT,
    numero_mesa INTEGER,
    criado_em TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ux_aviso_painel_usuario_chave UNIQUE (usuario_id, empresa_id, chave)
);
CREATE INDEX IF NOT EXISTS ix_aviso_painel_usuario ON aviso_painel (usuario_id, empresa_id, criado_em);
