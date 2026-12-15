import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test } from 'vitest';
import BaseLayout from '../src/layouts/BaseLayout.astro';
import { getContent } from '../src/content';
import { escapeHtml } from '../src/scripts/markup';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (locale: 'pt' | 'en', page: 'home' | 'resume' | 'about') =>
  container.renderToString(BaseLayout, { props: { locale, page }, slots: { default: '<p>x</p>' } });

describe.each(['pt', 'en'] as const)('peças globais da direção 1 (%s)', (locale) => {
  const t = getContent(locale);

  test('marca html.js antes de pintar (o CSS anima só com JS)', async () => {
    const html = await render(locale, 'home');
    expect(html).toMatch(/<script>document\.documentElement\.classList\.add\('js'\)/);
  });

  test('paleta de comandos: <dialog> rotulado, ações do content e botão só com JS', async () => {
    const html = await render(locale, 'about');
    const pal = html.slice(html.indexOf('<dialog'), html.indexOf('</dialog>'));
    expect(pal).toContain(`aria-label="${t.palette.title}"`);
    for (const a of t.palette.actions) expect(pal).toContain(escapeHtml(a.label));
    expect(html).toMatch(new RegExp(`class="kbd js-only"[^>]*aria-label="${t.palette.buttonLabel}"`));
  });

  test('gato andarilho e toast existem e o gato é decorativo', async () => {
    const html = await render(locale, 'home');
    expect(html).toMatch(/class="walker"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="walker"/);
    expect(html).toMatch(/class="toast"[^>]*role="status"/);
  });
});
