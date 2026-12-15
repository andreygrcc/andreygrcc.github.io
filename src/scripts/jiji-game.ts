/**
 * Minijogo do Jiji: desenho em canvas (pixel art, 160×224 lógicos), entrada e ciclo da rodada.
 * Carregado por import dinâmico quando o jogo abre. A lógica fica em jiji-core.ts.
 */
import { saveUnlock } from './achievements';
import { prefersReducedMotion } from './fx';
import { BUG_H, BUG_W, GROUND, H, JIJI_H, JIJI_W, ROUND_MS, W, createGame, scoreOf, step, type Game, type PowerKind } from './jiji-core';

const BEST_KEY = 'andrey.dev:jiji-best';
const C = {
  bg: '#0b0b0d', dots: '#1a1a1f', floor: '#1e1e22', edge: '#3a3a42', cat: '#050506', amber: '#f5c542',
  nose: '#e8a0a8', bug: '#ff6b6b', bugLeg: '#ffb4b4', bugBelly: '#b53a3a', spark: '#f5c542',
};

type Panel = 'motion' | 'intro' | 'pause' | 'end';
interface Spark { x: number; y: number; life: number; vx: number; vy: number }

let wired: HTMLDialogElement | null = null;
let api: { open: () => void } | null = null;

export function openGame(dlg: HTMLDialogElement): void {
  if (wired !== dlg) {
    api = wire(dlg);
    wired = dlg;
  }
  api!.open();
}

function wire(dlg: HTMLDialogElement) {
  const canvas = dlg.querySelector<HTMLCanvasElement>('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const live = dlg.querySelector<HTMLElement>('[data-live]')!;
  const hudScore = dlg.querySelector<HTMLElement>('[data-hud="score"]')!;
  const hudTime = dlg.querySelector<HTMLElement>('[data-hud="time"]')!;
  const panels = Object.fromEntries(
    (['motion', 'intro', 'pause', 'end'] as Panel[]).map((p) => [p, dlg.querySelector<HTMLElement>(`[data-panel="${p}"]`)!]),
  ) as Record<Panel, HTMLElement>;
  const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

  let g: Game = createGame();
  let state: 'idle' | 'playing' | 'paused' | 'over' = 'idle';
  let raf = 0;
  let last = 0;
  let opener: HTMLElement | null = null;
  let sparks: Spark[] = [];
  let flash = 0; // ms restantes do aviso de incidente na linha de produção
  let miauFlash = 0; // ms restantes do flash quando o miado destrói os bugs
  let frameT = 0;
  const keys = { left: false, right: false };
  const pointers = new Map<number, number>(); // id -> -1 | 1
  let facing = 0;

  const show = (p: Panel | null) => {
    for (const k of Object.keys(panels) as Panel[]) panels[k].hidden = k !== p;
    if (p) panels[p].querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  };

  // ---- desenho (tudo em retângulos: pixel art sem imagens)
  const r = (c: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const drawCat = (x: number, y: number, frame: number, look: number) => {
    // cauda (balança entre dois quadros)
    const ty = frame ? 7 : 9;
    r(C.edge, x + 14, y + ty, 2, 6); r(C.cat, x + 14, y + ty + 1, 1, 5);
    // corpo e cabeça com contorno cinza (o preto some no fundo escuro)
    r(C.edge, x + 2, y + 9, 12, 5); r(C.cat, x + 3, y + 10, 10, 4);
    r(C.edge, x + 1, y + 2, 14, 9); r(C.cat, x + 2, y + 3, 12, 7);
    r(C.edge, x + 1, y, 3, 3); r(C.edge, x + 12, y, 3, 3); // orelhas
    r(C.cat, x + 2, y + 1, 1, 2); r(C.cat, x + 13, y + 1, 1, 2);
    r(C.edge, x + 3, y + 13, 3, 1); r(C.edge, x + 10, y + 13, 3, 1); // patas
    // olhos âmbar com pupila em fenda; olham para onde o Jiji anda
    r(C.amber, x + 3 + look, y + 5, 3, 3); r(C.amber, x + 10 + look, y + 5, 3, 3);
    r(C.cat, x + 4 + look, y + 5, 1, 3); r(C.cat, x + 11 + look, y + 5, 1, 3);
    r(C.nose, x + 7 + look, y + 8, 2, 1);
  };
  const drawBug = (x: number, y: number, frame: number) => {
    r(C.bugLeg, x + 1, y + (frame ? 3 : 4), 1, 2); r(C.bugLeg, x + 7, y + (frame ? 4 : 3), 1, 2);
    r(C.bugLeg, x + 0, y + (frame ? 5 : 6), 1, 2); r(C.bugLeg, x + 8, y + (frame ? 6 : 5), 1, 2);
    r(C.bug, x + 2, y + 2, 5, 5); r(C.bug, x + 3, y + 1, 3, 1);
    r(C.bugBelly, x + 3, y + 5, 3, 2); r(C.bug, x + 3, y, 1, 1); r(C.bug, x + 5, y, 1, 1);
    r(C.bg, x + 3, y + 3, 1, 1); r(C.bg, x + 5, y + 3, 1, 1);
  };
  const draw = () => {
    r(C.bg, 0, 0, W, H);
    for (let y = 8; y < GROUND; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < W; x += 16) r(C.dots, x, y, 1, 1);
    // produção: chão com linha âmbar tracejada (pisca em vermelho quando um bug chega)
    r(C.floor, 0, GROUND, W, H - GROUND);
    for (let x = 0; x < W; x += 6) r(flash > 0 ? C.bug : C.amber, x, GROUND, 4, 1);
    for (const b of g.bugs) drawBug(b.x, b.y, Math.floor((b.y + frameT) / 6) % 2);
    for (const p of g.powerups) drawPower(p.x, p.y, p.kind);
    const legFrame = Math.floor(frameT / 250) % 2;
    if (g.effects.clone > 0) drawCat(W - JIJI_W - g.jiji.x, GROUND - JIJI_H, legFrame, -facing);
    if (g.effects.nori > 0) drawCat(g.noriX, GROUND - JIJI_H, legFrame, 0);
    drawCat(g.jiji.x, GROUND - JIJI_H, legFrame, facing);
    for (const s of sparks) r(C.spark, s.x, s.y, 1, 1);
    // legenda dos efeitos ativos (canto de cima)
    ctx.font = '8px monospace';
    ctx.fillStyle = C.amber;
    let ly = 10;
    if (g.effects.clone > 0) { ctx.fillText(`CLONE ${Math.ceil(g.effects.clone / 1000)}s`, 4, ly); ly += 9; }
    if (g.effects.nori > 0) { ctx.fillText(`NORI ${Math.ceil(g.effects.nori / 1000)}s`, 4, ly); }
    // miado: flash branco curto
    if (miauFlash > 0) {
      ctx.globalAlpha = Math.min(1, miauFlash / 350) * 0.6;
      r('#ffffff', 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  };
  const drawPower = (x: number, y: number, kind: PowerKind) => {
    const c = kind === 'miado' ? '#ffffff' : kind === 'clone' ? C.amber : '#7fd3ff';
    r(c, x, y, BUG_W, BUG_H);
    r(C.bg, x + 3, y + 3, 3, 2);
  };

  // ---- ciclo
  const updateHud = () => {
    hudScore.textContent = String(scoreOf(g.caught, g.missed));
    hudTime.textContent = String(Math.ceil((ROUND_MS - g.elapsed) / 1000));
  };
  const best = () => {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
  };
  const dir = () => {
    let d = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (!d) for (const v of pointers.values()) d += v;
    return Math.max(-1, Math.min(1, d));
  };
  const frame = (ts: number) => {
    raf = requestAnimationFrame(frame);
    if (!last) last = ts;
    const dt = ts - last;
    last = ts;
    frameT += dt;
    const d = dir();
    if (d) facing = d;
    const ev = step(g, dt, d);
    for (let i = 0; i < ev.caught; i++) for (let k = 0; k < 6; k++) sparks.push({ x: g.jiji.x + 8, y: GROUND - JIJI_H, life: 260, vx: (Math.random() - 0.5) * 80, vy: -20 - Math.random() * 50 });
    if (ev.missed) flash = 250;
    flash = Math.max(0, flash - dt);
    if (ev.power === 'miado') miauFlash = 350;
    miauFlash = Math.max(0, miauFlash - dt);
    sparks = sparks.filter((s) => (s.life -= dt) > 0);
    for (const s of sparks) { s.x += (s.vx * dt) / 1000; s.y += (s.vy * dt) / 1000; s.vy += (160 * dt) / 1000; }
    draw();
    updateHud();
    if (g.over) finish();
  };
  const stopLoop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };
  const startLoop = () => {
    stopLoop();
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    g = createGame();
    sparks = [];
    flash = 0;
    miauFlash = 0;
    facing = 0;
    pointers.clear();
    state = 'playing';
    show(null);
    canvas.focus({ preventScroll: true });
    updateHud();
    startLoop();
  };
  const finish = () => {
    stopLoop();
    state = 'over';
    draw();
    const score = scoreOf(g.caught, g.missed);
    const prev = best();
    const record = score > prev;
    if (record) {
      try { localStorage.setItem(BEST_KEY, String(score)); } catch {}
    }
    const set = (k: string, v: string) => (dlg.querySelector<HTMLElement>(`[data-end="${k}"]`)!.textContent = v);
    set('summary', fill(dlg.dataset.summary!, { caught: g.caught, missed: g.missed }));
    set('score', fill(dlg.dataset.score!, { score }));
    set('best', fill(dlg.dataset.best!, { best: Math.max(score, prev) }));
    dlg.querySelector<HTMLElement>('[data-end="record"]')!.hidden = !record || score === 0;
    // terminar uma rodada libera a conquista (e o terminal, se estiver na página, atualiza o progresso)
    const ach = dlg.querySelector<HTMLElement>('[data-end="achievement"]')!;
    const isNew = saveUnlock('jiji');
    window.dispatchEvent(new CustomEvent('achievement:unlock', { detail: 'jiji' }));
    ach.hidden = !isNew;
    if (isNew) ach.textContent = fill(dlg.dataset.achievement!, { name: dlg.dataset.achievementName! });
    show('end');
    live.textContent = [dlg.querySelector('[data-panel="end"] h3')!.textContent, panels.end.querySelector('[data-end="summary"]')!.textContent, panels.end.querySelector('[data-end="score"]')!.textContent].join('. ');
  };
  const pause = () => {
    if (state !== 'playing') return;
    stopLoop();
    state = 'paused';
    show('pause');
  };
  const resume = () => {
    if (state !== 'paused') return;
    state = 'playing';
    show(null);
    canvas.focus({ preventScroll: true });
    startLoop();
  };

  // ---- entrada
  const KEYMAP: Record<string, 'left' | 'right'> = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  const onKey = (down: boolean) => (e: KeyboardEvent) => {
    if (!dlg.open) return;
    const k = KEYMAP[e.key];
    if (k) {
      keys[k] = down;
      if (state === 'playing') e.preventDefault();
    } else if (down && state === 'playing' && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === ' ')) {
      e.preventDefault(); // nada rola a página com o jogo aberto
    }
  };
  const onKeyDown = onKey(true);
  const onKeyUp = onKey(false);
  const side = (e: PointerEvent) => (e.clientX < canvas.getBoundingClientRect().left + canvas.clientWidth / 2 ? -1 : 1);
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, side(e));
  });
  canvas.addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) pointers.set(e.pointerId, side(e)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(t, (e) => pointers.delete(e.pointerId));
  // rolar com o dedo no jogo não mexe na página
  dlg.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  dlg.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });

  dlg.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === dlg) return dlg.close(); // clique fora da janela
    if (t.closest('[data-jiji-close]')) return dlg.close();
    const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'accept-motion') show('intro');
    else if (act === 'start' || act === 'again') start();
    else if (act === 'resume') resume();
  });

  // pausa quando a aba (ou a janela) perde o foco
  const onHide = () => { if (document.hidden) pause(); };
  const onBlur = () => pause();

  let scrollLock: { overflow: string; pad: string } | null = null;
  const lockScroll = () => {
    const de = document.documentElement;
    scrollLock = { overflow: de.style.overflow, pad: de.style.paddingRight };
    const bar = window.innerWidth - de.clientWidth;
    de.style.overflow = 'hidden';
    if (bar > 0) de.style.paddingRight = `${bar}px`;
  };

  dlg.addEventListener('close', () => {
    stopLoop();
    state = 'idle';
    keys.left = keys.right = false;
    pointers.clear();
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('blur', onBlur);
    if (scrollLock) {
      document.documentElement.style.overflow = scrollLock.overflow;
      document.documentElement.style.paddingRight = scrollLock.pad;
      scrollLock = null;
    }
    opener?.focus?.();
  });
  canvas.tabIndex = -1;

  return {
    open() {
      if (dlg.open) return;
      opener = document.activeElement as HTMLElement | null;
      g = createGame();
      frameT = 0;
      facing = 0;
      sparks = [];
      updateHud();
      draw();
      lockScroll();
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('keyup', onKeyUp);
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('blur', onBlur);
      dlg.showModal();
      state = 'idle';
      // movimento reduzido: o jogo só começa depois do aviso e de um clique
      show(prefersReducedMotion() ? 'motion' : 'intro');
    },
  };
}
