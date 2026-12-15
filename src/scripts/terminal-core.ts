/**
 * Tabela de comandos do terminal, montada no build a partir do content.
 * O resultado (TerminalData) vai serializado para a página; o script do navegador só consulta.
 */
import { SITE } from '../config';
import type { SiteContent, TermCommand } from '../content/types';
import { pathFor, type Locale } from '../i18n/routes';
import { escapeHtml, renderMarkup, type LinkMap } from './markup';

export interface ResolvedCommand {
  name: string;
  html: string[];
  achievement?: string;
  action?: TermCommand['action'];
}

export interface TerminalData {
  prompt: string;
  boot: string[];
  bootCommand: string;
  hint: string;
  notFound: string;
  walkLine: string;
  commands: ResolvedCommand[];
  /** Para o autocomplete, na ordem em que aparecem. */
  names: string[];
  achievements: { unlocked: string; progress: string; done: string; items: { id: string; name: string }[] };
  pdf: string;
}

export const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** "Spread Tecnologia" → "spread", "Casar.com" → "casar". */
export const slugOf = (company: string) => company.toLowerCase().split(/[\s.]/)[0];

export function complete(names: string[], prefix: string): string | undefined {
  const p = normalize(prefix);
  if (!p) return undefined;
  return names.find((n) => n.startsWith(p) && n !== p);
}

export function linksFor(t: SiteContent, locale: Locale): LinkMap {
  return {
    pdf: { href: t.resume.pdfPath, download: true },
    email: { href: `mailto:${SITE.email}` },
    linkedin: { href: SITE.linkedin, external: true },
    github: { href: SITE.github, external: true },
    resume: { href: pathFor('resume', locale) },
  };
}

const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));

export function buildTerminal(t: SiteContent, locale: Locale): TerminalData {
  const links = linksFor(t, locale);
  const md = (s: string) => renderMarkup(fill(s, { email: SITE.email }), links);
  const T = t.terminal;
  const jobs = t.resume.jobs.map((j) => ({ slug: slugOf(j.company), company: j.company, period: j.period, bullet: j.bullets[0] }));
  const pad = Math.max(...jobs.map((j) => j.period.length)) + 2;

  const expand = (line: string): string[] => {
    if (line === '{jobs}') return jobs.map((j) => fill(T.jobLine, { period: j.period.padEnd(pad), slug: j.slug }));
    if (line === '{highlights}') return t.highlights.items.map((h) => fill(T.highlightLine, { metric: h.metric, text: h.text }));
    return [line];
  };

  const commands: ResolvedCommand[] = T.commands.map((c) => ({
    name: normalize(c.name),
    html: c.lines.flatMap(expand).map(md),
    achievement: c.achievement,
    action: c.action,
  }));
  for (const j of jobs) {
    commands.push({
      name: normalize(fill(T.company.command, { slug: j.slug })),
      achievement: T.company.achievement,
      // Os valores entram antes da marcação, para serem escapados junto.
      html: T.company.lines.map((l) => md(fill(l, { company: j.company, period: j.period, bullet: j.bullet, slug: j.slug }))),
    });
  }

  const names = [...new Set(commands.map((c) => c.name))];
  return {
    prompt: T.prompt,
    boot: T.boot.map(md),
    bootCommand: normalize(T.bootCommand),
    hint: md(T.hint),
    notFound: md(T.notFound),
    walkLine: md(T.walkLine),
    commands,
    names,
    achievements: t.achievements,
    pdf: t.resume.pdfPath,
  };
}

export function findCommand(data: TerminalData, input: string): ResolvedCommand | undefined {
  const n = normalize(input);
  return data.commands.find((c) => c.name === n);
}

export function notFoundHtml(data: TerminalData, input: string): string {
  return data.notFound.replace('{cmd}', escapeHtml(input.trim()));
}
