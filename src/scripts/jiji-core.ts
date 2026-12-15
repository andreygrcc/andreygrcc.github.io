/**
 * Lógica pura do minijogo do Jiji (sem DOM): código Konami, toques no logo,
 * física dos bugs, colisão, pontuação e fim da rodada. O desenho fica em jiji-game.ts.
 */
export const W = 160;
export const H = 224;
/** Linha "produção": bug que a toca vira incidente. */
export const GROUND = 200;
export const JIJI_W = 16;
export const JIJI_H = 14;
export const BUG_W = 9;
export const BUG_H = 8;
export const ROUND_MS = 30000;
export const JIJI_SPEED = 120; // px/s
const MAX_STEP = 50; // ms: depois de uma pausa o tempo não "pula"

export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

const norm = (k: string) => (k.length === 1 ? k.toLowerCase() : k);

/** Recebe teclas; `push` devolve true quando as últimas 10 formam o código. */
export function createKonami(seq: string[] = KONAMI) {
  let buf: string[] = [];
  return {
    push(key: string): boolean {
      buf.push(norm(key));
      if (buf.length > seq.length) buf = buf.slice(-seq.length);
      if (buf.length === seq.length && buf.every((k, i) => k === seq[i])) {
        buf = [];
        return true;
      }
      return false;
    },
  };
}

/** N toques seguidos (cada um a no máximo `gap` ms do anterior). */
export function createTapCounter(target = 5, gap = 600) {
  let n = 0;
  let last = -Infinity;
  return {
    tap(now: number): boolean {
      n = now - last > gap ? 1 : n + 1;
      last = now;
      if (n >= target) {
        n = 0;
        last = -Infinity;
        return true;
      }
      return false;
    },
  };
}

export interface Bug { x: number; y: number; vy: number; id: number }
export type PowerKind = 'clone' | 'nori' | 'miado';
export interface PowerUp { kind: PowerKind; x: number; y: number; vy: number; id: number }
export interface Game {
  elapsed: number;
  over: boolean;
  jiji: { x: number };
  bugs: Bug[];
  caught: number;
  missed: number;
  nextSpawn: number;
  nextId: number;
  rng: () => number;
  powerups: PowerUp[];
  /** ms restantes de cada ajudante (0 = inativo). */
  effects: { clone: number; nori: number };
  /** Posição (x) do Nori, quando ativo. */
  noriX: number;
  nextPower: number;
}

/** px/s no instante t (ms): 30 no começo, ~78 no fim. */
export const fallSpeed = (t: number) => 30 + 1.6 * (t / 1000);
/** ms até o próximo bug: de 1200 a 700. */
export const spawnInterval = (t: number) => 1200 - 500 * Math.min(1, t / ROUND_MS);
export const scoreOf = (caught: number, missed: number) => Math.max(0, caught * 10 - missed * 2);

/** Power-up: primeiro depois de 6 s, depois a cada 9 s. Dura 8 s (clone e nori). */
export const POWER_FIRST_MS = 6000;
export const POWER_EVERY_MS = 9000;
export const POWER_MS = 8000;
const POWER_FALL = 50; // px/s
const POWER_KINDS: PowerKind[] = ['clone', 'nori', 'miado'];

export function createGame(rng: () => number = Math.random): Game {
  return {
    elapsed: 0, over: false, jiji: { x: (W - JIJI_W) / 2 }, bugs: [], caught: 0, missed: 0,
    nextSpawn: 500, nextId: 1, rng,
    powerups: [], effects: { clone: 0, nori: 0 }, noriX: (W - JIJI_W) / 2, nextPower: POWER_FIRST_MS,
  };
}

/** O objeto encosta no Jiji (caixas se tocando). */
export function caughtBy(b: Bug | PowerUp, j: { x: number }): boolean {
  const jy = GROUND - JIJI_H;
  return b.x < j.x + JIJI_W && b.x + BUG_W > j.x && b.y + BUG_H > jy && b.y < GROUND;
}

export interface StepEvents { caught: number; missed: number; power?: PowerKind }

/** Avança `dtMs` com o Jiji indo para `dir` (-1, 0, 1). */
export function step(g: Game, dtMs: number, dir: number): StepEvents {
  const ev: StepEvents = { caught: 0, missed: 0 };
  if (g.over) return ev;
  const dt = Math.min(dtMs, MAX_STEP, ROUND_MS - g.elapsed);
  const s = dt / 1000;
  g.elapsed += dt;
  g.jiji.x = Math.min(W - JIJI_W, Math.max(0, g.jiji.x + dir * JIJI_SPEED * s));

  g.nextSpawn -= dt;
  while (g.nextSpawn <= 0) {
    const x = Math.floor(g.rng() * (W - BUG_W + 1));
    g.bugs.push({ x, y: -BUG_H, vy: fallSpeed(g.elapsed) * (0.85 + g.rng() * 0.3), id: g.nextId++ });
    g.nextSpawn += spawnInterval(g.elapsed);
  }

  g.nextPower -= dt;
  while (g.nextPower <= 0) {
    const kind = POWER_KINDS[Math.floor(g.rng() * POWER_KINDS.length)];
    const x = Math.floor(g.rng() * (W - BUG_W + 1));
    g.powerups.push({ kind, x, y: -BUG_H, vy: POWER_FALL, id: g.nextId++ });
    g.nextPower += POWER_EVERY_MS;
  }

  for (const k of ['clone', 'nori'] as const) g.effects[k] = Math.max(0, g.effects[k] - dt);

  // Nori corre até o bug mais baixo da tela
  if (g.effects.nori > 0 && g.bugs.length) {
    const target = g.bugs.reduce((a, b) => (b.y > a.y ? b : a));
    const goal = target.x + BUG_W / 2 - JIJI_W / 2;
    const max = JIJI_SPEED * 0.9 * s;
    const delta = Math.max(-max, Math.min(max, goal - g.noriX));
    g.noriX = Math.min(W - JIJI_W, Math.max(0, g.noriX + delta));
  }

  // power-ups caem; pegar um ativa o efeito
  const keepP: PowerUp[] = [];
  for (const p of g.powerups) {
    p.y += p.vy * s;
    if (caughtBy(p, g.jiji)) {
      ev.power = p.kind;
      if (p.kind === 'clone') g.effects.clone = POWER_MS;
      else if (p.kind === 'nori') g.effects.nori = POWER_MS;
    } else if (p.y < GROUND) keepP.push(p);
  }
  g.powerups = keepP;

  // a Jiji (e os ajudantes ativos) pegam bugs
  const cloneBox = { x: W - JIJI_W - g.jiji.x };
  const noriBox = { x: g.noriX };
  const keep: Bug[] = [];
  for (const b of g.bugs) {
    b.y += b.vy * s;
    const hit = caughtBy(b, g.jiji)
      || (g.effects.clone > 0 && caughtBy(b, cloneBox))
      || (g.effects.nori > 0 && caughtBy(b, noriBox));
    if (hit) { g.caught++; ev.caught++; }
    else if (b.y + BUG_H >= GROUND) { g.missed++; ev.missed++; }
    else keep.push(b);
  }
  g.bugs = keep;

  // miado: destrói todos os bugs que ainda estão na tela (contam como pegos)
  if (ev.power === 'miado') {
    g.caught += g.bugs.length;
    ev.caught += g.bugs.length;
    g.bugs = [];
  }

  if (g.elapsed >= ROUND_MS) g.over = true;
  return ev;
}
