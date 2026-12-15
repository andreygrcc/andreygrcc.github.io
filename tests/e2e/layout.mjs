// Checagem de layout real no navegador, contra o build (astro preview).
// Uso: npm run check:layout
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

// SCREENSHOTS=<pasta> salva capturas de página inteira de cada rota em 360 e 1280.
const SHOTS = process.env.SCREENSHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const PORT = 4330;
const BASE = `http://localhost:${PORT}`;
const ROUTES = ['/', '/curriculo/', '/sobre/', '/en/', '/en/resume/', '/en/about/'];
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1280, height: 800 },
];

const failures = [];
const fail = (msg) => failures.push(msg);

async function waitFor(url, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`preview não respondeu em ${url}`);
}

const preview = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--port', String(PORT)], { stdio: 'ignore' });

try {
  await waitFor(`${BASE}/`);
  const browser = await chromium.launch();

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: vp });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const route of ROUTES) {
      const res = await page.goto(BASE + route, { waitUntil: 'networkidle' });
      if (/\+55|9\d{4}-\d{4}/.test(await page.content())) fail(`${route} @${vp.width}: telefone na página`);
      if (/caf[eé]|cafeteria|coffee/i.test(await page.locator('body').innerText())) fail(`${route} @${vp.width}: café na página`);
      if (await page.locator('.toast').isVisible()) fail(`${route} @${vp.width}: toast vazio visível`);
      if (res?.status() !== 200) fail(`${route} @${vp.width}: status ${res?.status()}`);
      if (route.endsWith('sobre/') || route.endsWith('about/')) {
        if (await page.locator('main a[href^="mailto:"]').count()) fail(`${route} @${vp.width}: /sobre repete o contato do rodapé`);
        const leadPx = await page.locator('.lead').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        if (vp.width === 360 && leadPx > 17) fail(`${route} @360: abertura grande demais no celular (${leadPx}px)`);
      }
      const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      if (sw > iw) fail(`${route} @${vp.width}: rolagem horizontal (${sw} > ${iw})`);
      if (!(await page.locator('h1').first().isVisible())) fail(`${route} @${vp.width}: h1 invisível`);
      const xs = await page.$$eval('main h1, main .label', (els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
      if (new Set(xs).size > 1) fail(`${route} @${vp.width}: títulos de seção desalinhados (x = ${[...new Set(xs)].join(', ')})`);
      if (Math.min(...xs) < 16) fail(`${route} @${vp.width}: conteúdo colado na borda (x = ${Math.min(...xs)})`);
      if (SHOTS) {
        await page.waitForTimeout(route === '/' || route === '/en/' ? 3500 : 300);
        await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('in-view')));
        await page.waitForTimeout(2500);
        const name = (route.replace(/\//g, '_').replace(/^_|_$/g, '') || 'home') + `-${vp.width}.png`;
        await page.screenshot({ path: `${SHOTS}/${name}`, fullPage: true });
      }
    }
    for (const route of ['/', '/en/']) {
      await page.goto(BASE + route, { waitUntil: 'networkidle' });
      const photo = await page.locator('.hero .portrait img').boundingBox();
      const h1 = await page.locator('h1').boundingBox();
      if (vp.width === 360 && !(photo && h1 && photo.y > h1.y)) fail(`${route} @360: foto deveria ficar depois do título`);
      if (vp.width === 360) {
        const pdf = await page.locator('.hero .btn-primary').boundingBox();
        if (!(h1 && h1.y + h1.height < vp.height && pdf && pdf.y + pdf.height < vp.height)) fail(`${route} @360: título e botão do PDF deveriam caber na primeira tela`);
      }
      if (vp.width === 1280 && !(photo && h1 && photo.x > h1.x + 300 && Math.abs(photo.y - h1.y) < 300)) fail(`${route} @1280: foto deveria ficar à direita do texto`);
      if (photo && Math.abs(photo.width / photo.height - 0.8) > 0.02) fail(`${route} @${vp.width}: retrato deveria ser 4:5`);
      if (await page.locator('.term').isVisible()) fail(`${route} @${vp.width}: terminal não deveria aparecer sem abrir o modo dev`);
      if (!(await page.locator('[data-open-terminal]').isVisible())) fail(`${route} @${vp.width}: botão "modo dev" invisível`);
      const devPx = await page.locator('[data-open-terminal]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      if (devPx < 14) fail(`${route} @${vp.width}: link "modo dev" pequeno demais (${devPx}px)`);
      // menu "/contato" rola até o contato do rodapé
      const contactLink = page.locator('header nav a[href="#contato"], header nav a[href="#contact"]');
      if (!(await contactLink.count())) fail(`${route} @${vp.width}: menu sem "/contato"`);
      else {
        await contactLink.click();
        await page.waitForTimeout(1500);
        const top = await page.locator('footer h2').evaluate((el) => el.getBoundingClientRect().top);
        if (top < -2 || top > vp.height) fail(`${route} @${vp.width}: "/contato" não levou ao contato do rodapé (top ${Math.round(top)})`);
      }
    }
    if (errors.length) fail(`@${vp.width}: erros no console: ${errors.join(' | ')}`);
    await page.close();
  }

  // ---- terminal, conquistas, gato e paleta (movimento normal)
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const out = page.locator('.term-out');
    const devBtn = page.locator('[data-open-terminal]');
    await devBtn.click();
    if (!(await page.locator('dialog.term-dialog[open]').count())) fail('modo dev: o botão não abriu o terminal');
    if (!(await page.evaluate(() => document.activeElement?.closest('dialog.term-dialog') !== null))) fail('modo dev: foco não foi para o terminal');
    await page.waitForFunction(() => document.querySelector('.term-out')?.textContent?.includes('clique num comando'), null, { timeout: 8000 })
      .catch(() => fail('terminal: boot não terminou com a dica'));
    if ((await out.locator('p').first().innerText()).includes('[ ok ]') === false) fail('terminal: boot não começou pelas linhas [ ok ]');
    // compacto: sem área vazia no estado inicial
    const gap = await out.evaluate((el) => el.getBoundingClientRect().bottom - el.lastElementChild.getBoundingClientRect().bottom);
    if (gap > 24) fail(`terminal: ${Math.round(gap)}px vazios no fim da saída no carregamento`);
    const input = page.locator('.term-input input');
    await input.click();
    await input.type('he');
    if ((await page.locator('.term .ghost').innerText()) !== 'help') fail('terminal: fantasma do autocomplete não sugeriu "help"');
    await page.keyboard.press('Tab');
    if ((await input.inputValue()) !== 'help') fail('terminal: Tab não completou "help"');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    if (!(await out.innerText()).includes('comandos')) fail('terminal: help não imprimiu a lista');
    if (!(await page.locator('.xp-label').innerText()).includes('1/7')) fail('terminal: conquista não contou (esperado 1/6)');
    if (!(await page.locator('.term .xp-unlock.show').isVisible())) fail('terminal: conquista não apareceu na linha de progresso do terminal');
    if (await page.locator('.toast').isVisible()) fail('terminal: conquista não deveria abrir toast sobre a página');
    await input.fill('foo');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    if (!(await out.innerText()).includes('comando não encontrado: foo')) fail('terminal: comando desconhecido sem mensagem');
    await page.keyboard.press('ArrowUp');
    if ((await input.inputValue()) !== 'foo') fail('terminal: ↑ não trouxe o último comando');
    await input.fill('gatos');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    if (!(await page.locator('.walker.go').count())) fail('terminal: gatos não fez o gato andar');
    if (!(await out.innerText()).includes('Jiji')) fail('terminal: gatos sem Jiji e Nori');
    await page.locator('.chips button[data-cmd="sudo contratar"]').click();
    await page.waitForTimeout(600);
    if (!(await out.locator('a[download]').count())) fail('terminal: sudo contratar sem link do PDF');
    // Tab com a entrada vazia não prende o foco
    await input.fill('');
    await input.focus();
    await page.keyboard.press('Tab');
    if (await input.evaluate((el) => el === document.activeElement)) fail('terminal: Tab com entrada vazia prendeu o foco');
    // Esc fecha o modo dev e devolve o foco ao botão
    await input.focus();
    await page.keyboard.press('Escape');
    if (await page.locator('dialog.term-dialog[open]').count()) fail('modo dev: Esc não fechou');
    if (!(await devBtn.evaluate((el) => el === document.activeElement))) fail('modo dev: foco não voltou para o botão');
    // reabrir não repete o boot nem perde o histórico
    await devBtn.click();
    if (!(await out.innerText()).includes('comando não encontrado: foo')) fail('modo dev: reabrir perdeu a saída anterior');
    await page.locator('.term-close').click();
    if (await page.locator('dialog.term-dialog[open]').count()) fail('modo dev: botão de fechar não fechou');
    // paleta: Ctrl+K abre o modo dev
    await devBtn.focus();
    await page.keyboard.press('Control+k');
    await page.keyboard.type('dev');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    if (!(await page.locator('dialog.term-dialog[open]').count())) fail('paleta: "modo dev" não abriu o terminal');
    await page.keyboard.press('Escape');
    const input2 = devBtn;
    // paleta
    await input2.focus();
    await page.keyboard.press('Control+k');
    if (!(await page.locator('dialog.palette[open]').count())) fail('paleta: Ctrl+K não abriu');
    if (!(await page.evaluate(() => document.activeElement?.closest('dialog.palette') !== null))) fail('paleta: foco não foi para a paleta');
    await page.keyboard.type('exp');
    if ((await page.locator('dialog.palette li[aria-selected="true"]').innerText()).toLowerCase().indexOf('experi') < 0) fail('paleta: filtro não selecionou a experiência');
    await page.keyboard.press('Escape');
    if (await page.locator('dialog.palette[open]').count()) fail('paleta: Esc não fechou');
    if (!(await input2.evaluate((el) => el === document.activeElement))) fail('paleta: foco não voltou para onde estava');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('experi');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    if (!(await page.locator('#experiencia').evaluate((el) => el.getBoundingClientRect().top < 300))) fail('paleta: "ir para a experiência" não rolou');
    // grafo: pontos se ligando em sequência; depois de ~1,8s tudo visível
    await page.waitForTimeout(2200);
    const graph = await page.evaluate(() => {
      const id = (t) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)';
      const q = (sel) => [...document.querySelectorAll(sel)].map((e) => getComputedStyle(e));
      return {
        inView: document.querySelector('.gitlog').classList.contains('in-view'),
        nodes: q('.gitlog .node').filter((c) => !id(c.transform) || c.opacity !== '1').length,
        rails: q('.gitlog .rail').filter((c) => !id(c.transform)).length,
        details: q('.gitlog details').filter((c) => c.opacity !== '1' || !id(c.transform)).length,
        total: q('.gitlog .node').length,
      };
    });
    if (!graph.inView) fail('git log: o grafo não recebeu .in-view ao rolar');
    if (graph.nodes || graph.rails || graph.details) fail(`git log: após rolar, ainda escondidos: ${graph.nodes} pontos, ${graph.rails} linhas, ${graph.details} empresas`);
    const curve = await page.locator('.rail.curve').boundingBox();
    const merge = await page.locator('.commit.design .node').first().boundingBox();
    if (!curve || !merge || Math.abs(curve.y + curve.height - (merge.y + merge.height / 2)) > 3) fail('git log: a curva do merge não termina no nó do merge');
    await page.close();
  }

  // ---- movimento reduzido: tudo já renderizado, sem digitação
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    await page.goto(`${BASE}/en/`, { waitUntil: 'networkidle' });
    await page.locator('[data-open-terminal]').click();
    const txt = await page.locator('.term-out').innerText();
    if (!txt.includes('whoami') || !txt.includes('click a command')) fail('reduced-motion: terminal deveria vir pronto, com whoami e dica');
    const op = await page.locator('.status-log p').last().evaluate((el) => getComputedStyle(el).opacity);
    if (op !== '1') fail(`reduced-motion: status.log escondido (opacity ${op})`);
    const hiddenGraph = await page.locator('.gitlog .node, .gitlog details').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '1' || !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(e).transform)).length);
    if (hiddenGraph) fail(`reduced-motion: grafo da experiência incompleto (${hiddenGraph} itens escondidos)`);
    await page.locator('.term-input input').fill('cats');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    if (await page.locator('.walker.go').count()) fail('reduced-motion: o gato não deveria andar');
    await page.close();
  }

  // ---- minijogo do Jiji: Konami abre, canvas existe, Esc fecha; 5 toques no logo; reduced-motion avisa; fora do print
  {
    const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const jsReqs = [];
    page.on('request', (r) => r.url().includes('jiji-game') && jsReqs.push(r.url()));
    await page.goto(`${BASE}/curriculo/`, { waitUntil: 'networkidle' });
    if (jsReqs.length) fail('jiji: o código do jogo foi baixado antes de abrir');
    if (await page.locator('dialog.jiji-dialog[open]').count()) fail('jiji: o jogo não deveria abrir sozinho');
    for (const k of KONAMI) await page.keyboard.press(k);
    await page.waitForSelector('dialog.jiji-dialog[open]', { timeout: 5000 }).catch(() => fail('jiji: o código Konami não abriu o jogo'));
    if (!jsReqs.length) fail('jiji: o código do jogo deveria vir por import dinâmico');
    if (!(await page.locator('dialog.jiji-dialog canvas').isVisible())) fail('jiji: canvas não existe/visível');
    if (!(await page.locator('dialog.jiji-dialog [data-panel="intro"]').isVisible())) fail('jiji: instruções não aparecem');
    await page.locator('[data-act="start"]').click();
    const x0 = await page.evaluate(() => document.querySelector('.jiji-hud [data-hud="time"]').textContent);
    const scrollBefore = await page.evaluate(() => scrollY);
    await page.keyboard.down('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press(' ');
    await page.waitForTimeout(1300);
    await page.keyboard.up('ArrowRight');
    if ((await page.evaluate(() => scrollY)) !== scrollBefore) fail('jiji: a página rolou com o jogo aberto');
    if ((await page.evaluate(() => document.querySelector('.jiji-hud [data-hud="time"]').textContent)) === x0) fail('jiji: o relógio da rodada não andou');
    await page.keyboard.press('Escape');
    if (await page.locator('dialog.jiji-dialog[open]').count()) fail('jiji: Esc não fechou');
    await page.waitForFunction(() => document.documentElement.style.overflow !== 'hidden', null, { timeout: 2000 }).catch(() => fail('jiji: a rolagem da página não foi devolvida'));
    if (errors.length) fail(`jiji: erros ${errors.join(' | ')}`);

    // 5 toques no logo (sem teclado)
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    for (let i = 0; i < 5; i++) await page.locator('.site-header .brand .mark').click({ delay: 10 });
    await page.waitForSelector('dialog.jiji-dialog[open]', { timeout: 5000 }).catch(() => fail('jiji: 5 toques no logo não abriram o jogo'));
    await page.keyboard.press('Escape');

    // sem JS não há nada; no print o jogo não entra
    await page.emulateMedia({ media: 'print' });
    if (await page.locator('dialog.jiji-dialog').isVisible()) fail('jiji: o jogo apareceu no print');
    await page.close();

    const rm = await browser.newPage({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });
    await rm.goto(`${BASE}/en/`, { waitUntil: 'networkidle' });
    if (await rm.locator('dialog.jiji-dialog[open]').count()) fail('jiji reduced-motion: abriu sozinho');
    for (const k of KONAMI) await rm.keyboard.press(k);
    await rm.waitForSelector('dialog.jiji-dialog[open]', { timeout: 5000 }).catch(() => fail('jiji reduced-motion: o código não abriu'));
    if (!(await rm.locator('[data-panel="motion"]').isVisible()) || !(await rm.locator('[data-panel="motion"]').innerText()).includes('This game has motion')) fail('jiji reduced-motion: faltou o aviso "este jogo tem movimento"');
    if (await rm.locator('[data-panel="intro"]').isVisible()) fail('jiji reduced-motion: instruções antes do aviso');
    await rm.getByRole('button', { name: 'play anyway' }).click();
    if (!(await rm.locator('[data-panel="intro"]').isVisible())) fail('jiji reduced-motion: "play anyway" não levou às instruções');
    await rm.close();
  }

  // ---- modo dev no celular: whoami inteiro à vista e sem espaço em branco antes do prompt
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 }, reducedMotion });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.locator('[data-open-terminal]').click();
    await page.waitForFunction(() => document.querySelector('.term-out')?.textContent?.includes('clique num comando'), null, { timeout: 12000 }).catch(() => fail(`modo dev 360 (${reducedMotion}): boot não terminou`));
    const m = await page.evaluate(() => {
      const o = document.querySelector('.term-out');
      const last = o.lastElementChild.getBoundingClientRect().bottom;
      return { cut: o.scrollHeight - o.clientHeight, gap: document.querySelector('.term-input').getBoundingClientRect().top - last };
    });
    if (m.cut > 1) fail(`modo dev 360 (${reducedMotion}): whoami cortado, ${m.cut}px de rolagem no terminal`);
    if (m.gap > 14) fail(`modo dev 360 (${reducedMotion}): ${Math.round(m.gap)}px em branco entre a saída e o prompt`);
    await page.close();
  }

  const noJs = await browser.newPage({ javaScriptEnabled: false });
  await noJs.goto(`${BASE}/`);
  const title = await noJs.locator('h1').innerText();
  if (!title.includes('Oi, eu sou o Andrey.') || !title.includes('conversarem')) fail(`sem JS: título incompleto (${title})`);
  if (await noJs.locator('[data-open-terminal]').isVisible()) fail('sem JS: botão "modo dev" não deveria aparecer');
  if (await noJs.locator('.term').isVisible()) fail('sem JS: terminal não deveria aparecer');
  if (!(await noJs.locator('.hero .portrait img').isVisible())) fail('sem JS: retrato do hero não aparece');
  if (await noJs.locator('.kbd').isVisible()) fail('sem JS: botão Ctrl K não deveria aparecer');
  if ((await noJs.locator('.gitlog details').count()) < 5) fail('sem JS: git log incompleto');
  for (const sel of ['.status-log p', '.gitlog .node', '.gitlog .rail', '.gitlog details', '.outside li']) {
    const hidden = await noJs.locator(sel).evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity === '0' || !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(e).transform)).length);
    if (hidden) fail(`sem JS: ${sel} escondido`);
  }
  if ((await noJs.locator('.gitlog details[open]').count()) !== (await noJs.locator('.gitlog details').count())) fail('sem JS: todas as empresas deveriam vir abertas');
  if (await noJs.locator('dialog.jiji-dialog').isVisible()) fail('sem JS: o minijogo não deveria aparecer');
  await noJs.goto(`${BASE}/sobre/`);
  if (await noJs.locator('img.photo').count()) fail('sobre: bloco de foto deveria estar escondido sem foto real');
  if (!(await noJs.locator('footer a[download]').count())) fail('sem JS: /sobre sem link do PDF no contato do rodapé');
  await noJs.goto(`${BASE}/`);
  await noJs.locator('a.lang-switch').click();
  if (!noJs.url().endsWith('/en/')) fail(`sem JS: troca de idioma foi para ${noJs.url()}`);
  await browser.close();
} finally {
  preview.kill();
}

if (failures.length) {
  console.error(`FALHOU (${failures.length}):\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log(`OK: ${ROUTES.length} rotas × ${VIEWPORTS.length} larguras + checagem sem JS`);
