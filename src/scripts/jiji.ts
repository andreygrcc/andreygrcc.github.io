/**
 * Porta de entrada do minijogo do Jiji: escuta o código Konami e os 5 toques no logo.
 * O jogo em si (jiji-game) só é baixado quando alguém pede.
 */
import { createKonami, createTapCounter } from './jiji-core';

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

export function initJiji(): void {
  const dlg = document.querySelector<HTMLDialogElement>('dialog.jiji-dialog');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  let loading = false;
  const open = async () => {
    if (loading || dlg.open) return;
    // outro diálogo aberto (terminal, paleta)? o código não abre o jogo por cima
    if (document.querySelector('dialog[open]')) return;
    loading = true;
    try {
      const mod = await import('./jiji-game');
      mod.openGame(dlg);
    } finally {
      loading = false;
    }
  };

  const konami = createKonami();
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (konami.push(e.key)) void open();
  });

  // 5 toques seguidos no desenho do gato do logo. Cada toque espera um instante antes de seguir o link.
  const brand = document.querySelector<HTMLAnchorElement>('.site-header .brand');
  const mark = brand?.querySelector('.mark');
  if (brand && mark) {
    const taps = createTapCounter(5, 500);
    let timer = 0;
    mark.addEventListener('click', (e) => {
      e.preventDefault();
      window.clearTimeout(timer);
      if (taps.tap(performance.now())) return void open();
      timer = window.setTimeout(() => {
        if (location.pathname === new URL(brand.href).pathname) return; // já está na página do logo
        location.assign(brand.href);
      }, 520);
    });
  }
}
