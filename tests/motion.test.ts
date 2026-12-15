import { readFileSync } from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, test } from 'vitest';
import HomeView from '../src/views/HomeView.astro';
import CatEyes from '../src/components/CatEyes.astro';
import { getContent } from '../src/content';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

const esc = (s: string) => s.replace(/'/g, '&#39;');

describe('detalhes animados', () => {
  test('o <h1> já tem o título completo sem JavaScript', async () => {
    const html = await container.renderToString(HomeView, { props: { locale: 'en' } });
    const h1 = html.slice(html.indexOf('<h1'), html.indexOf('</h1>'));
    for (const line of getContent('en').hero.titleLines) expect(h1).toContain(esc(line));
  });

  test('a Home inclui os olhos do gato', async () => {
    const html = await container.renderToString(HomeView, { props: { locale: 'pt' } });
    expect(html).toContain('cat-eyes');
  });

  test('os olhos são decorativos para leitores de tela', async () => {
    const html = await container.renderToString(CatEyes);
    expect(html).toMatch(/class="cat-eyes[^"]*"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="cat-eyes/);
  });

  test('movimento reduzido desliga cursor e olhos no CSS', () => {
    const css = readFileSync('src/styles/global.css', 'utf8');
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block.length).toBeGreaterThan(40);
    expect(block).toMatch(/\.cursor/);
    expect(block).toMatch(/\.cat-eyes/);
    expect(block).toMatch(/animation:\s*none/);
  });

  test('o script sai cedo com movimento reduzido', () => {
    const js = readFileSync('src/scripts/motion.ts', 'utf8');
    expect(js).toContain("matchMedia('(prefers-reduced-motion: reduce)')");
  });
});

describe('direção 1: movimento', () => {
  test('olhos: pointermove passa por requestAnimationFrame e piscam a cada 3,8s', () => {
    const js = readFileSync('src/scripts/motion.ts', 'utf8');
    expect(js).toContain('requestAnimationFrame');
    expect(js).toContain('3800');
  });

  test('cada script de interação respeita movimento reduzido', () => {
    for (const f of ['src/scripts/terminal.ts', 'src/scripts/reveal.ts', 'src/scripts/fx.ts']) {
      expect(readFileSync(f, 'utf8'), f).toMatch(/prefers-reduced-motion|prefersReducedMotion/);
    }
  });

  test('componentes animados têm bloco de movimento reduzido no CSS', () => {
    for (const f of ['src/components/home/GitLog.astro', 'src/components/home/StatusLog.astro', 'src/components/home/Terminal.astro', 'src/components/Globals.astro', 'src/components/CommandPalette.astro', 'src/components/home/Hero.astro']) {
      expect(readFileSync(f, 'utf8'), f).toContain('@media (prefers-reduced-motion: reduce)');
    }
  });

  test('a impressão esconde as peças decorativas e interativas', () => {
    const css = readFileSync('src/styles/print.css', 'utf8');
    for (const sel of ['.walker', '.toast', '.palette', '.term', '.js-only']) expect(css).toContain(sel);
  });
});

describe('grafo da experiência: pontos se ligando', () => {
  const src = readFileSync('src/components/home/GitLog.astro', 'utf8');
  const css = src.slice(src.indexOf('<style>'));

  test('o grafo é revelado uma vez pelo IntersectionObserver (data-reveal → .in-view) e cada commit tem sua ordem (--i)', async () => {
    const html = await container.renderToString(HomeView, { props: { locale: 'pt' } });
    expect(html).toMatch(/<ol class="gitlog" data-reveal/);
    const n = getContent('pt').experience.commits.length;
    for (let i = 0; i < n; i++) expect(html).toContain(`--i:${i}`);
  });

  test('estado inicial escondido só com JS e antes de .in-view: pontos (scale 0), linha (scaleY 0) e empresa (opacity 0, deslize)', () => {
    expect(css).toMatch(/html\.js\) \.gitlog:not\(\.in-view\) \.node \{[^}]*transform: scale\(0\)/);
    expect(css).toMatch(/html\.js\) \.gitlog:not\(\.in-view\) \.rail \{[^}]*transform: scaleY\(0\)/);
    expect(css).toMatch(/html\.js\) \.gitlog:not\(\.in-view\) details \{[^}]*opacity: 0;[^}]*transform: translateX/);
  });

  test('estado final (.in-view): pulso âmbar no ponto; só transform e opacity animados', () => {
    expect(css).toMatch(/\.gitlog\.in-view \.node::after \{[^}]*animation: pulse/);
    expect(css).toMatch(/@keyframes pulse \{[^}]*transform[^}]*opacity/);
    const transitions = css.match(/transition:[^;]+;/g) ?? [];
    for (const t of transitions) expect(t).not.toMatch(/\b(top|left|height|width|margin)\b/);
  });

  test('sequência de 1,2 a 1,8s: passo × (commits − 1) + duração do último ponto', () => {
    const step = Number(css.match(/--step:\s*([\d.]+)s/)![1]);
    const dur = Number(css.match(/--dot:\s*([\d.]+)s/)![1]);
    const total = step * (getContent('pt').experience.commits.length - 1) + dur;
    expect(total).toBeGreaterThanOrEqual(1.2);
    expect(total).toBeLessThanOrEqual(1.8);
  });

  test('movimento reduzido: grafo completo e estático', () => {
    const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(rm).toMatch(/\.node::after[^}]*animation: none/);
    expect(rm).toMatch(/details[^{]*\{[^}]*opacity: 1/);
    expect(rm).toMatch(/transform: none/);
  });
});
