#!/usr/bin/env python3
"""Gera as partes repetidas do site a partir de uma única fonte.

  python3 tools/build_site.py          grava as páginas
  python3 tools/build_site.py --check  só confere se estão em dia (código de saída 1 se não)

O que é gerado, sempre entre marcadores <!--nome:inicio--> ... <!--nome:fim-->:
  shell-cabecalho / shell-rodape   em todas as páginas (menu, logotipo, créditos)
  noticias                         em newsletter.html, a partir de data/noticias.json
  em-breve                         em em-breve.html, a partir de EM_BREVE abaixo

O resto de cada página (hero, simulações) é escrito à mão.
"""
import html
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
esc = html.escape

# ---- Menu (única fonte do cabeçalho e do rodapé) -----------------------------
MENU = [
    ("curiosidade", "Curiosidade do Dia", "em-breve.html#curiosidade"),
    ("newsletter", "Newsletter / Notícias", "newsletter.html"),
    ("modelos", "Modelos Astronômicos", "modelos-astronomicos.html"),
    ("trilhas", "Trilhas & Astrofísica", "em-breve.html#trilhas"),
    ("simuladores", "Simuladores & Prática", "em-breve.html#simuladores"),
    ("ceu", "Céu & Glossário", "em-breve.html#ceu"),
]

# arquivo -> (item do menu em destaque, o rodapé traz os créditos?)
# Em modelos os créditos já ficam no fim do conteúdo, então não se repetem.
PAGINAS = {
    "index.html": (None, True),
    "em-breve.html": (None, True),
    "newsletter.html": ("newsletter", True),
    "modelos-astronomicos.html": ("modelos", False),
}

CREDITOS = (
    '<div class="sitecopy"><p>© 2026 Osvaldo Bezerra. Todos os direitos reservados.</p>'
    "<p>É proibida a cópia, reprodução ou uso não autorizado.</p></div>"
)

EM_BREVE = [
    ("curiosidade", "Curiosidade do Dia", "Uma curiosidade nova sobre o universo a cada dia, curta e fácil de compartilhar."),
    ("trilhas", "Trilhas & Astrofísica", "Caminhos de estudo do básico à astrofísica, em ordem e com exercícios."),
    ("simuladores", "Simuladores & Prática", "Simulações interativas e atividades para testar o que você aprendeu."),
    ("ceu", "Céu & Glossário", "O que observar no céu do Brasil e um glossário com os termos da astronomia."),
]


def link(classe, rotulo, href, atual=False):
    marca = ' aria-current="page"' if atual else ""
    return f'<a class="{classe}" href="{href}"{marca}>{esc(rotulo)}</a>'


def cabecalho(atual):
    itens = "\n".join(link("nl", r, h, k == atual) for k, r, h in MENU)
    return f"""<header class="sitehdr">
<div class="sitehdr-in">
<a class="logo" href="./" aria-label="Astrosvaldo — página inicial"><img src="assets/logo.svg" alt="" width="309" height="36"></a>
<nav class="sitenav" aria-label="Principal">
{itens}
</nav>
</div>
</header>"""


def rodape(creditos):
    col = lambda ms: "<div>" + "".join(link("fl", r, h) for _, r, h in ms) + "</div>"
    return f"""<footer class="sitefoot">
<div class="sitefoot-top">
<div class="sitefoot-brand">
<img src="assets/logo.svg" alt="Astrosvaldo" width="275" height="32">
<p>Astronomia explicada para mentes curiosas, em todos os níveis. Artigos, trilhas, simuladores e observação do céu, em construção.</p>
</div>
<nav class="sitefoot-nav" aria-label="Rodapé">{col(MENU[:3])}{col(MENU[3:])}</nav>
</div>
{CREDITOS if creditos else ""}
</footer>"""


# ---- Newsletter --------------------------------------------------------------
def cartao(n):
    nota = f'<p class="caut"><b>{esc(n["label"])}.</b> {esc(n["note"])}</p>' if n["note"] else ""
    return (
        f'<article class="news"><span class="chip">{esc(n["chip"])}</span><h2 class="ff-h">{esc(n["h"])}</h2>'
        f'<p>{esc(n["p"])}</p>{nota}'
        f'<div class="nsrc"><span>{esc(n["src"])}</span><a href="{esc(n["u"], quote=True)}" target="_blank" rel="noopener noreferrer">'
        'Ler a matéria completa <span aria-hidden="true">→</span><span class="sr"> (abre em nova aba)</span></a></div></article>'
    )


def noticias():
    itens = json.loads((RAIZ / "data/noticias.json").read_text(encoding="utf-8"))
    return f"""<main id="conteudo" class="news-main"><div class="news-wrap">
<p class="news-eyebrow">Astronomia e astrofísica · {len(itens)} notícias selecionadas em outubro de 2026</p>
<h1 class="news-title ff-h">Newsletter <span>/ Notícias</span></h1>
<p class="news-lead">O que saiu de mais interessante sobre o céu, explicado sem complicação. Cada resumo foi escrito a partir da matéria original, traz a ressalva que importa e leva à fonte.</p>
<section aria-label="Notícias">{"".join(cartao(n) + chr(10) for n in itens)}</section>
</div></main>"""


# ---- Em breve ----------------------------------------------------------------
def em_breve():
    voltar = '<a class="cta" href="./">Voltar ao início</a> <a class="cta" href="modelos-astronomicos.html">Ver os Modelos Astronômicos</a>'
    secoes = "".join(
        f'<section id="{i}" class="soon" aria-labelledby="t-{i}"><div class="soon-card"><p class="soon-tag">Em construção</p>'
        f'<h1 id="t-{i}" class="ff-h">{esc(t)}</h1><p>{esc(d)}</p>{voltar}</div></section>'
        for i, t, d in EM_BREVE
    )
    padrao = (
        '<section id="geral" class="soon-default"><div class="soon-card"><p class="soon-tag">Em construção</p>'
        '<h1 class="ff-h">Esta seção chega em breve</h1><p>Estamos montando o conteúdo. Enquanto isso, explore os modelos astronômicos.</p>'
        '<a class="cta" href="modelos-astronomicos.html">Ver os Modelos Astronômicos</a></div></section>'
    )
    return f'<main id="conteudo"><div class="soon-main">{secoes}{padrao}</div></main>'


def trocar(texto, nome, novo):
    padrao = re.compile(rf"<!--{nome}:inicio-->.*?<!--{nome}:fim-->", re.S)
    if not padrao.search(texto):
        raise SystemExit(f"marcador {nome} não encontrado")
    return padrao.sub(lambda _: f"<!--{nome}:inicio-->\n{novo}\n<!--{nome}:fim-->", texto)


def main():
    so_conferir = "--check" in sys.argv
    desatualizadas = []
    for arquivo, (atual, creditos) in PAGINAS.items():
        caminho = RAIZ / arquivo
        antigo = caminho.read_text(encoding="utf-8")
        novo = trocar(antigo, "shell-cabecalho", cabecalho(atual))
        novo = trocar(novo, "shell-rodape", rodape(creditos))
        if arquivo == "newsletter.html":
            novo = trocar(novo, "noticias", noticias())
        if arquivo == "em-breve.html":
            novo = trocar(novo, "em-breve", em_breve())
        if novo != antigo:
            desatualizadas.append(arquivo)
            if not so_conferir:
                caminho.write_text(novo, encoding="utf-8")
    if so_conferir:
        if desatualizadas:
            print("fora de dia:", ", ".join(desatualizadas))
            sys.exit(1)
        print("páginas em dia")
    else:
        print("atualizadas:", ", ".join(desatualizadas) or "nenhuma")


if __name__ == "__main__":
    main()
