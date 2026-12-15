# andrey.dev — site-currículo

Site pessoal e currículo do Andrey Castilho, em português (`/`) e inglês (`/en/`).
Feito com [Astro](https://astro.build). O resultado é HTML e CSS estáticos.

## Rodar no computador

```bash
npm install
npm run dev        # abre em http://localhost:4321
```

## Onde mudar cada coisa

| Quero mudar…                         | Arquivo                                              |
|--------------------------------------|------------------------------------------------------|
| Qualquer texto em português          | `src/content/pt.ts`                                  |
| Qualquer texto em inglês             | `src/content/en.ts`                                  |
| Nome do site (`andrey.dev`), e-mail, links, URL | `src/config.ts`                           |
| Cores e fontes                       | `src/styles/global.css` (variáveis no topo)          |
| Como o currículo sai impresso / PDF  | `src/styles/print.css`                               |

Os dois arquivos de texto precisam ter as mesmas seções: o `npm test` avisa se um idioma ficou diferente do outro.

### Terminal, git log e status.log da home

Tudo o que o terminal mostra vem de `terminal` em `pt.ts`/`en.ts`: linhas do boot, comandos e saídas,
chips, mensagem de "comando não encontrado". As conquistas ficam em `achievements`, a paleta (Ctrl K) em `palette`,
os commits do git log em `experience.commits` (cada commit com `job` puxa empresa, período e bullets do currículo)
e o "agora" em `now.lines`. A marcação das linhas do terminal está explicada no topo de `src/content/types.ts`
(`[acc]…[/]`, `[dim]…[/]`, `[link:pdf]…[/]`, `{email}`…).

### Foto do topo da home (retrato 4:5)

Enquanto não há foto real, o hero mostra `public/img/portrait-placeholder.svg`.
Para trocar: coloque a foto em `public/img/` (em pé, 4:5, ex.: 800×1000) e mude o `photo` padrão em
`src/components/home/Hero.astro` (ou passe `photo="/img/andrey.jpg"` para o `<Hero>` em `src/views/HomeView.astro`).

### Modo dev (o terminal)

O terminal não fica mais no hero: abre pelo botão discreto "modo dev ›_", pela paleta (Ctrl K → "modo dev")
ou pelo link `/#dev`. Esc fecha. Sem JavaScript o botão não aparece, e nada do conteúdo depende dele.

### Foto do /sobre (escondida até haver foto real)

O bloco de foto do /sobre **não aparece** enquanto não houver foto real (nada de placeholder no ar).
Para reativar:

1. Coloque a foto em `public/img/` (ex.: `public/img/andrey.jpg`, deitada, 16:9).
2. Em `src/pages/sobre.astro` e `src/pages/en/about.astro`, passe a foto: `<AboutView locale="pt" photo="/img/andrey.jpg" />`.

O texto alternativo vem de `about.photoAlt` em `pt.ts`/`en.ts`.

### /sobre

Tudo vem de `about` em `pt.ts`/`en.ts`, na ordem da página: `intro` (abertura), `paragraphs` (trajetória),
`clubLine` (a linha do Cruzeiro, logo depois do 1º parágrafo; apague nos dois idiomas para tirar),
`work` (como eu trabalho), `outside` (fora do código: nome e detalhe) e `contact` (os links vêm de `src/config.ts`).

### Colocar os logos das empresas

1. Salve os logos em `public/logos/` (SVG de preferência).
2. Em `pt.ts` **e** `en.ts`, em `companies.items`, adicione `logo`: `{ name: 'Onfly', logo: '/logos/onfly.svg' }`.
   Eles aparecem automaticamente em cinza. Empresa sem `logo` aparece como texto.

### Trocar o logo do site (o gatinho)

- No topo: `src/components/Header.astro` (o `<span class="mark">`).
- Ícone da aba: `public/favicon.svg`.

## PDFs do currículo

Os PDFs (`public/cv/`) são gerados a partir das próprias páginas `/curriculo/` e `/en/resume/`, **sem telefone**.
Depois de mudar o currículo, rode:

```bash
npm run pdf        # gera os PDFs e a imagem de compartilhamento (public/og.png)
```

## Testes

```bash
npm test               # conteúdo, páginas, rotas, contraste, PDFs
npm run check:layout   # abre o site num navegador: celular (360px), desktop e sem JavaScript
```

## Publicar (quando estiver pronto)

O site está publicado em **https://andreycastilho.dev** (GitHub Pages, repositório `andreygrcc/andreygrcc.github.io`).

**Antes de publicar um número novo:** números provisórios ficam no content como `[MOCK: valor]`, na linha com o
comentário `// MOCK: substituir por dado real`. No site e no PDF eles aparecem com a etiqueta **MOCK**. Troque
`[MOCK: 3]` pelo número real (só `3`) e apague o comentário. O teste "o content não tem nenhum dado MOCK"
(`tests/content.test.ts`) falha enquanto houver algum MOCK; rode `npm test` antes de publicar.

**Deploy:** cada push na branch `main` do repositório dispara o workflow `.github/workflows/deploy.yml`, que
builda e publica o site. Também é possível rodar manualmente em **Actions → Deploy to GitHub Pages → Run workflow**.

**Domínio:** o domínio é o `public/CNAME` (`andreycastilho.dev`). O DNS fica no Cloudflare: registros A do apex
apontando para os IPs do GitHub Pages (185.199.108–111.153) e CNAME `www` para `andreygrcc.github.io`, todos
em modo "DNS only". Se trocar de domínio, atualize `url` em `src/config.ts`, `site` em `astro.config.mjs` e `public/CNAME`.
