-- Aplicar após a migração da etapa 01, com backup e aplicação parada.
-- Aditiva e reexecutável. Não modifica pedidos, preços ou estados existentes.
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS observacao VARCHAR(500);
ALTER TABLE produto_opcional_grupo ADD COLUMN IF NOT EXISTS remocao BOOLEAN DEFAULT FALSE;
ALTER TABLE item_pedido_opcional ADD COLUMN IF NOT EXISTS removido BOOLEAN DEFAULT FALSE;
