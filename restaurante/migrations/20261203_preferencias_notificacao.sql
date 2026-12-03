-- Preferências de aviso ao cliente por restaurante. Aditiva e reexecutável.
-- Sem linha gravada, o sistema usa os padrões (WhatsApp ligado, e-mail desligado, todos os status ligados).
CREATE TABLE IF NOT EXISTS preferencia_notificacao (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    cliente_whatsapp BOOLEAN NOT NULL DEFAULT TRUE,
    cliente_email BOOLEAN NOT NULL DEFAULT FALSE,
    avisar_em_preparo BOOLEAN NOT NULL DEFAULT TRUE,
    avisar_pronto BOOLEAN NOT NULL DEFAULT TRUE,
    avisar_saiu_entrega BOOLEAN NOT NULL DEFAULT TRUE,
    avisar_entregue BOOLEAN NOT NULL DEFAULT TRUE,
    avisar_cancelado BOOLEAN NOT NULL DEFAULT TRUE,
    modelo_status_whatsapp VARCHAR(255),
    atualizado_em TIMESTAMP(6) WITH TIME ZONE
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_preferencia_notificacao_empresa ON preferencia_notificacao(empresa_id);

-- Aviso de pedido parado sem aceite (adicionado depois; também reexecutável).
ALTER TABLE preferencia_notificacao ADD COLUMN IF NOT EXISTS minutos_alerta_aceite INTEGER DEFAULT 5;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS alerta_aceite_em TIMESTAMP(6) WITH TIME ZONE;
