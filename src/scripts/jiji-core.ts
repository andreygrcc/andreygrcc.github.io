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
}

/** px/s no instante t (ms): 45 no começo, ~130 no fim. */
export const fallSpeed = (t: number) => 45 + 2.8 * (t / 1000);
/** ms até o próximo bug: de 900 a 450. */
export const spawnInterval = (t: number) => 900 - 450 * Math.min(1, t / ROUND_MS);
export const scoreOf = (caught: number, missed: number) => Math.max(0, caught * 10 - missed * 2);

export function createGame(rng: () => number = Math.random): Game {
  return { elapsed: 0, over: false, jiji: { x: (W - JIJI_W) / 2 }, bugs: [], caught: 0, missed: 0, nextSpawn: 500, nextId: 1, rng };
}

/** O bug encosta no Jiji (caixas se tocando). */
export function caughtBy(b: Bug, j: { x: number }): boolean {
  const jy = GROUND - JIJI_H;
  return b.x < j.x + JIJI_W && b.x + BUG_W > j.x && b.y + BUG_H > jy && b.y < GROUND;
}

export interface StepEvents { caught: number; missed: number }

/** Avança `dtMs` com o Jiji indo para `dir` (-1, 0, 1). */
export function step(g: Game, dtMs: number, dir: number): StepEvents {
  const ev = { caught: 0, missed: 0 };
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

  const keep: Bug[] = [];
  for (const b of g.bugs) {
    b.y += b.vy * s;
    if (caughtBy(b, g.jiji)) { g.caught++; ev.caught++; }
    else if (b.y + BUG_H >= GROUND) { g.missed++; ev.missed++; }
    else keep.push(b);
  }
  g.bugs = keep;
  if (g.elapsed >= ROUND_MS) g.over = true;
  return ev;
}
