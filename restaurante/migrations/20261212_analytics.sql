CREATE TABLE IF NOT EXISTS analytics_preferencia (
 id BIGSERIAL PRIMARY KEY, usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
 empresa_id BIGINT NOT NULL REFERENCES empresas(id), dados TEXT NOT NULL DEFAULT '{}',
 alertas_avaliados_em DATE, versao BIGINT, UNIQUE(usuario_id,empresa_id)
);
CREATE TABLE IF NOT EXISTS analytics_alerta (
 id BIGSERIAL PRIMARY KEY, empresa_id BIGINT NOT NULL REFERENCES empresas(id), usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
 tipo VARCHAR(40) NOT NULL, periodo VARCHAR(40) NOT NULL, titulo VARCHAR(160) NOT NULL, evidencia VARCHAR(500),
 impacto VARCHAR(500), severidade VARCHAR(20), caminho TEXT, criado_em TIMESTAMP WITH TIME ZONE NOT NULL,
 UNIQUE(usuario_id,empresa_id,tipo,periodo)
);
CREATE INDEX IF NOT EXISTS ix_analytics_alerta_usuario ON analytics_alerta(empresa_id,usuario_id,criado_em);
CREATE INDEX IF NOT EXISTS ix_analytics_pedido_empresa_data ON pedido(empresa_id,data);
CREATE INDEX IF NOT EXISTS ix_analytics_status_pedido_data ON pedido_status_log(pedido_id,data);
CREATE TABLE IF NOT EXISTS analytics_relatorio (
 id BIGSERIAL PRIMARY KEY, empresa_id BIGINT NOT NULL REFERENCES empresas(id), usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
 usuario VARCHAR(255) NOT NULL, nome VARCHAR(255) NOT NULL, tabela VARCHAR(255) NOT NULL, formato VARCHAR(255) NOT NULL,
 filtros TEXT NOT NULL, unidades TEXT NOT NULL, colunas TEXT NOT NULL, estado VARCHAR(255) NOT NULL, erro VARCHAR(255),
 frequencia VARCHAR(255), horario VARCHAR(255), zona VARCHAR(255), criado_em TIMESTAMP WITH TIME ZONE,
 atualizado_em TIMESTAMP WITH TIME ZONE, proxima_execucao TIMESTAMP WITH TIME ZONE, expira_em TIMESTAMP WITH TIME ZONE,
 agenda_id BIGINT, arquivo BYTEA, versao BIGINT
);
CREATE INDEX IF NOT EXISTS ix_analytics_relatorio_usuario ON analytics_relatorio(empresa_id,usuario_id,criado_em);
CREATE INDEX IF NOT EXISTS ix_analytics_relatorio_fila ON analytics_relatorio(estado,proxima_execucao);
