import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const arquivos = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? arquivos(p) : /\.(jsx?|tsx?)$/.test(n) ? [p] : [];
});
const fontes = arquivos(SRC).map((p) => ({ p, rel: relative(SRC, p), txt: readFileSync(p, 'utf8') }));

const rotas = [...readFileSync(join(SRC, 'App.jsx'), 'utf8').matchAll(/path="([^"]+)"/g)].map((m) => m[1]).filter((r) => r !== '*');
const casaRota = (url) => rotas.some((rota) => {
  const a = rota.split('/'), b = url.split('/');
  return a.length === b.length && a.every((seg, i) => seg.startsWith(':') || seg === b[i]);
});

test('todo link interno aponta para uma rota existente', () => {
  const quebrados = [];
  const padroes = [/\bto=["']([^"'{}`]+)["']/g, /\bhref=["'](\/[^"'{}`]*)["']/g, /navigate\(\s*["'](\/[^"']*)["']/g, /\bpath:\s*["'](\/[^"']*)["']/g];
  for (const f of fontes) {
    for (const re of padroes) {
      for (const m of f.txt.matchAll(re)) {
        const url = m[1].split(/[?#]/)[0] || '/';
        if (!url.startsWith('/') || url.startsWith('//')) continue;
        if (!casaRota(url)) quebrados.push(`${f.rel}: ${m[1]}`);
      }
    }
  }
  assert.deepEqual(quebrados, [], 'links para rotas inexistentes');
});

test('imports relativos usam a mesma grafia do arquivo (build em Linux diferencia maiúsculas)', () => {
  const exts = ['', '.jsx', '.js', '.tsx', '.ts', '/index.jsx', '/index.js'];
  const existeExato = (p) => {
    let atual = SRC;
    for (const seg of relative(SRC, p).split(/[\\/]/)) {
      if (!readdirSync(atual).includes(seg)) return false;
      atual = join(atual, seg);
    }
    return true;
  };
  const erros = [];
  for (const f of fontes) {
    for (const m of f.txt.matchAll(/(?:from\s*|import\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
      const alvo = exts.map((e) => resolve(dirname(f.p), m[1] + e)).find((c) => existsSync(c) && statSync(c).isFile());
      if (!alvo) erros.push(`${f.rel}: ${m[1]} (não encontrado)`);
      else if (!existeExato(alvo)) erros.push(`${f.rel}: ${m[1]} (maiúsculas/minúsculas)`);
    }
  }
  assert.deepEqual(erros, []);
});

test('sem marca de outra empresa nem meio de pagamento inexistente nos textos', () => {
  const achados = fontes.flatMap((f) => [...f.txt.matchAll(/sublime|perfumes?\b|boleto/gi)].map((m) => `${f.rel}: ${m[0]}`));
  assert.deepEqual(achados, []);
});
