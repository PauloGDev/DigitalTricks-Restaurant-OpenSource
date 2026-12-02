-- Aditiva e reexecutável. O índice único de chave_lancamento já atende o pedido presencial.
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS conteudo_confirmacao_hash VARCHAR(64);
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS chave_lancamento VARCHAR(90);
CREATE UNIQUE INDEX IF NOT EXISTS ux_pedido_chave_lancamento ON pedido(chave_lancamento);
