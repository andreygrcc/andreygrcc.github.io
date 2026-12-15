/**
 * Marca com .in-view os blocos [data-reveal] quando entram na tela (o CSS faz a animação).
 * Com movimento reduzido ou sem IntersectionObserver, marca tudo na hora.
 */
export function initReveal(): void {
  const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    els.forEach((el) => el.classList.add('in-view'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in-view');
        io.unobserve(e.target);
      }
    },
    { threshold: 0.2 },
  );
  els.forEach((el) => io.observe(el));
}
