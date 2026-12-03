-- Mesas cadastradas e comandas (conta da mesa). Aditiva e reexecutável.
CREATE TABLE IF NOT EXISTS mesa (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    numero INTEGER NOT NULL,
    ativa BOOLEAN NOT NULL DEFAULT TRUE,
    criada_em TIMESTAMP(6)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_mesa_empresa_numero ON mesa(empresa_id, numero);

CREATE TABLE IF NOT EXISTS comanda_mesa (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    numero_mesa INTEGER NOT NULL,
    aberta BOOLEAN NOT NULL DEFAULT TRUE,
    aberta_em TIMESTAMP(6),
    fechada_em TIMESTAMP(6),
    fechada_por VARCHAR(255),
    garcom_chamado_em TIMESTAMP(6),
    conta_pedida_em TIMESTAMP(6),
    forma_pagamento_pedida VARCHAR(255),
    forma_pagamento_fechamento VARCHAR(255)
);
CREATE INDEX IF NOT EXISTS ix_comanda_mesa_empresa_numero ON comanda_mesa(empresa_id, numero_mesa, aberta);
