import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test } from 'vitest';
import HomeView from '../src/views/HomeView.astro';
import CompanyStrip from '../src/components/home/CompanyStrip.astro';
import { getContent } from '../src/content';
import { escapeHtml } from '../src/scripts/markup';
import { slugOf } from '../src/scripts/terminal-core';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const home = (locale: 'pt' | 'en') => container.renderToString(HomeView, { props: { locale } });
const between = (html: string, from: string, to: string) => {
  const i = html.indexOf(from);
  return i < 0 ? '' : html.slice(i, html.indexOf(to, i));
};

/** Recorta o HTML da faixa de empresas. */
const strip = (html: string) => between(html, 'class="companies', '</section>');

describe.each(['pt', 'en'] as const)('Home (%s)', (locale) => {
  const t = getContent(locale);

  test('hero: status, título e intro, sem a caixa 14s → 4s, com o retrato 4:5 (foto real: andrey-retrato.jpg)', async () => {
    const html = await home(locale);
    expect(html).toContain(escapeHtml(t.hero.eyebrow));
    for (const line of t.hero.titleLines) expect(html).toContain(escapeHtml(line));
    expect(html).toContain(escapeHtml(t.hero.intro));
    expect(html).not.toContain('class="proof');
    const hero = between(html, 'class="hero', '</section>');
    expect(hero).toMatch(/<img[^>]*src="\/img\/andrey-retrato\.jpg"/);
    expect(hero).toMatch(new RegExp(`<img[^>]*alt="${escapeHtml(t.hero.photoAlt)}"`));
    expect(hero).toMatch(/<img[^>]*width="400"[^>]*height="500"/);
  });

  test('terminal fora do hero: num <dialog>, aberto por um botão "modo dev" só com JS', async () => {
    const html = await home(locale);
    const hero = between(html, 'class="text', '</figure>');
    expect(hero).not.toContain('class="term"');
    expect(html).toMatch(/<dialog class="term-dialog"[^>]*aria-label="[^"]+"/);
    expect(between(html, '<dialog class="term-dialog"', '</dialog>')).toContain('class="term"');
    const btn = html.match(/<button[^>]*data-open-terminal[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
    expect(btn).toMatch(/class="[^"]*js-only/);
    expect(btn).toContain(escapeHtml(t.hero.devMode));
    expect(between(html, '<dialog class="term-dialog"', '</dialog>')).toMatch(/<button[^>]*class="term-close"[^>]*aria-label="[^"]+"/);
  });

  test('a paleta (Ctrl+K) tem a ação de abrir o modo dev', async () => {
    const html = await home(locale);
    expect(html).toMatch(/data-action="terminal"/);
  });

  test('CTA principal baixa o PDF do idioma; o secundário vai para o git log', async () => {
    const html = await home(locale);
    expect(html).toMatch(new RegExp(`<a[^>]*class="btn btn-primary"[^>]*href="${t.resume.pdfPath}"[^>]*download`));
    expect(html).toContain(`href="#${t.experience.id}"`);
    expect(html).toContain(`id="${t.experience.id}"`);
  });

  test('terminal: log acessível, whoami já renderizado (sem JS), dados e chips', async () => {
    const html = await home(locale);
    const term = between(html, 'class="term"', '</dialog>');
    expect(term).toMatch(/role="log"/);
    expect(term).toMatch(/aria-live="polite"/);
    expect(term).toContain(escapeHtml(t.terminal.windowTitle));
    expect(term).toContain('Andrey Castilho · ');
    expect(term).toMatch(/<script type="application\/json" id="term-data">/);
    expect(term).toContain(`aria-label="${t.terminal.inputLabel}"`);
    for (const chip of t.terminal.chips) expect(term).toContain(`data-cmd="${chip}"`);
    expect(term).toContain('cat-eyes');
    expect(term).toContain(t.achievements.progress.replace('{n}', '0').replace('{total}', String(t.achievements.items.length)));
  });

  test('experiência no estilo GitHub, legível para RH: empresa em destaque, cargo, período, resumo e bullets, sem hash', async () => {
    const html = await home(locale);
    const log = between(html, `id="${t.experience.id}"`, '</section>');
    expect(log).toContain(escapeHtml(t.experience.command));
    expect(log.match(/<details/g)).toHaveLength(t.experience.commits.length);
    expect(log.match(/<details open/g)).toHaveLength(t.experience.commits.length);
    expect(log).not.toContain('class="hash');
    expect(log).not.toMatch(/\b(feat|refactor|perf|merge):/);
    for (const c of t.experience.commits) {
      expect(log).toContain(escapeHtml(c.message));
      expect(log).toContain(escapeHtml(c.refs));
      for (const b of c.body!) expect(log).toContain(escapeHtml(b));
    }
    for (const job of t.resume.jobs) {
      expect(log).toMatch(new RegExp(`<strong class="company"[^>]*>${escapeHtml(job.company).replace('.', '\\.')}</strong>`));
      expect(log).toContain(escapeHtml(job.period));
    }
    expect(log.match(/class="commit design/g)).toHaveLength(t.experience.commits.filter((c) => c.branch === 'design').length);
  });

  test('terminal compacto: a dica vem no HTML e as linhas de boot são marcadas', async () => {
    const term = between(await home(locale), 'class="term"', '</dialog>');
    expect(term.match(/class="boot"/g)).toHaveLength(t.terminal.boot.length);
    expect(term).toMatch(/class="hint js-only"/);
  });

  test('nada pessoal do /sobre na home (Cruzeiro, clubes)', async () => {
    const text = (await home(locale)).replace(/<script[\s\S]*?<\/script>/g, '');
    expect(text).not.toMatch(/Cruzeir|Flamengo|Atlético/);
  });

  test('agora como tail -f status.log, com as linhas do content', async () => {
    const html = await home(locale);
    const now = between(html, 'class="status-log', '</section>');
    expect(html).toContain(t.now.command);
    for (const l of t.now.lines) {
      expect(now).toContain(escapeHtml(l.text));
      expect(now).toContain(`${t.now.updated} ${l.time}`);
      expect(now).toContain(`>${l.level}<`);
    }
  });

  test('empresas e nada de telefone', async () => {
    const html = await home(locale);
    for (const job of t.resume.jobs) expect(html).toContain(slugOf(job.company) === 'casar' ? 'Casar.com' : job.company.split(' ')[0]);
    expect(html).not.toMatch(/\+55|9\d{4}-\d{4}/);
  });
});

describe('Home: faixa de empresas', () => {
  test('empresas sem logo aparecem como texto, sem <img> quebrado', async () => {
    const s = strip(await home('pt'));
    expect(s).toContain('Onfly');
    expect(s).not.toContain('<img');
  });

  test('empresa com logo renderiza a imagem com alt', async () => {
    const html = await container.renderToString(CompanyStrip, {
      props: { label: 'x', items: [{ name: 'X', logo: '/logos/x.svg' }] },
    });
    expect(html).toMatch(/<img[^>]*src="\/logos\/x\.svg"[^>]*alt="X"|<img[^>]*alt="X"[^>]*src="\/logos\/x\.svg"/);
  });
});
