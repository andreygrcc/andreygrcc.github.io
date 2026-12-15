export interface Job {
  company: string;
  role: string;
  period: string;
  place: string;
  bullets: string[];
}

/** Conquistas do terminal. A lista em `achievements.items` define o total (7). */
export type AchievementId = 'help' | 'ls' | 'highlights' | 'company' | 'cats' | 'sudo' | 'jiji';

/**
 * Um comando do terminal da home.
 * As linhas usam uma marcação mínima: [acc]…[/] (âmbar), [dim]…[/] (cinza), [ok]…[/] (verde),
 * [link:pdf|email|linkedin|github|resume]…[/] (link) e {email} (o e-mail do site).
 * Linha igual a {jobs} vira a lista de empresas; {highlights} vira os destaques.
 * Em qualquer texto (terminal, currículo), [MOCK: valor] marca um número provisório: aparece com a etiqueta "MOCK".
 */
export interface TermCommand {
  name: string;
  lines: string[];
  achievement?: AchievementId;
  /** clear: limpa a tela · cats: gato atravessa a tela · pdf: baixa o currículo */
  action?: 'clear' | 'cats' | 'pdf';
}

/**
 * Um item da experiência na home. Só o visual lembra o GitHub (trilha, pontos, ramo de design):
 * o texto é para RH, sem hash nem prefixos de commit.
 */
export interface Commit {
  /** Resumo de 1 linha, em linguagem simples. Sem `job` (ramo de design), vira o título. */
  message: string;
  /** Índice em resume.jobs: empresa (em destaque) e período vêm de lá. */
  job?: number;
  when?: string;
  /** Selo curto: "atual", "tech lead", "−70%". */
  badge?: string;
  /** Cargo · setor. */
  refs: string;
  /** 1 ou 2 bullets curtos. */
  body: string[];
  branch: 'main' | 'design';
}

export type PaletteActionId = 'pdf' | 'experience' | 'terminal' | 'email' | 'linkedin' | 'github' | 'cats' | 'lang';

export interface SiteContent {
  meta: { title: string; description: string };
  nav: { about: string; resume: string; contact: string; skip: string; langName: string };
  hero: {
    eyebrow: string;
    titleLines: string[];
    intro: string;
    ctaPrimary: string;
    ctaPdf: string;
    /** Retrato 4:5 do hero (placeholder até a foto real). */
    photoAlt: string;
    /** Botão discreto que abre o terminal (só com JS). */
    devMode: string;
  };
  companies: { label: string; items: { name: string; logo?: string; url?: string }[] };
  highlights: { items: { metric: string; text: string; tags: string[] }[] };
  terminal: {
    windowTitle: string;
    /** Nome acessível da janela do modo dev e do botão de fechar. */
    dialogLabel: string;
    closeLabel: string;
    prompt: string;
    inputLabel: string;
    outputLabel: string;
    chipsLabel: string;
    boot: string[];
    bootCommand: string;
    hint: string;
    /** {cmd} vira o que a pessoa digitou. */
    notFound: string;
    chips: string[];
    commands: TermCommand[];
    /** Um comando por empresa de resume.jobs: {slug}, {company}, {period}, {bullet}. */
    company: { command: string; lines: string[]; achievement?: AchievementId };
    /** Linha de {jobs}: {period}, {slug}. */
    jobLine: string;
    /** Linha de {highlights}: {metric}, {text}. */
    highlightLine: string;
    /** Somada à saída de `gatos` quando o gato atravessa a tela. */
    walkLine: string;
  };
  achievements: {
    unlocked: string;
    /** {n} e {total}. */
    progress: string;
    done: string;
    items: { id: AchievementId; name: string }[];
  };
  /** Minijogo do Jiji (Konami Code ou 5 toques no logo). Em {x}, o valor entra na hora. */
  game: {
    dialogLabel: string;
    title: string;
    closeLabel: string;
    canvasLabel: string;
    /** Linha "produção" do chão. */
    productionLabel: string;
    /** Instruções: uma linha por item. */
    instructions: string[];
    start: string;
    /** Aviso de movimento (prefers-reduced-motion). */
    motionTitle: string;
    motionText: string;
    motionButton: string;
    pausedTitle: string;
    pausedText: string;
    resume: string;
    hudScore: string;
    hudTime: string;
    endTitle: string;
    /** {caught} e {missed}. */
    endSummary: string;
    /** {score}. */
    endScore: string;
    /** {best}. */
    endBest: string;
    endNewRecord: string;
    /** {name}: nome da conquista. */
    endAchievement: string;
    again: string;
  };
  palette: {
    button: string;
    buttonLabel: string;
    title: string;
    placeholder: string;
    empty: string;
    copied: string;
    actions: { id: PaletteActionId; label: string; hint: string }[];
  };
  experience: { id: string; label: string; command: string; commits: Commit[] };
  now: { label: string; command: string; updated: string; lines: { time: string; level: 'INFO' | 'WARN'; text: string }[] };
  resume: {
    title: string;
    role: string;
    location: string;
    downloadLabel: string;
    pdfPath: string;
    summaryLabel: string;
    summary: string;
    experienceLabel: string;
    jobs: Job[];
    skillsLabel: string;
    skills: { group: string; items: string }[];
    educationLabel: string;
    education: string;
    languagesLabel: string;
    languages: string;
    coursesLabel: string;
    courses: string[];
  };
  about: {
    title: string;
    command: string;
    photoAlt: string;
    /** Abertura: 2 ou 3 linhas, no topo. */
    intro: string;
    /** Trajetória design → back-end. O último parágrafo é a ponte design/back-end. */
    paragraphs: string[];
    /** Linha curta logo depois do 1º parágrafo (clubes). Opcional: apague nos dois idiomas para tirar. */
    clubLine?: string;
    workLabel: string;
    workCommand: string;
    /** "Como eu trabalho": 3 ou 4 tópicos. */
    work: { title: string; text: string }[];
    outsideLabel: string;
    outsideCommand: string;
    /** "Fora do código": nome e detalhe concreto. */
    outside: { label: string; text: string }[];
    /** Fechamento. Os links (PDF, e-mail, LinkedIn, GitHub) vêm da config. */
    /** Fecha a página (sem rótulo: o contato em si fica no rodapé). */
    contact: string;
  };
  footer: { /** id da âncora do menu "/contato". */ contactId: string; contactLabel: string; pdfLabel: string; rights: string };
}
