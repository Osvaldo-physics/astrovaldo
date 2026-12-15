# Astrosvaldo

Site estático de astronomia (HTML, CSS e JavaScript puros), publicado pelo GitHub Pages a partir da branch `main`. Não há dependências de execução: abrir `index.html` já basta.

## Páginas

| Arquivo | O que é |
|---|---|
| `index.html` (endereço `/`) | Início: texto de abertura e a constelação do dia |
| `modelos-astronomicos.html` | A evolução dos modelos astronômicos: simulações e aba Mídias |
| `newsletter.html` | Notícias de astronomia e astrofísica |
| `ceu.html` | Céu & Glossário: guia de campo, constelações por direção, eventos do mês, céu indígena e glossário |
| `em-breve.html` | Seções ainda em construção (`#curiosidade`, `#trilhas`, `#simuladores`) |

## Pastas

- `assets/`: tudo o que as páginas compartilham.
  - `base.css`, `site.css`, `cursor.css/js`, `logo.svg`: base visual, cabeçalho/rodapé, cursor em estrela e logotipo. Carregados por todas as páginas.
  - `home.css`, `newsletter.css`, `ceu.css`, `soon.css`, `modelos.css`: estilos de cada página.
  - `constelacoes.js`: dados das 33 constelações. `constelacao.js`: sorteio do dia e animação do canvas.
  - `modelos.js`: simulações e aba Mídias.
- `data/noticias.json`: o texto das notícias (campos `chip`, `h`, `p`, `label`, `note`, `src`, `u`).
- `data/atlas.json`: as 33 constelações do atlas (nome, sigla, nota, link da foto). `assets/atlas/` guarda as fotos (`<slug>-clean.webp` sem desenho, `<slug>-lines.webp` com desenho) e o `<slug>.svg` com os nomes das estrelas; `assets/ceu.js` troca a foto e liga/desliga o desenho.
- `data/ceu.json`: todo o conteúdo de Céu & Glossário (passos, constelações por região, eventos do mês, glossário, BNCC, fontes).
- `midias/`: imagens e GIFs da aba Mídias, com `CREDITOS.txt`.
- `tools/build_site.py`: gera as partes repetidas.

## Como editar

Cabeçalho, rodapé, notícias, o conteúdo de Céu & Glossário e as páginas "em breve" **não se editam nos `.html`**: ficam entre marcadores `<!--nome:inicio-->` e `<!--nome:fim-->` e são gerados.

- Menu ou créditos: edite `MENU` / `CREDITOS` em `tools/build_site.py`.
- Notícia nova: acrescente um objeto em `data/noticias.json`. Céu do mês seguinte: atualize `data/ceu.json` (regiões, eventos e a data nos títulos).
- Depois, rode `python3 tools/build_site.py`. Com `--check` ele só confere se as páginas estão em dia (sai com código 1 se não estiverem).

## Constelação do dia

`constelacao.js` escolhe `(dias desde 1970) % 33` e desenha a figura; `?c=N` (1 a 33) força uma constelação, útil para conferir. A escolha acontece ao carregar a página.

Cada estrela em `constelacoes.js` é `[x, y, tamanho, nome, dx, dy, âncora]` no plano 1100×900 do canvas, com norte para cima e leste à esquerda, como no céu visto do hemisfério sul. Posições e linhas foram conferidas com catálogo estelar (d3-celestial e linhas do Stellarium); tamanho 5 para estrelas de magnitude até 3,65 e 3,6 para as demais. O texto de cada constelação indica a época do ano em que ela é bem vista ao anoitecer no Brasil.

## Endereços sem `.html`
O GitHub Pages serve `newsletter.html` também em `/newsletter`. Os links do site já usam o endereço curto, cada página declara o endereço canônico e um pequeno script no `<head>` leva quem abrir `.html` para o endereço curto (só no domínio astrosvaldo.com.br). Páginas novas seguem o mesmo padrão. Para testar localmente use um servidor que aceite endereço sem extensão; o `python -m http.server` não aceita.
