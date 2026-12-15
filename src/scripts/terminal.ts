/**
 * Modo dev da home: o terminal num <dialog>, aberto pelo botão "modo dev" ([data-open-terminal]),
 * pela paleta (evento term:open) ou pelo link /#dev. Esc fecha e o foco volta para quem abriu.
 * Boot na primeira abertura; comandos, autocomplete (Tab/→), histórico (↑↓), chips e conquistas.
 * Com movimento reduzido, nada é digitado: a saída aparece inteira. Sem JS, o botão nem aparece.
 */
import { createProgress } from './achievements';
import { download, prefersReducedMotion, walkCat } from './fx';
import { escapeHtml } from './markup';
import { complete, findCommand, normalize, notFoundHtml, type TerminalData } from './terminal-core';

const STORE = 'andrey.dev:achievements';

function loadSaved(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]');
  } catch {
    return [];
  }
}

export function initTerminal(): void {
  const root = document.querySelector<HTMLElement>('.term');
  const dataEl = document.getElementById('term-data');
  if (!root || !dataEl) return;
  const data: TerminalData = JSON.parse(dataEl.textContent ?? '{}');
  const out = root.querySelector<HTMLElement>('.term-out')!;
  const form = root.querySelector<HTMLFormElement>('.term-input')!;
  const input = form.querySelector<HTMLInputElement>('input')!;
  const ghost = form.querySelector<HTMLElement>('.ghost')!;
  const xpLabel = root.querySelector<HTMLElement>('.xp-label')!;
  const xpFill = root.querySelector<HTMLElement>('.xp-fill')!;
  const xpUnlock = root.querySelector<HTMLElement>('.xp-unlock')!;
  const xpName = xpUnlock.querySelector<HTMLElement>('.xp-name')!;
  const reduce = prefersReducedMotion();
  const sleep = (ms: number) => (reduce ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));

  // ---- saída
  const print = (html: string, cmd = false, cls = '') => {
    const p = document.createElement('p');
    if (cmd) {
      p.className = 'cmd';
      p.dataset.prompt = data.prompt;
    } else if (cls) p.className = cls;
    p.innerHTML = html;
    out.append(p);
    out.scrollTop = out.scrollHeight;
    return p;
  };
  const typeOut = async (lines: string[]) => {
    for (const line of lines) {
      print(line);
      await sleep(38);
    }
  };

  // ---- fila: um comando por vez, na ordem
  let queue = Promise.resolve();
  const enqueue = (fn: () => Promise<void> | void) => {
    queue = queue.then(fn).catch(() => {});
    return queue;
  };

  // ---- conquistas
  const ids = data.achievements.items.map((a) => a.id);
  const progress = createProgress(ids, loadSaved());
  const renderXp = () => {
    xpLabel.textContent = (xpLabel.dataset.template ?? '').replace('{n}', String(progress.count())).replace('{total}', String(ids.length));
    xpFill.style.setProperty('--xp', String(progress.count() / ids.length));
  };
  const unlock = (id: string) => {
    const r = progress.unlock(id);
    if (!r.isNew) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(progress.list()));
    } catch {}
    renderXp();
    const name = data.achievements.items.find((a) => a.id === id)?.name ?? id;
    showUnlock(r.done ? `${name} · ${data.achievements.done}` : name);
  };
  // Conquista na própria linha de progresso do terminal (não cobre a página).
  let unlockTimer = 0;
  const showUnlock = (text: string) => {
    xpName.textContent = text;
    xpUnlock.title = `${data.achievements.unlocked}: ${text}`;
    xpUnlock.classList.add('show');
    window.clearTimeout(unlockTimer);
    unlockTimer = window.setTimeout(() => xpUnlock.classList.remove('show'), 3200);
  };
  renderXp();
  // conquistas vindas de fora do terminal (minijogo do Jiji)
  window.addEventListener('achievement:unlock', (e) => unlock(String((e as CustomEvent<string>).detail)));

  // ---- comandos
  const history: string[] = [];
  let hi = 0;
  let booted = false;

  const exec = async (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    booted = true;
    history.push(text);
    hi = history.length;
    print(escapeHtml(text), true);
    const cmd = findCommand(data, text);
    if (!cmd) return typeOut([notFoundHtml(data, text)]);
    if (cmd.action === 'clear') {
      out.replaceChildren();
      return;
    }
    let lines = cmd.html;
    if (cmd.action === 'cats' && walkCat()) lines = [...lines, data.walkLine];
    if (cmd.achievement) unlock(cmd.achievement);
    await typeOut(lines);
    if (cmd.action === 'pdf') download(data.pdf);
  };
  const run = (raw: string) => enqueue(() => exec(raw));

  // ---- boot (só com movimento; começa quando o terminal aparece na tela)
  // No celular as linhas de boot ficam escondidas (CSS): não há por que esperar por elas.
  const compact = window.matchMedia('(max-width: 480px)').matches;
  const boot = async () => {
    out.setAttribute('aria-busy', 'true');
    // segura a altura do estado inicial enquanto digita: nada pula na página
    out.style.minHeight = `${out.offsetHeight}px`;
    out.replaceChildren();
    for (const line of data.boot) {
      print(line, false, 'boot');
      if (!compact) await sleep(260);
    }
    const p = print('', true);
    for (const ch of data.bootCommand) {
      p.textContent += ch;
      await sleep(90);
    }
    await typeOut(findCommand(data, data.bootCommand)?.html ?? []);
    print(data.hint, false, 'hint');
    out.style.minHeight = '';
    out.removeAttribute('aria-busy');
  };
  // a dica já veio no HTML; com movimento reduzido não há boot animado
  if (reduce) booted = true;

  // ---- abrir/fechar o modo dev
  const dlg = root.closest<HTMLDialogElement>('dialog.term-dialog');
  let opener: HTMLElement | null = null;
  const openDev = () => {
    if (!dlg || dlg.open) return;
    opener = document.activeElement as HTMLElement | null;
    dlg.showModal();
    input.focus();
    if (!booted) {
      booted = true;
      enqueue(boot);
    }
  };
  const closeDev = () => dlg?.open && dlg.close();
  dlg?.addEventListener('close', () => opener?.focus?.());
  // clique no fundo (fora da janela) fecha
  dlg?.addEventListener('click', (e) => {
    if (e.target === dlg) closeDev();
  });
  root.querySelector('.term-close')?.addEventListener('click', closeDev);
  document.querySelectorAll('[data-open-terminal]').forEach((b) => b.addEventListener('click', openDev));
  window.addEventListener('term:open', openDev);
  if (location.hash === '#dev') openDev();

  // ---- entrada
  const suggestion = () => complete(data.names, input.value);
  const updateGhost = () => {
    const s = suggestion();
    // o texto digitado cobre o começo; o fantasma mostra só o resto da sugestão
    ghost.textContent = s ? input.value + s.slice(normalize(input.value).length) : '';
  };
  const accept = () => {
    const s = suggestion();
    if (!s) return false;
    input.value = s;
    ghost.textContent = '';
    return true;
  };
  input.addEventListener('input', updateGhost);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey && suggestion()) {
      e.preventDefault(); // só segura o Tab quando há o que completar; senão o foco segue normalmente
      accept();
    } else if (e.key === 'ArrowRight' && input.selectionStart === input.value.length && suggestion()) {
      e.preventDefault();
      accept();
    } else if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      hi = Math.max(0, hi - 1);
      input.value = history[hi];
      ghost.textContent = '';
    } else if (e.key === 'ArrowDown' && history.length) {
      e.preventDefault();
      hi = Math.min(history.length, hi + 1);
      input.value = history[hi] ?? '';
      ghost.textContent = '';
    } else if (e.key === 'Escape' && input.value) {
      e.stopPropagation();
      input.value = '';
      ghost.textContent = '';
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
    input.value = '';
    ghost.textContent = '';
  });
  root.querySelector('.chips')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-cmd]');
    if (b) run(b.dataset.cmd!);
  });
  // clicar na saída (sem selecionar texto nem clicar em link) foca a entrada, só com mouse
  out.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a') || String(window.getSelection() ?? '')) return;
    if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  });

  // ---- ações vindas da paleta (gatos): abrem o modo dev e rodam o comando da conquista correspondente
  window.addEventListener('term:action', (e) => {
    const id = (e as CustomEvent<string>).detail;
    const cmd = data.commands.find((c) => c.achievement === id);
    if (!cmd) return;
    openDev();
    run(cmd.name);
  });
}
