-- Controle de estoque por produto: baixa a cada pedido (só quando ligado), devolução no
-- cancelamento e aviso de estoque baixo no sino. Produtos existentes ficam sem controle,
-- então nada muda até a loja ligar. Aditiva e reexecutável.
ALTER TABLE produto ADD COLUMN IF NOT EXISTS controlar_estoque BOOLEAN DEFAULT FALSE;
UPDATE produto SET controlar_estoque = FALSE WHERE controlar_estoque IS NULL;
ALTER TABLE produto ADD COLUMN IF NOT EXISTS estoque_minimo INTEGER;
ALTER TABLE item_pedido ADD COLUMN IF NOT EXISTS estoque_baixado BOOLEAN;
