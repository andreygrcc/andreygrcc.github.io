/** Efeitos compartilhados: gato andarilho, toast e download. */
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Faz o gato atravessar a tela. Devolve false quando o movimento está reduzido (ele não anda). */
export function walkCat(): boolean {
  const w = document.querySelector<SVGElement>('.walker');
  if (!w || prefersReducedMotion()) return false;
  w.classList.remove('go');
  void w.getBoundingClientRect(); // reinicia a animação
  w.classList.add('go');
  w.addEventListener('animationend', (e) => { if (e.target === w) w.classList.remove('go'); }, { once: false });
  return true;
}

let toastTimer = 0;
export function toast(title: string, sub = ''): void {
  const el = document.querySelector<HTMLElement>('.toast');
  if (!el) return;
  el.querySelector('.toast-title')!.textContent = title;
  el.querySelector('.toast-sub')!.textContent = sub;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('show'));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 2800);
}

export function download(href: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = '';
  document.body.append(a);
  a.click();
  a.remove();
}
