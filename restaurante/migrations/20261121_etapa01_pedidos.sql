-- Etapa 01: migração aditiva para PostgreSQL e H2. Aplicar após backup, antes do novo código.
-- Não altera/apaga pedidos ou históricos existentes. Nenhum status legado é renomeado.
ALTER TABLE pedido_status_log ADD COLUMN IF NOT EXISTS responsavel VARCHAR(255);
ALTER TABLE pedido_status_log ADD COLUMN IF NOT EXISTS status_anterior VARCHAR(255);
ALTER TABLE pedido_status_log ADD COLUMN IF NOT EXISTS motivo VARCHAR(500);
ALTER TABLE produto ADD COLUMN IF NOT EXISTS necessita_preparo BOOLEAN DEFAULT TRUE;
ALTER TABLE item_pedido ADD COLUMN IF NOT EXISTS necessita_preparo BOOLEAN DEFAULT TRUE;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS chave_lancamento VARCHAR(90);
CREATE UNIQUE INDEX IF NOT EXISTS ux_pedido_chave_lancamento ON pedido(chave_lancamento);
