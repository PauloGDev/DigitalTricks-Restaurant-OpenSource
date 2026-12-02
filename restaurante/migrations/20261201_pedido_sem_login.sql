-- Pedido sem login: aplicar após as migrações das etapas 01 e 02, com backup e aplicação parada.
-- Parte 1 (aditiva e reexecutável): colunas novas.
ALTER TABLE cliente ADD COLUMN IF NOT EXISTS senha_definida BOOLEAN DEFAULT TRUE;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS acesso_token_hash VARCHAR(64);
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS vinculado_a_conta BOOLEAN DEFAULT TRUE;

-- Parte 2 (DESTRUTIVA, autorizada pelo dono do produto em 01/12/2026): fim da agenda de endereços no servidor.
-- Primeiro, endereços usados por pedidos deixam de pertencer ao cliente e passam a ser só do pedido
-- (os pedidos antigos continuam com o endereço de entrega).
UPDATE endereco SET cliente_perfil_id = NULL, cliente_id = NULL, padrao = FALSE
 WHERE id IN (SELECT endereco_id FROM pedido WHERE endereco_id IS NOT NULL);

-- Depois, apaga a agenda: endereços que ainda pertencem a um cliente e não são de nenhum pedido.
-- Irreversível sem o backup.
DELETE FROM endereco
 WHERE (cliente_perfil_id IS NOT NULL OR cliente_id IS NOT NULL)
   AND id NOT IN (SELECT endereco_id FROM pedido WHERE endereco_id IS NOT NULL);
