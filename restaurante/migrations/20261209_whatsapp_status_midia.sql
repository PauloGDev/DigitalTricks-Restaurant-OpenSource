-- WhatsApp: status de entrega das mensagens (enviada, entregue, lida, falhou) e mídia
-- (foto, áudio, documento) recebida e enviada pelo painel. Aditiva e reexecutável.
ALTER TABLE mensagem_whatsapp ADD COLUMN IF NOT EXISTS status VARCHAR(12);
ALTER TABLE mensagem_whatsapp ADD COLUMN IF NOT EXISTS status_em TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE mensagem_whatsapp ADD COLUMN IF NOT EXISTS midia_id VARCHAR(128);
ALTER TABLE mensagem_whatsapp ADD COLUMN IF NOT EXISTS midia_tipo VARCHAR(100);
ALTER TABLE mensagem_whatsapp ADD COLUMN IF NOT EXISTS midia_nome VARCHAR(200);
CREATE INDEX IF NOT EXISTS idx_mensagem_whatsapp_wamid ON mensagem_whatsapp (wamid);
