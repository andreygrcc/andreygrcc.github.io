import { existsSync, readFileSync } from 'node:fs';
import { PDFParse } from 'pdf-parse';
import { describe, expect, test } from 'vitest';

const files = ['public/cv/andrey-castilho-curriculo.pdf', 'public/cv/andrey-castilho-resume.pdf'];

describe.each(files)('PDF %s', (file) => {
  test('existe', () => {
    expect(existsSync(file)).toBe(true);
  });

  test('tem nome, e-mail e experiência, sem telefone, em até 2 páginas', async () => {
    const parser = new PDFParse({ data: readFileSync(file) });
    const result = await parser.getText();
    await parser.destroy();
    expect(result.text).toContain('Andrey Castilho');
    expect(result.text).toContain('contato@andreycastilho.dev');
    expect(result.text).toContain('Spread');
    expect(result.text).not.toMatch(/\+55|9\d{4}-\d{4}/);
    expect(result.total).toBeLessThanOrEqual(2);
    // MOCK visível no PDF, para nunca enviar número provisório por engano
    expect(result.text).toContain('MOCK');
    // no PDF o valor provisório vem como "[MOCK: valor]", legível e sem quebrar a frase
    expect(result.text).toMatch(/\[MOCK: [^\]\n]+\]/);
    expect(result.text).toMatch(/híbrido|Contractor or full-time/);
  });
});
