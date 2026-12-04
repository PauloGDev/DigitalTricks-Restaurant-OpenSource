import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarAparencia, estiloAparencia, luminancia } from '../src/utils/aparenciaLoja.js';
test('aparência rejeita valores arbitrários vindos da API',()=>{
 assert.deepEqual(normalizarAparencia({cor:'url(https://invalid)',tema:'outro',layout:'html'}),{cor:'#7c5cff',tema:'CLARO',layout:'GRADE'});
 assert.equal(normalizarAparencia(null).tema,'CLARO');
});
test('texto sobre qualquer cor escolhida mantém contraste WCAG AA',()=>{
 for(let r=0;r<256;r+=17)for(let g=0;g<256;g+=17)for(let b=0;b<256;b+=17){
  const cor='#'+[r,g,b].map(n=>n.toString(16).padStart(2,'0')).join('');
  const texto=estiloAparencia({cor})['--loja-cor-texto'];const a=luminancia(cor),z=luminancia(texto);
  assert.ok((Math.max(a,z)+.05)/(Math.min(a,z)+.05)>=4.5,cor);
 }
});
