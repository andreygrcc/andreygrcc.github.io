import { expect, test } from 'vitest';
import { contrast } from '../src/styles/contrast';

const BG = '#111113';

test('texto principal tem contraste AAA sobre o fundo', () => {
  expect(contrast('#d9d9de', BG)).toBeGreaterThanOrEqual(7);
});

test('âmbar tem contraste AA sobre o fundo', () => {
  expect(contrast('#f5c542', BG)).toBeGreaterThanOrEqual(4.5);
});

test('cinza secundário tem contraste AA sobre o fundo', () => {
  expect(contrast('#8b8b95', BG)).toBeGreaterThanOrEqual(4.5);
});

test('preto sobre branco dá 21', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
});

// Cores da direção 1 (terminal jogável)
const TERM = '#0b0b0d';
const RAISED = '#18181b';
const CHIP = '#1e1e22';

test.each([
  ['texto', '#d9d9de'],
  ['âmbar', '#f5c542'],
  ['cinza', '#8b8b95'],
  ['verde ok', '#7ad19a'],
])('%s tem contraste AA no fundo do terminal', (_, c) => {
  expect(contrast(c, TERM)).toBeGreaterThanOrEqual(4.5);
});

test('verde ok e roxo do branch design têm AA no fundo da página', () => {
  expect(contrast('#7ad19a', BG)).toBeGreaterThanOrEqual(4.5);
  expect(contrast('#9c7cf0', BG)).toBeGreaterThanOrEqual(4.5);
});

test('texto escuro sobre os selos âmbar e roxo tem AA', () => {
  expect(contrast(BG, '#f5c542')).toBeGreaterThanOrEqual(4.5);
  expect(contrast(BG, '#9c7cf0')).toBeGreaterThanOrEqual(4.5);
});

test('cinza e âmbar têm AA nas superfícies elevadas (barra, chips, toast, paleta)', () => {
  for (const bg of [RAISED, CHIP]) {
    expect(contrast('#8b8b95', bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#f5c542', bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#d9d9de', bg)).toBeGreaterThanOrEqual(4.5);
  }
});

test('link "modo dev" usa o texto principal, AAA no fundo da página', () => {
  expect(contrast('#d9d9de', BG)).toBeGreaterThanOrEqual(7);
});

// Minijogo do Jiji: textos sobre o fundo da janela e o vermelho dos bugs
test.each([
  ['texto', '#d9d9de'],
  ['âmbar', '#f5c542'],
  ['cinza', '#8b8b95'],
  ['verde recorde', '#7ad19a'],
  ['vermelho dos bugs', '#ff6b6b'],
])('jogo: %s tem contraste AA no fundo da janela', (_, c) => {
  expect(contrast(c, TERM)).toBeGreaterThanOrEqual(4.5);
});

test('jogo: botão âmbar tem texto escuro legível', () => {
  expect(contrast('#111113', '#f5c542')).toBeGreaterThanOrEqual(7);
});
