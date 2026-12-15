// Gera os PDFs do currículo (sem telefone) e a imagem de compartilhamento
// imprimindo as próprias páginas do site com o Chromium do Playwright.
// Uso: npm run pdf  (faz o build antes e depois)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 4329;
const BASE = `http://localhost:${PORT}`;
const JOBS = [
  { path: '/curriculo/', out: 'public/cv/andrey-castilho-curriculo.pdf' },
  { path: '/en/resume/', out: 'public/cv/andrey-castilho-resume.pdf' },
];

async function waitFor(url, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`preview não respondeu em ${url}`);
}

const preview = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--port', String(PORT)], {
  stdio: 'ignore',
});

try {
  await waitFor(`${BASE}/`);
  mkdirSync('public/cv', { recursive: true });
  const browser = await chromium.launch();

  const page = await browser.newPage();
  for (const job of JOBS) {
    await page.goto(BASE + job.path, { waitUntil: 'networkidle' });
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: job.out, format: 'A4', printBackground: true, preferCSSPageSize: true });
    console.log('PDF:', job.out);
  }

  const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await og.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await og.screenshot({ path: 'public/og.png' });
  console.log('OG: public/og.png');

  await browser.close();
} finally {
  preview.kill();
}
