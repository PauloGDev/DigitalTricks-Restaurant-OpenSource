-- Planos por unidade (PLANOS.md). Unidades existentes ganham o teste de 14 dias do Crescimento a partir da migração.
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano VARCHAR(20) DEFAULT 'ESSENCIAL';
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano_ciclo VARCHAR(10) DEFAULT 'MENSAL';
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS teste_ate TIMESTAMP WITH TIME ZONE;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano_solicitado VARCHAR(20);
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano_ciclo_solicitado VARCHAR(10);
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano_solicitado_em TIMESTAMP WITH TIME ZONE;
UPDATE empresas SET plano = 'ESSENCIAL' WHERE plano IS NULL;
UPDATE empresas SET plano_ciclo = 'MENSAL' WHERE plano_ciclo IS NULL;
UPDATE empresas SET teste_ate = now() + interval '14 days' WHERE teste_ate IS NULL;
