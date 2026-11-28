import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeApiUrl } from '../src/config/apiConfig.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
function arquivos(dir) {
  return readdirSync(dir).flatMap(nome => {
    const caminho = join(dir, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : /\.(jsx?|tsx?)$/.test(nome) ? [caminho] : [];
  });
}

test('base da API sempre termina em um único /api', () => {
  for (const valor of ['http://localhost:8080', 'http://localhost:8080/', 'http://localhost:8080/api', 'http://localhost:8080/api/api/']) {
    assert.equal(normalizeApiUrl(valor), 'http://localhost:8080/api');
  }
});

test('nenhuma tela concatena /api depois da base que já termina em /api', () => {
  const duplicados = arquivos(SRC).flatMap(arquivo => readFileSync(arquivo, 'utf8').split('\n')
    .map((linha, i) => [linha, i + 1])
    .filter(([linha]) => /\$\{\s*(API_URL|API_BASE_URL)\s*\}\/api\//.test(linha) || /(API_URL|API_BASE_URL)\s*\+\s*['"`]\/api\//.test(linha))
    .map(([, n]) => `${arquivo}:${n}`));
  assert.deepEqual(duplicados, []);
});
