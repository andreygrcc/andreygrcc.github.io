import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test } from 'vitest';
import ResumeView from '../src/views/ResumeView.astro';
import { getContent } from '../src/content';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (locale: 'pt' | 'en') => container.renderToString(ResumeView, { props: { locale } });

describe('Currículo', () => {
  test('PT tem âncora, todos os empregos, formação e idiomas', async () => {
    const html = await render('pt');
    expect(html).toContain('id="experiencia"');
    for (const job of getContent('pt').resume.jobs) {
      expect(html).toContain(job.company);
      expect(html).toContain(job.period);
    }
    expect(html).toContain('mar/2026');
    expect(html).toContain('Bacharelado em Ciência da Computação');
    expect(html).toContain('Inglês: B2');
  });

  test('PT tem botão de PDF', async () => {
    const html = await render('pt');
    expect(html).toMatch(/href="\/cv\/andrey-castilho-curriculo\.pdf"[^>]*download/);
  });

  test('EN tem âncora em inglês', async () => {
    const html = await render('en');
    expect(html).toContain('id="experience"');
    expect(html).toContain('Senior Backend Engineer');
  });

  test.each(['pt', 'en'] as const)('sem telefone (%s)', async (locale) => {
    expect(await render(locale)).not.toMatch(/9\d{4}-\d{4}/);
  });

  test.each(['pt', 'en'] as const)('currículo sem etiqueta MOCK (%s)', async (locale) => {
    const html = await render(locale);
    expect(html).not.toContain('[MOCK:');
    expect(html).not.toMatch(/<mark class="mock"/);
  });
  test('modelo de trabalho na localização', async () => {
    expect(await render('pt')).toContain('Remoto, híbrido ou presencial');
    expect(await render('en')).toContain('Contractor or full-time');
  });
});
