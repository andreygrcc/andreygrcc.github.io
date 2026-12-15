import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { getContent } from '../src/content';
import type { Locale } from '../src/i18n/routes';

/** Troca valores por marcadores para comparar só o formato dos dois idiomas. */
function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.length ? [shapeOf(value[0])] : [];
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as object)
        .sort()
        .map((k) => [k, shapeOf((value as Record<string, unknown>)[k])]),
    );
  }
  return typeof value;
}

const locales: Locale[] = ['pt', 'en'];

describe('conteúdo PT/EN', () => {
  test('os dois idiomas têm o mesmo formato', () => {
    expect(shapeOf(getContent('en'))).toEqual(shapeOf(getContent('pt')));
  });

  test('os dois idiomas têm as mesmas quantidades de itens', () => {
    const pt = getContent('pt');
    const en = getContent('en');
    expect(en.resume.jobs.length).toBe(pt.resume.jobs.length);
    expect(en.experience.commits.length).toBe(pt.experience.commits.length);
    expect(en.terminal.commands.length).toBe(pt.terminal.commands.length);
    expect(en.now.lines.length).toBe(pt.now.lines.length);
    expect(en.achievements.items.map((a) => a.id)).toEqual(pt.achievements.items.map((a) => a.id));
    expect(en.highlights.items.length).toBe(pt.highlights.items.length);
    expect(en.companies.items.length).toBe(pt.companies.items.length);
    expect(en.resume.skills.length).toBe(pt.resume.skills.length);
  });

  test.each(locales)('o telefone nunca aparece (%s)', (locale) => {
    expect(JSON.stringify(getContent(locale))).not.toMatch(/\+55|9\d{4}-\d{4}/);
  });

  test('caminhos dos PDFs', () => {
    expect(getContent('pt').resume.pdfPath).toBe('/cv/andrey-castilho-curriculo.pdf');
    expect(getContent('en').resume.pdfPath).toBe('/cv/andrey-castilho-resume.pdf');
  });

  test.each(locales)('experiência começa pela Spread e tem 5 empregos (%s)', (locale) => {
    const { jobs } = getContent(locale).resume;
    expect(jobs[0].company).toContain('Spread');
    expect(jobs).toHaveLength(5);
  });
});

describe('correções factuais aprovadas (rodada 2026-12-14)', () => {
  test('destaque da Spread (v3): "em produção", desenhado do fluxo ao deploy, sem "crédito"', () => {
    const pt = getContent('pt').highlights.items.find((h) => h.text.includes('Spread'))!;
    const en = getContent('en').highlights.items.find((h) => h.text.includes('Spread'))!;
    expect(pt.metric).toBe('Em produção');
    expect(pt.text).toContain('do fluxo ao deploy');
    expect(en.metric).toBe('In production');
    expect(pt.text).not.toMatch(/crédito/);
  });

  test('sem "crédito serverless", "quase sempre" ou "fintechs de crédito" em lugar nenhum', () => {
    const pt = JSON.stringify(getContent('pt'));
    const en = JSON.stringify(getContent('en'));
    expect(pt).not.toMatch(/quase sempre em fintechs|foco recente|crédito serverless|fintechs de crédito|área de crédito/i);
    expect(en).not.toMatch(/mostly in lending|lately focused|serverless lending|lending fintechs|lending partners/i);
  });

  test.each(locales)('home profissional por padrão: sem ex-designer/Publicidade/gatos no que aparece sem interagir (%s)', (locale) => {
    const t = getContent(locale);
    const whoami = t.terminal.commands.find((c) => c.name === t.terminal.bootCommand)!;
    const visible = [t.hero.eyebrow, t.hero.intro, ...t.hero.titleLines, ...t.terminal.boot, ...whoami.lines, ...t.terminal.chips, ...t.now.lines.map((l) => l.text)].join(' ');
    expect(visible).not.toMatch(/designer|Publicidade|Advertising|gato|black cat|Jiji|caf[eé]|coffee|Magic|Cruzeiro/i);
  });

  test.each(locales)('café e cafeterias não aparecem em lugar nenhum (%s)', (locale) => {
    expect(JSON.stringify(getContent(locale))).not.toMatch(/caf[eé]|cafeteria|coffee/i);
  });

  test.each(locales)('os gatos se chamam Jiji e Nori (%s)', (locale) => {
    const t = getContent(locale);
    expect(t.terminal.commands.find((c) => c.achievement === 'cats')!.lines.join(' ')).toMatch(/Jiji.*Nori/);
    expect(t.about.outside.map((o) => `${o.label} ${o.text}`).join(' ')).toMatch(/Jiji.*Nori/);
  });
});

describe('rodada de construção 2: textos v3', () => {
  test('título A nos dois idiomas', () => {
    expect(getContent('pt').hero.titleLines[1]).toBe('Faço sistemas diferentes conversarem.');
    expect(getContent('en').hero.titleLines[1]).toBe('I make different systems talk to each other.');
  });

  test('modelo de trabalho: nada de "só remoto"; híbrido/presencial no PT, contratação no EN (meta e currículo)', () => {
    const pt = getContent('pt');
    const en = getContent('en');
    expect(JSON.stringify(pt)).not.toMatch(/disponível para (trabalho )?remoto|Disponível para trabalho remoto/i);
    expect(pt.meta.description).toMatch(/híbrido ou presencial em BH/);
    expect(pt.resume.location).toMatch(/Remoto, híbrido ou presencial/);
    expect(en.meta.description).toMatch(/contractor or full-time/);
    expect(en.resume.location).toMatch(/Contractor or full-time/);
    expect(pt.terminal.commands.find((c) => c.name === 'whoami')!.lines.join(' ')).toMatch(/remoto, híbrido ou presencial em BH/);
  });

  test.each(locales)('git log legível para RH: sem hash, sem prefixos de commit, 1 ou 2 bullets em todos (%s)', (locale) => {
    for (const c of getContent(locale).experience.commits) {
      expect(c).not.toHaveProperty('hash');
      expect(c.message).not.toMatch(/^(feat|fix|refactor|perf|merge|chore)\b/i);
      expect(c.body?.length ?? 0, c.message).toBeGreaterThanOrEqual(1);
      expect(c.body!.length, c.message).toBeLessThanOrEqual(2);
      expect(c.badge ?? '').not.toMatch(/HEAD|→/);
    }
  });

  test.each(locales)('/sobre: abertura, trajetória, como trabalho (3-4), fora do código com detalhe e contato (%s)', (locale) => {
    const a = getContent(locale).about;
    expect(a.intro).toMatch(/Belo Horizonte/);
    expect(a.paragraphs).toHaveLength(4);
    expect(a.work.length).toBeGreaterThanOrEqual(3);
    expect(a.work.length).toBeLessThanOrEqual(4);
    for (const w of a.work) expect(w.title && w.text).toBeTruthy();
    expect(a.outside).toHaveLength(6);
    for (const o of a.outside) expect(o.label && o.text).toBeTruthy();
    expect(a.contact).toMatch(/B2/);
  });

  test.each(locales)('/sobre: Atlético entre os clubes e a linha do Cruzeiro num campo próprio (%s)', (locale) => {
    const a = getContent(locale).about;
    expect(a.paragraphs[0]).toMatch(/Atlético.*Flamengo.*São Paulo.*Fortaleza/);
    expect(a.clubLine).toMatch(/Cruzeir.*Atlético/);
  });
});

describe('sexta rodada de respostas', () => {
  test('design gráfico não usa "desenhar"; ordem Corpore → MRV', () => {
    const a = getContent('pt').about;
    expect(a.paragraphs[0] + a.clubLine).not.toMatch(/desenh/i);
    expect(a.paragraphs[0].indexOf('Corpore')).toBeLessThan(a.paragraphs[0].indexOf('MRV'));
    expect(getContent('en').about.paragraphs[0].indexOf('Corpore')).toBeLessThan(getContent('en').about.paragraphs[0].indexOf('MRV'));
  });

  test.each(locales)('Assessoria VIP e "o time que eu liderava" na Casar.com (%s)', (locale) => {
    const casar = getContent(locale).resume.jobs[1];
    expect(casar.bullets.join(' ')).toContain('Assessoria VIP');
    expect(casar.bullets.join(' ')).toMatch(/time que eu liderava|team I led/);
    expect(casar.bullets.join(' ')).toMatch(/Terraform/);
  });

  test('fuso só no EN', () => {
    expect(getContent('en').about.contact).toContain('Based in Brazil (UTC−3), comfortable overlapping with US and European hours.');
    expect(JSON.stringify(getContent('pt'))).not.toMatch(/UTC/);
  });

  test.each(locales)('sem Behance (%s)', (locale) => {
    expect(JSON.stringify(getContent(locale))).not.toMatch(/behance/i);
  });
});

describe('textos sobre ele são generalistas (fatos de empresa só na experiência e no currículo)', () => {
  test.each(locales)('hero.intro, /sobre (abertura, trajetória, como trabalho, contato) e whoami sem empresa nem resultado pontual (%s)', (locale) => {
    const t = getContent(locale);
    const a = t.about;
    const whoami = t.terminal.commands.find((c) => c.name === 'whoami')!.lines;
    const text = [t.hero.intro, a.intro, ...a.paragraphs, ...a.work.flatMap((w) => [w.title, w.text]), a.contact, ...whoami].join(' ');
    expect(text).not.toMatch(/Casar|Spread|Onfly|Emcash|Movilway|Assessoria|14s|4 devs|4-dev|duas empresas|two companies|5 locadoras|5 different|MOCK/);
  });

  test('intro do hero (texto do Andrey)', () => {
    expect(getContent('pt').hero.intro).toBe(
      'Há 5 anos construo microsserviços, APIs e integrações em Node.js, NestJS e AWS, passando por viagens corporativas, eventos, telefonia e crédito. Gosto de desenhar a arquitetura e acompanhar a solução até ela rodar em produção.',
    );
    expect(getContent('en').hero.intro).toBe(
      "For 5 years I've been building microservices, APIs and integrations with Node.js, NestJS and AWS, across corporate travel, events, telecom and lending. I like designing the architecture and seeing the solution through to production.",
    );
  });
});

describe('publicação', () => {
  /** Trava: nenhum dado provisório (MOCK) pode ir ao ar. Os números já foram confirmados. */
  test('o content não tem nenhum dado MOCK', () => {
    for (const f of ['src/content/pt.ts', 'src/content/en.ts']) {
      const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
      expect(code).not.toMatch(/MOCK/);
    }
    const count = (s: string) => (s.match(/\[MOCK: [^\]]+\]/g) ?? []).length;
    expect(count(JSON.stringify(getContent('pt')))).toBe(0);
    expect(count(JSON.stringify(getContent('en')))).toBe(0);
  });
});