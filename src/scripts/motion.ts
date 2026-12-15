/**
 * Olhos do gato: piscam a cada 3,8s e seguem o ponteiro de leve (um cálculo por quadro, via rAF).
 * Sem efeito quando o sistema pede movimento reduzido.
 */
const BLINK_EVERY = 3800;

export function initCatEyes(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const all = [...document.querySelectorAll<HTMLElement>('.cat-eyes')];
  if (!all.length || document.documentElement.dataset.eyes) return; // um só init por página
  document.documentElement.dataset.eyes = '1';

  window.setInterval(() => {
    all.forEach((eyes) => {
      eyes.classList.add('blink');
      window.setTimeout(() => eyes.classList.remove('blink'), 140);
    });
  }, BLINK_EVERY);

  if (!window.matchMedia('(pointer: fine)').matches) return;
  let pending = false;
  let x = 0;
  let y = 0;
  const look = () => {
    pending = false;
    all.forEach((eyes) => {
      const r = eyes.getBoundingClientRect();
      const dx = x - (r.left + r.width / 2);
      const dy = y - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      eyes.style.setProperty('--look-x', `${((dx / d) * 2).toFixed(2)}px`);
      eyes.style.setProperty('--look-y', `${((dy / d) * 2).toFixed(2)}px`);
    });
  };
  window.addEventListener(
    'pointermove',
    (e) => {
      x = e.clientX;
      y = e.clientY;
      if (!pending) {
        pending = true;
        requestAnimationFrame(look);
      }
    },
    { passive: true },
  );
}
