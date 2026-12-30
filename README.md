# Astrosvaldo

Site estático de astronomia (HTML, CSS e JavaScript puros), publicado na Vercel a partir da branch `main`. Não há dependências de execução: abrir `index.html` já basta.

## Páginas

| Arquivo | O que é |
|---|---|
| `index.html` (endereço `/`) | Início: texto de abertura e a constelação do dia |
| `modelos-astronomicos.html` | A evolução dos modelos astronômicos: simulações e aba Mídias |
| `curiosidade.html` | Curiosidade do Dia: uma das 310 curiosidades por dia, na ordem sorteada de `data/curiosidades.json` |
| `newsletter.html` | Notícias de astronomia e astrofísica |
| `ceu.html` | Céu & Glossário: guia de campo, constelações por direção, eventos do bimestre, céu indígena e glossário |
| `em-breve.html` | Seções ainda em construção (`#trilhas`, `#simuladores`). Oculta por enquanto: fora do menu (`OCULTOS` em `tools/build_site.py`) e redirecionada para `/` em `vercel.json` |

## Pastas

- `assets/`: tudo o que as páginas compartilham.
  - `base.css`, `site.css`, `cursor.css/js`, `logo.svg`: base visual, cabeçalho/rodapé, cursor em estrela e logotipo. Carregados por todas as páginas.
  - `home.css`, `newsletter.css`, `curiosidade.css`, `ceu.css`, `soon.css`, `modelos.css`: estilos de cada página.
  - `constelacoes.js`: dados das 33 constelações. `constelacao.js`: sorteio do dia e animação do canvas (passar o mouse junta a figura numa nuvem de poeira; clicar ou tocar a estilhaça, e ela se refaz sozinha).
  - `curiosidade.js`: escolhe a curiosidade pela data do aparelho (dia a dia, em ciclo de 310) e mostra também só a de ontem, além de montar o botão Compartilhar.
  - `modelos.js`: simulações e aba Mídias.
  - `compartilhar.js/css`: janela "Compartilhar" da Curiosidade do Dia e das notícias. Desenha o card (Stories 9:16, Feed 4:5 ou Quadrado 1:1) num `<canvas>` no navegador, com a fase da Lua do dia, e oferece compartilhar, baixar o PNG ou copiar o texto. Margens, letras e posição da Lua de cada formato ficam no bloco `FORMATOS`, no começo do arquivo.
  - `noticias-compartilhar.js/css`: põe o botão Compartilhar em cada notícia, com duas opções: o link da notícia no site com uma síntese (as primeiras frases do resumo) e a imagem, feita por `compartilhar.js`. Lê os `article.news` da página, então vale sozinho para notícias novas; as linhas que o carregam ficam fora dos marcadores do `build_site.py`.
  - `lua/00.webp` a `29.webp`: as 30 fases da Lua usadas no card (cada visita baixa só uma). Renderizadas com a textura e o relevo do CGI Moon Kit, da NASA (Scientific Visualization Studio, dados LRO): https://svs.gsfc.nasa.gov/4720/
- `assets/icones/`, `favicon.ico` e `site.webmanifest`: ícone do site (o "A" com a estrela) para guia, favoritos e tela inicial do celular. Não é a logo, que fica em `assets/logo.svg`. Fundo transparente: `icone.svg` deixa o "A" branco no tema escuro e escuro no claro; só os da tela inicial do celular (`apple-touch-icon` e `icone-mascara`) têm fundo. Ao trocar o desenho, aumente o `?v=` nos links. Página nova precisa das cinco linhas de ícone no `<head>`, iguais às das outras.
- `data/curiosidades.json`: `inicio` (data da primeira), `ordem` (índices já embaralhados, fixos) e `itens` (`n`, `texto`, `marca` opcional, `links` opcional: trechos do texto que viram link de fonte). Para ampliar, acrescente itens no fim de `itens` e de `ordem`; mudar `ordem` ou `inicio` muda a curiosidade de todos os dias.
- `data/noticias.json`: o texto das notícias (campos `chip`, `h`, `p`, `label`, `note`, `src`, `u`).
- `data/atlas.json`: as 33 constelações do atlas (nome, sigla, nota, link da foto). `assets/atlas/` guarda as fotos (`<slug>-clean.webp` sem desenho, `<slug>-lines.webp` com desenho) e o `<slug>.svg` com os nomes das estrelas; `assets/ceu.js` troca a foto e liga/desliga o desenho.
- `data/ceu.json`: todo o conteúdo de Céu & Glossário (passos, constelações por região, eventos do bimestre, glossário, BNCC, fontes).
- `midias/`: imagens e GIFs da aba Mídias, com `CREDITOS.txt`.
- `tools/build_site.py`: gera as partes repetidas.

## Como editar

Cabeçalho, rodapé, notícias, o conteúdo de Céu & Glossário e as páginas "em breve" **não se editam nos `.html`**: ficam entre marcadores `<!--nome:inicio-->` e `<!--nome:fim-->` e são gerados.

- Menu ou créditos: edite `MENU` / `CREDITOS` em `tools/build_site.py`.
- Notícia nova: acrescente um objeto em `data/noticias.json`. Eventos do céu: em todo mês ímpar, atualize `eventos` em `data/ceu.json` com o mês atual e o seguinte (`titulo`, `intro`, `meses`, `planetas`, e `eclipse` só quando houver eclipse do Sol visível no Brasil), além de `fontes`, `fontes_nota` e das linhas de `bncc` que citam eventos. As constelações por direção ficam em `ceu.regioes`.
- Depois, rode `python3 tools/build_site.py`. Com `--check` ele só confere se as páginas estão em dia (sai com código 1 se não estiverem).

## Constelação do dia

`constelacao.js` escolhe `(dias desde 1970) % 33` e desenha a figura; `?c=N` (1 a 33) força uma constelação, útil para conferir. A escolha acontece ao carregar a página.

Cada estrela em `constelacoes.js` é `[x, y, tamanho, nome, dx, dy, âncora]` no plano 1100×900 do canvas, com norte para cima e leste à esquerda, como no céu visto do hemisfério sul. Posições e linhas foram conferidas com catálogo estelar (d3-celestial e linhas do Stellarium); tamanho 5 para estrelas de magnitude até 3,65 e 3,6 para as demais. O texto de cada constelação indica a época do ano em que ela é bem vista ao anoitecer no Brasil.

## Sitemap e robots
`sitemap.xml` e `robots.txt` são gerados por `tools/build_site.py` a partir da lista de páginas, então não se editam à mão. Ao criar uma página nova, acrescente-a em `PAGINAS` e rode o gerador. `em-breve` fica fora do sitemap enquanto só tiver seções vazias.

## Endereços sem `.html`
O site é publicado na Vercel. O arquivo `vercel.json` (`cleanUrls`) serve `newsletter.html` em `/newsletter` e redireciona `/newsletter.html` para `/newsletter`. Os links do site e o `<link rel="canonical">` de cada página já usam o endereço curto. Para testar localmente use `npx vercel dev` ou um servidor que aceite endereço sem extensão; o `python -m http.server` não aceita.
