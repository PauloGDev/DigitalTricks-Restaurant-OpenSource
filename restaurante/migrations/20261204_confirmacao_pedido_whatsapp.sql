-- Modelo (categoria Utilidade) para confirmar pelo WhatsApp os pedidos feitos no site. Aditiva e reexecutável.
ALTER TABLE numero_whatsapp ADD COLUMN IF NOT EXISTS modelo_confirmacao VARCHAR(255);
