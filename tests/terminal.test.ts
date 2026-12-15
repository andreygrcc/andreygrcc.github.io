import { describe, expect, test } from 'vitest';
import { escapeHtml, renderMarkup, type LinkMap } from '../src/scripts/markup';
import { buildTerminal, complete, findCommand, normalize, notFoundHtml, slugOf } from '../src/scripts/terminal-core';
import { createProgress, saveUnlock } from '../src/scripts/achievements';
import { getContent } from '../src/content';
import type { Locale } from '../src/i18n/routes';

const links: LinkMap = {
  pdf: { href: '/cv/x.pdf', download: true },
  email: { href: 'mailto:a@b.c' },
  linkedin: { href: 'https://linkedin', external: true },
};

describe('renderMarkup', () => {
  test('escapa HTML antes de aplicar a marcação', () => {
    expect(renderMarkup('<script>&"', links)).toBe('&lt;script&gt;&amp;&quot;');
  });
  test('acc, dim e ok viram spans', () => {
    expect(renderMarkup('[acc]a[/] [dim]b[/] [ok]c[/]', links)).toBe(
      '<span class="t-acc">a</span> <span class="t-dim">b</span> <span class="t-ok">c</span>',
    );
  });
  test('[ ok ] com espaços é texto, não marcação', () => {
    expect(renderMarkup('[ ok ] boot', links)).toBe('[ ok ] boot');
  });
  test('links usam o mapa; download e externo ganham atributos', () => {
    expect(renderMarkup('[link:pdf]PDF[/]', links)).toBe('<a href="/cv/x.pdf" download>PDF</a>');
    expect(renderMarkup('[link:linkedin]in[/]', links)).toBe('<a href="https://linkedin" rel="noopener" target="_blank">in</a>');
  });
  test('[MOCK: valor] vira o valor com etiqueta MOCK visível', () => {
    expect(renderMarkup('com [MOCK: 3] parceiros', links)).toBe(
      'com <mark class="mock" title="MOCK: substituir por dado real"><span class="mock-tag">MOCK</span> 3</mark> parceiros',
    );
  });
  test('link desconhecido vira só o texto', () => {
    expect(renderMarkup('[link:nada]x[/]', links)).toBe('x');
  });
});

describe('utilitários', () => {
  test('normalize: minúsculas, sem espaços extras', () => {
    expect(normalize('  CAT   Onfly ')).toBe('cat onfly');
  });
  test('slug das empresas', () => {
    expect(['Spread Tecnologia', 'Casar.com', 'Emcash', 'Onfly', 'Movilway'].map(slugOf)).toEqual([
      'spread', 'casar', 'emcash', 'onfly', 'movilway',
    ]);
  });
  test('complete sugere o primeiro nome que começa com o prefixo', () => {
    expect(complete(['help', 'whoami', 'gatos'], 'wh')).toBe('whoami');
    expect(complete(['help'], 'help')).toBeUndefined();
    expect(complete(['help'], '')).toBeUndefined();
  });
});

describe.each(['pt', 'en'] as Locale[])('terminal (%s)', (locale) => {
  const t = getContent(locale);
  const data = buildTerminal(t, locale);

  test('todo chip roda um comando conhecido', () => {
    for (const chip of t.terminal.chips) expect(findCommand(data, chip), chip).toBeDefined();
  });

  test('cada empresa tem um comando cat <slug> com período e 1º bullet', () => {
    for (const job of t.resume.jobs) {
      const cmd = findCommand(data, `cat ${slugOf(job.company)}`)!;
      expect(cmd).toBeDefined();
      const out = cmd.html.join('\n');
      expect(out).toContain(job.period);
      expect(out).toContain(escapeHtml(job.bullets[0].slice(0, 30)));
    }
  });

  test('ls de experiência lista os 5 slugs', () => {
    const ls = data.commands.find((c) => c.achievement === 'ls')!;
    const out = ls.html.join('\n');
    for (const job of t.resume.jobs) expect(out).toContain(`${slugOf(job.company)}/`);
  });

  test('destaques mostram as métricas do content', () => {
    const out = data.commands.flatMap((c) => c.html).join('\n');
    for (const h of t.highlights.items) expect(out).toContain(escapeHtml(h.metric));
  });

  test('as conquistas do terminal são alcançáveis por comandos; a do Jiji vem do minijogo', () => {
    const ids = new Set(data.commands.map((c) => c.achievement).filter(Boolean));
    for (const a of t.achievements.items.filter((i) => i.id !== 'jiji')) expect(ids.has(a.id), a.id).toBe(true);
    expect(ids.has('jiji')).toBe(false);
    expect(t.achievements.items).toHaveLength(7);
  });

  test('o único easter egg pessoal é o dos gatos: sem café nem magic', () => {
    expect(data.names.some((n) => /caf|coffee|magic/.test(n))).toBe(false);
    expect(JSON.stringify(data)).not.toMatch(/caf[eé]|cafeteria|coffee/i);
  });

  test('ler uma empresa e os destaques também dá conquista', () => {
    expect(findCommand(data, `cat ${slugOf(t.resume.jobs[0].company)}`)?.achievement).toBe('company');
    expect(data.commands.find((c) => c.html.join('').includes(escapeHtml(t.highlights.items[0].metric)))?.achievement).toBe('highlights');
  });

  test('{email} vira o e-mail e links saem renderizados', () => {
    const out = data.commands.flatMap((c) => c.html).join('\n');
    expect(out).toContain('mailto:contato@andreycastilho.dev');
    expect(out).toContain(`href="${t.resume.pdfPath}" download`);
    expect(out).not.toMatch(/\{email\}|\[link:/);
  });

  test('comando desconhecido é escapado na mensagem', () => {
    expect(notFoundHtml(data, '<b>x</b>')).toContain('&lt;b&gt;x&lt;/b&gt;');
  });

  test('nomes únicos e o telefone nunca aparece', () => {
    expect(new Set(data.names).size).toBe(data.names.length);
    expect(JSON.stringify(data)).not.toMatch(/\+55|9\d{4}-\d{4}/);
  });

  test('chips v3: nenhum chip repete o que a home já mostra (destaques, onfly)', () => {
    expect(t.terminal.chips.some((c) => /destaques|highlights|onfly/.test(c))).toBe(false);
  });

  test('boot, whoami e dica existem', () => {
    expect(data.boot).toHaveLength(3);
    expect(findCommand(data, data.bootCommand)).toBeDefined();
    expect(data.hint).toContain('help');
  });
});

describe('progresso das conquistas', () => {
  test('conta cada conquista uma vez e avisa quando zera', () => {
    const p = createProgress(['a', 'b']);
    expect(p.unlock('a')).toEqual({ isNew: true, count: 1, total: 2, done: false });
    expect(p.unlock('a').isNew).toBe(false);
    expect(p.unlock('b')).toEqual({ isNew: true, count: 2, total: 2, done: true });
  });
  test('restaura o que já estava salvo, ignorando ids desconhecidos', () => {
    const p = createProgress(['a', 'b'], ['b', 'zzz']);
    expect(p.count()).toBe(1);
    expect(p.has('b')).toBe(true);
    expect(p.list()).toEqual(['b']);
  });
});

describe('conquista gravada fora do terminal', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  test('grava uma vez e preserva as outras', () => {
    const s = mem();
    s.setItem('andrey.dev:achievements', JSON.stringify(['help']));
    expect(saveUnlock('jiji', s)).toBe(true);
    expect(JSON.parse(s.getItem('andrey.dev:achievements')!)).toEqual(['help', 'jiji']);
    expect(saveUnlock('jiji', s)).toBe(false);
  });
  test('armazenamento corrompido não quebra', () => {
    const s = mem();
    s.setItem('andrey.dev:achievements', '{oops');
    expect(saveUnlock('jiji', s)).toBe(false);
  });
});
