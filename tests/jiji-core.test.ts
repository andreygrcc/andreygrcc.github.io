import { describe, expect, test } from 'vitest';
import {
  BUG_H, BUG_W, GROUND, JIJI_H, JIJI_W, ROUND_MS, W,
  caughtBy, createGame, createKonami, createTapCounter, fallSpeed, scoreOf, spawnInterval, step,
} from '../src/scripts/jiji-core';

const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const feed = (k: ReturnType<typeof createKonami>, keys: string[]) => keys.map((x) => k.push(x));

describe('código Konami', () => {
  test('a sequência completa dispara só no último A', () => {
    const k = createKonami();
    const r = feed(k, seq);
    expect(r.slice(0, -1).every((x) => !x)).toBe(true);
    expect(r.at(-1)).toBe(true);
  });
  test('B e A aceitam maiúsculas', () => {
    const k = createKonami();
    expect(feed(k, [...seq.slice(0, 8), 'B', 'A']).at(-1)).toBe(true);
  });
  test('tecla errada no meio zera', () => {
    const k = createKonami();
    expect(feed(k, [...seq.slice(0, 5), 'x', ...seq.slice(5)]).some(Boolean)).toBe(false);
  });
  test('um ↑ a mais antes da sequência não atrapalha', () => {
    const k = createKonami();
    expect(feed(k, ['ArrowUp', ...seq]).at(-1)).toBe(true);
  });
  test('dispara de novo se repetir', () => {
    const k = createKonami();
    feed(k, seq);
    expect(feed(k, seq).at(-1)).toBe(true);
  });
});

describe('5 toques no logo', () => {
  test('5 toques rápidos abrem', () => {
    const t = createTapCounter(5, 600);
    expect([0, 100, 200, 300, 400].map((n) => t.tap(n))).toEqual([false, false, false, false, true]);
  });
  test('pausa longa recomeça a contagem', () => {
    const t = createTapCounter(5, 600);
    [0, 100, 200, 300].forEach((n) => t.tap(n));
    expect(t.tap(1500)).toBe(false);
    expect([1600, 1700, 1800].map((n) => t.tap(n))).toEqual([false, false, false]);
    expect(t.tap(1900)).toBe(true);
  });
  test('zera depois de abrir', () => {
    const t = createTapCounter(3, 600);
    [0, 10, 20].forEach((n) => t.tap(n));
    expect(t.tap(30)).toBe(false);
  });
});

describe('dificuldade', () => {
  test('bugs caem mais devagar que antes e nascem mais espaçados', () => {
    expect(fallSpeed(0)).toBeLessThan(40);
    expect(fallSpeed(30000)).toBeLessThan(90);
    expect(fallSpeed(30000)).toBeGreaterThan(fallSpeed(0));
    expect(spawnInterval(0)).toBe(1200);
    expect(spawnInterval(30000)).toBe(700);
  });
});

/** Estado de teste sem sorteio: um bug na posição dada. */
function withBug(x: number, y: number, jx = 0) {
  const g = createGame(() => 0.5);
  g.nextSpawn = 1e9;
  g.nextPower = 1e9;
  g.jiji.x = jx;
  g.bugs.push({ x, y, vy: 60, id: 1 });
  return g;
}

/** Faz o Jiji pegar um power-up do tipo dado (ele cai em cima dele). */
function activate(g: ReturnType<typeof createGame>, kind: 'clone' | 'nori' | 'miado') {
  g.powerups.push({ kind, x: g.jiji.x, y: GROUND - JIJI_H - BUG_H + 2, vy: 0, id: 99 });
  return step(g, 16, 0);
}

describe('power-ups', () => {
  test('miado destrói todos os bugs na tela e conta como pegos', () => {
    const g = withBug(100, 10, 0);
    g.bugs.push({ x: 120, y: 60, vy: 60, id: 2 });
    const ev = activate(g, 'miado');
    expect(ev.power).toBe('miado');
    expect(g.bugs).toHaveLength(0);
    expect(g.caught).toBe(2);
    expect(ev.caught).toBe(2);
  });
  test('pegar um power-up não é contado como bug', () => {
    const g = createGame(() => 0.5);
    g.nextSpawn = 1e9;
    g.nextPower = 1e9;
    activate(g, 'clone');
    expect(g.caught).toBe(0);
  });
  test('clone pega bugs do lado espelhado da tela', () => {
    const g = createGame(() => 0.5);
    g.nextSpawn = 1e9;
    g.nextPower = 1e9;
    g.jiji.x = 0;
    activate(g, 'clone');
    g.bugs.push({ x: W - JIJI_W + 2, y: GROUND - JIJI_H - BUG_H + 2, vy: 0, id: 3 });
    step(g, 16, 0);
    expect(g.caught).toBe(1);
    expect(g.bugs).toHaveLength(0);
  });
  test('nori corre até o bug mais baixo e pega', () => {
    const g = createGame(() => 0.5);
    g.nextSpawn = 1e9;
    g.nextPower = 1e9;
    g.jiji.x = W - JIJI_W; // Jiji longe do bug
    activate(g, 'nori');
    g.bugs.push({ x: 10, y: 100, vy: 60, id: 4 });
    const before = g.noriX;
    for (let i = 0; i < 40 && g.caught === 0; i++) step(g, 50, 0);
    expect(g.noriX).toBeLessThan(before);
    expect(g.caught).toBe(1);
  });
  test('clone e nori acabam depois de 8 s', () => {
    const g = createGame(() => 0.5);
    g.nextSpawn = 1e9;
    g.nextPower = 1e9;
    activate(g, 'clone');
    for (let i = 0; i < 500; i++) step(g, 16, 0);
    expect(g.effects.clone).toBe(0);
  });
  test('power-up que a Jiji não pega cai e some', () => {
    const g = createGame(() => 0.5);
    g.nextSpawn = 1e9;
    g.nextPower = 1e9;
    g.jiji.x = 0;
    g.powerups.push({ kind: 'nori', x: W - BUG_W, y: GROUND - 1, vy: 50, id: 5 });
    const ev = step(g, 100, 0);
    expect(ev.power).toBeUndefined();
    expect(g.powerups).toHaveLength(0);
    expect(g.effects.nori).toBe(0);
  });
  test('power-ups começam depois de alguns segundos e aparecem durante a rodada', () => {
    const g = createGame(() => 0.5);
    let seen = 0;
    while (!g.over) {
      step(g, 50, 0);
      seen += g.powerups.length;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('colisão e pontuação', () => {
  test('bug sobre o Jiji é pego e some', () => {
    const g = withBug(2, GROUND - JIJI_H - BUG_H + 2);
    expect(caughtBy(g.bugs[0], g.jiji)).toBe(true);
    const ev = step(g, 16, 0);
    expect(g.bugs).toHaveLength(0);
    expect(g.caught).toBe(1);
    expect(ev.caught).toBe(1);
  });
  test('bug ao lado do Jiji chega à produção', () => {
    const g = withBug(W - BUG_W - 1, GROUND - BUG_H - 1);
    const ev = step(g, 100, 0);
    expect(g.missed).toBe(1);
    expect(g.caught).toBe(0);
    expect(ev.missed).toBe(1);
    expect(g.bugs).toHaveLength(0);
  });
  test('o bug só é pego se as caixas se tocam', () => {
    const j = { x: 50 };
    expect(caughtBy({ x: 50 + JIJI_W + 1, y: GROUND - JIJI_H, vy: 0, id: 1 }, j)).toBe(false);
    expect(caughtBy({ x: 50 + JIJI_W - 1, y: GROUND - JIJI_H, vy: 0, id: 1 }, j)).toBe(true);
    expect(caughtBy({ x: 50, y: 0, vy: 0, id: 1 }, j)).toBe(false);
  });
  test('+10 por bug, -2 por incidente, nunca negativo', () => {
    expect(scoreOf(3, 1)).toBe(28);
    expect(scoreOf(0, 4)).toBe(0);
  });
});

describe('Jiji', () => {
  test('anda para os lados e para nas bordas', () => {
    const g = createGame(() => 0.5);
    g.nextSpawn = 1e9;
    for (let i = 0; i < 100; i++) step(g, 50, -1);
    expect(g.jiji.x).toBe(0);
    for (let i = 0; i < 100; i++) step(g, 50, 1);
    expect(g.jiji.x).toBe(W - JIJI_W);
  });
});

describe('rodada', () => {
  test('dura 30 s e termina exatamente nela', () => {
    const g = createGame(() => 0.3);
    let steps = 0;
    while (!g.over && steps++ < 10000) step(g, 33, 0);
    expect(g.over).toBe(true);
    expect(g.elapsed).toBe(ROUND_MS);
    expect(ROUND_MS).toBe(30000);
  });
  test('passos grandes são limitados (pausa não teleporta bugs)', () => {
    const g = withBug(100, 0);
    step(g, 5000, 0);
    expect(g.bugs[0].y).toBeLessThan(10);
  });
  test('depois do fim nada mais muda', () => {
    const g = createGame(() => 0.3);
    while (!g.over) step(g, 50, 1);
    const snap = JSON.stringify([g.caught, g.missed, g.elapsed, g.bugs.length]);
    step(g, 50, 1);
    expect(JSON.stringify([g.caught, g.missed, g.elapsed, g.bugs.length])).toBe(snap);
  });
  test('bugs nascem no topo, dentro da tela, e acumulam em 30 s', () => {
    let n = 0;
    const g = createGame(() => 0.7);
    while (!g.over) {
      const before = g.nextId;
      step(g, 50, 0);
      n += g.nextId - before;
    }
    expect(n).toBeGreaterThan(30);
    for (const b of g.bugs) expect(b.x + BUG_W).toBeLessThanOrEqual(W);
  });
});
