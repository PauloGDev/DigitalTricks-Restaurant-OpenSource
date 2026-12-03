-- Avisos de pedido parado no preparo e na entrega (além do aceite). Aditiva e reexecutável.
ALTER TABLE preferencia_notificacao ADD COLUMN IF NOT EXISTS minutos_alerta_preparo INTEGER DEFAULT 30;
ALTER TABLE preferencia_notificacao ADD COLUMN IF NOT EXISTS minutos_alerta_entrega INTEGER DEFAULT 45;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS alerta_preparo_em TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS alerta_entrega_em TIMESTAMP(6) WITH TIME ZONE;
-- Pedidos que já estão em preparo/rota quando o aviso entra no ar não disparam aviso retroativo.
UPDATE pedido SET alerta_preparo_em = now() WHERE status = 'EM_PREPARO' AND alerta_preparo_em IS NULL;
UPDATE pedido SET alerta_entrega_em = now() WHERE status = 'SAIU_PARA_ENTREGA' AND alerta_entrega_em IS NULL;
