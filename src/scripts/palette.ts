/**
 * Paleta de comandos (Ctrl/⌘ K). <dialog> nativo: Esc fecha, o foco volta para onde estava.
 * Setas escolhem, Enter executa, clique fora fecha.
 */
import { download, toast, walkCat } from './fx';

export function initPalette(): void {
  const dlg = document.querySelector<HTMLDialogElement>('dialog.palette');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const input = dlg.querySelector('input')!;
  const empty = dlg.querySelector<HTMLElement>('.pal-empty')!;
  const items = [...dlg.querySelectorAll<HTMLLIElement>('li[role="option"]')];
  const hasTerminal = !!document.querySelector('.term');
  let shown = items;
  let sel = 0;
  let opener: HTMLElement | null = null;

  const render = () => {
    items.forEach((li) => {
      li.hidden = !shown.includes(li);
      li.setAttribute('aria-selected', String(shown[sel] === li));
    });
    empty.hidden = shown.length > 0;
    const cur = shown[sel];
    if (cur) {
      input.setAttribute('aria-activedescendant', cur.id);
      cur.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const filter = () => {
    const q = input.value.trim().toLowerCase();
    shown = items.filter((li) => (li.textContent ?? '').toLowerCase().includes(q));
    sel = 0;
    render();
  };
  const open = () => {
    opener = document.activeElement as HTMLElement | null;
    input.value = '';
    filter();
    dlg.showModal();
    input.focus();
  };
  const close = () => dlg.open && dlg.close();
  dlg.addEventListener('close', () => opener?.focus?.());

  const runAction = (li: HTMLLIElement) => {
    const id = li.dataset.action!;
    const href = li.dataset.href ?? '';
    close();
    if (id === 'pdf') download(href);
    else if (id === 'email') {
      const email = dlg.dataset.email!;
      navigator.clipboard?.writeText(email).then(
        () => toast(dlg.dataset.copied!, email),
        () => (location.href = href),
      ) ?? (location.href = href);
    } else if (id === 'linkedin' || id === 'github') window.open(href, '_blank', 'noopener');
    else if (id === 'terminal') {
      // na home abre o modo dev; nas outras páginas vai para /#dev, que abre ao carregar
      if (hasTerminal) window.dispatchEvent(new Event('term:open'));
      else location.href = href;
    } else if (id === 'cats') {
      if (hasTerminal) window.dispatchEvent(new CustomEvent('term:action', { detail: 'cats' }));
      else walkCat();
    } else if (id === 'experience') {
      const target = document.getElementById(href.split('#')[1] ?? '');
      if (target && location.pathname === href.split('#')[0]) {
        target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        target.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
      } else location.href = href;
    } else location.href = href;
  };

  input.addEventListener('input', filter);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      sel = Math.min(shown.length - 1, sel + 1);
      render();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      sel = Math.max(0, sel - 1);
      render();
    } else if (e.key === 'Enter' && shown[sel]) {
      e.preventDefault();
      runAction(shown[sel]);
    }
  });
  dlg.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>('li[role="option"]');
    if (li) runAction(li);
    else if (e.target === dlg) close(); // clique no fundo
  });
  document.querySelectorAll<HTMLButtonElement>('[data-open-palette]').forEach((b) => b.addEventListener('click', open));
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dlg.open) close();
      else open();
    }
  });
}
