import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test } from 'vitest';
import AboutView from '../src/views/AboutView.astro';
import { getContent } from '../src/content';
import { SITE } from '../src/config';
import { escapeHtml } from '../src/scripts/markup';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (locale: 'pt' | 'en', props: Record<string, unknown> = {}) =>
  container.renderToString(AboutView, { props: { locale, ...props } });

describe.each(['pt', 'en'] as const)('Sobre (%s)', (locale) => {
  const a = getContent(locale).about;

  test('ordem: abertura → trajetória → como trabalho → fora do código → contato', async () => {
    const html = await render(locale);
    const pos = [
      escapeHtml(a.intro),
      escapeHtml(a.paragraphs[0]),
      escapeHtml(a.paragraphs[3]),
      escapeHtml(a.workLabel),
      escapeHtml(a.outsideLabel),
      escapeHtml(a.contact),
    ].map((s) => html.indexOf(s));
    for (const p of pos) expect(p).toBeGreaterThan(-1);
    expect([...pos].sort((x, y) => x - y)).toEqual(pos);
  });

  test('todos os textos do content aparecem, com a linha do Cruzeiro junto do design', async () => {
    const html = await render(locale);
    for (const p of a.paragraphs) expect(html).toContain(escapeHtml(p));
    for (const w of a.work) {
      expect(html).toContain(escapeHtml(w.title));
      expect(html).toContain(escapeHtml(w.text));
    }
    expect(html).toContain(escapeHtml(a.clubLine!));
    expect(html.indexOf(escapeHtml(a.clubLine!))).toBeGreaterThan(html.indexOf(escapeHtml(a.paragraphs[0])));
    expect(html.indexOf(escapeHtml(a.clubLine!))).toBeLessThan(html.indexOf(escapeHtml(a.paragraphs[1])));
    expect(html).toContain(a.command);
    expect(html).toContain(a.workCommand);
  });

  test('fora do código num painel de terminal com olhos de gato, cada item com nome e detalhe', async () => {
    const html = await render(locale);
    const panel = html.slice(html.indexOf('class="term-panel'), html.indexOf('</section>', html.indexOf('class="term-panel')));
    expect(panel).toContain(a.outsideCommand);
    expect(panel).toContain('cat-eyes');
    expect(panel).toContain('data-reveal');
    for (const o of a.outside) {
      expect(panel).toContain(escapeHtml(o.label));
      expect(panel).toContain(escapeHtml(o.text));
    }
  });

  test('sem contato duplicado no fim: o contato fica só no rodapé, que o menu alcança', async () => {
    const html = await render(locale);
    const main = html.slice(0, html.indexOf('<footer'));
    expect(main).not.toContain(`mailto:${SITE.email}`);
    expect(main).not.toContain(SITE.linkedin);
    expect(main).toContain(escapeHtml(a.contact));
    const footer = html.slice(html.indexOf('<footer'));
    expect(footer).toContain(`mailto:${SITE.email}`);
    expect(footer).toContain(SITE.linkedin);
    expect(footer).toContain(SITE.github);
    expect(footer).toContain(`id="${getContent(locale).footer.contactId}"`);
    expect(html).not.toMatch(/\+55|tel:|9\d{4}-\d{4}/);
  });

  test('sem foto real, o bloco de foto não aparece (nem o placeholder)', async () => {
    const html = await render(locale);
    expect(html).not.toContain('class="photo');
    expect(html).not.toMatch(/about-placeholder|portrait-placeholder/);
  });

  test('passando uma foto, o bloco volta', async () => {
    const html = await render(locale, { photo: '/img/andrey.jpg' });
    expect(html).toMatch(new RegExp(`<img[^>]*class="photo"[^>]*src="/img/andrey.jpg"[^>]*alt="${a.photoAlt}"`));
  });
});
