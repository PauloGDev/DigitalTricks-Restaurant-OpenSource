-- Transferência de pedidos entre mesas: guarda quando o pedido passou para a mesa atual,
-- para que ele conte na comanda aberta da mesa de destino.
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS mesa_transferida_em TIMESTAMP;

-- Divisão da conta pedida pelo cliente no celular (em quantas pessoas).
ALTER TABLE comanda_mesa ADD COLUMN IF NOT EXISTS conta_dividir_em INTEGER;
