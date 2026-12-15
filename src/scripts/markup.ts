/**
 * Marcação mínima dos textos do terminal (ver TermCommand em src/content/types.ts).
 * O texto é escapado antes, então o content nunca injeta HTML.
 */
export type LinkMap = Record<string, { href: string; download?: boolean; external?: boolean }>;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESC[c]);
}

/**
 * [MOCK: valor] → o valor com a etiqueta "MOCK" visível (no site e no PDF),
 * para um número provisório nunca ser enviado por engano. Recebe HTML já escapado.
 */
export function renderMocks(html: string): string {
  return html.replace(
    /\[MOCK: ([^\]]+)\]/g,
    (_, value: string) => `<mark class="mock" title="MOCK: substituir por dado real"><span class="mock-tag">MOCK</span> ${value}</mark>`,
  );
}

/** Texto puro do content para HTML: escapa e marca os MOCKs. */
export function renderText(src: string): string {
  return renderMocks(escapeHtml(src));
}

export function renderMarkup(src: string, links: LinkMap): string {
  return renderText(src)
    .replace(/\[(acc|dim|ok)\]([\s\S]*?)\[\/\]/g, (_, cls: string, text: string) => `<span class="t-${cls}">${text}</span>`)
    .replace(/\[link:(\w+)\]([\s\S]*?)\[\/\]/g, (_, key: string, text: string) => {
      const l = links[key];
      if (!l) return text;
      const attrs = (l.download ? ' download' : '') + (l.external ? ' rel="noopener" target="_blank"' : '');
      return `<a href="${escapeHtml(l.href)}"${attrs}>${text}</a>`;
    });
}
