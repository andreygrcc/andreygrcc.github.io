import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test } from 'vitest';
import BaseLayout from '../src/layouts/BaseLayout.astro';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (props: Record<string, unknown>) =>
  container.renderToString(BaseLayout, { props, slots: { default: '<p>conteúdo</p>' } });

describe('BaseLayout', () => {
  test('página de currículo em PT', async () => {
    const html = await render({ locale: 'pt', page: 'resume' });
    expect(html).toContain('<html lang="pt-BR"');
    expect(html).toMatch(/hreflang="en"[^>]*href="https:\/\/andreycastilho\.dev\/en\/resume\/"|href="https:\/\/andreycastilho\.dev\/en\/resume\/"[^>]*hreflang="en"/);
    expect(html).toMatch(/hreflang="pt-BR"[^>]*href="https:\/\/andreycastilho\.dev\/curriculo\/"|href="https:\/\/andreycastilho\.dev\/curriculo\/"[^>]*hreflang="pt-BR"/);
    expect(html).toContain('andrey.dev');
    expect(html).toContain('mailto:contato@andreycastilho.dev');
    expect(html).not.toMatch(/9\d{4}-\d{4}/);
    expect(html).toContain('<p>conteúdo</p>');
  });

  test('seletor de idioma leva à página equivalente, não à home', async () => {
    const html = await render({ locale: 'pt', page: 'resume' });
    expect(html).toMatch(/<a[^>]*class="lang-switch"[^>]*href="\/en\/resume\/"|<a[^>]*href="\/en\/resume\/"[^>]*class="lang-switch"/);
  });

  test('página sobre em EN', async () => {
    const html = await render({ locale: 'en', page: 'about' });
    expect(html).toContain('<html lang="en"');
    expect(html).toMatch(/<a[^>]*class="lang-switch"[^>]*href="\/sobre\/"|<a[^>]*href="\/sobre\/"[^>]*class="lang-switch"/);
  });

  test('menu tem "/contato" (âncora para o contato do rodapé), em PT e EN', async () => {
    const pt = await render({ locale: 'pt', page: 'home' });
    expect(pt).toMatch(/<a[^>]*href="#contato"[^>]*>\s*<span[^>]*>\/<\/span>contato/);
    expect(pt).toContain('id="contato"');
    const en = await render({ locale: 'en', page: 'home' });
    expect(en).toMatch(/<a[^>]*href="#contact"[^>]*>\s*<span[^>]*>\/<\/span>contact/);
    expect(en).toContain('id="contact"');
  });

  test('link da página atual marcado com aria-current', async () => {
    const html = await render({ locale: 'en', page: 'about' });
    expect(html).toMatch(/<a[^>]*href="\/en\/about\/"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/en\/about\/"/);
  });
});
