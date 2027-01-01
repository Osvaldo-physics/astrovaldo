#!/usr/bin/env python3
"""Gera as partes repetidas do site a partir de uma única fonte.

  python3 tools/build_site.py          grava as páginas
  python3 tools/build_site.py --check  só confere se estão em dia (código de saída 1 se não)

O que é gerado, sempre entre marcadores <!--nome:inicio--> ... <!--nome:fim-->:
  shell-cabecalho / shell-rodape   em todas as páginas (menu, logotipo, créditos)
  curiosidade                      em curiosidade.html, a partir de data/curiosidades.json
  noticias                         em newsletter.html, a partir de data/noticias.json
  ceu                              em ceu.html, a partir de data/ceu.json
  em-breve                         em em-breve.html, a partir de EM_BREVE abaixo
  sitemap.xml e robots.txt         inteiros, a partir de PAGINAS (em-breve fica de fora)

O resto de cada página (hero, simulações) é escrito à mão.
"""
import html
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
esc = html.escape

# ---- Menu (única fonte do cabeçalho) -----------------------------------------
MENU = [
    ("curiosidade", "Curiosidade do Dia", "curiosidade"),
    ("newsletter", "Newsletter / Notícias", "newsletter"),
    ("modelos", "Modelos Astronômicos", "modelos-astronomicos"),
    ("trilhas", "Trilhas & Astrofísica", "em-breve#trilhas"),
    ("simuladores", "Simuladores & Prática", "em-breve#simuladores"),
    ("ceu", "Céu & Glossário", "ceu"),
]
# Itens fora do ar por enquanto. Para mostrar de novo: tire daqui e apague o redirecionamento de /em-breve em vercel.json.
OCULTOS = {"trilhas", "simuladores"}

# arquivo -> (item do menu em destaque, o rodapé traz os créditos?)
# Em modelos os créditos já ficam no fim do conteúdo, então não se repetem.
PAGINAS = {
    "index.html": (None, True),
    "em-breve.html": (None, True),
    "curiosidade.html": ("curiosidade", True),
    "newsletter.html": ("newsletter", True),
    "ceu.html": ("ceu", True),
    "modelos-astronomicos.html": ("modelos", False),
}

CREDITOS = (
    '<div class="sitecopy"><p>© 2026 Osvaldo Bezerra. Todos os direitos reservados.</p>'
    "<p>É proibida a cópia, reprodução ou uso não autorizado.</p></div>"
)

EM_BREVE = [
    ("trilhas", "Trilhas & Astrofísica", "Caminhos de estudo do básico à astrofísica, em ordem e com exercícios."),
    ("simuladores", "Simuladores & Prática", "Simulações interativas e atividades para testar o que você aprendeu."),
]


def link(classe, rotulo, href, atual=False):
    marca = ' aria-current="page"' if atual else ""
    return f'<a class="{classe}" href="{href}"{marca}>{esc(rotulo)}</a>'


def cabecalho(atual):
    itens = "\n".join(link("nl", r, h, k == atual) for k, r, h in MENU if k not in OCULTOS)
    return f"""<header class="sitehdr">
<div class="sitehdr-in">
<a class="logo" href="./" aria-label="Astrosvaldo — página inicial"><img src="assets/logo.svg" alt="" width="309" height="36"></a>
<nav class="sitenav" aria-label="Principal">
{itens}
</nav>
</div>
</header>"""


REDES = [
    ("Instagram", "https://www.instagram.com/oastrosvaldo/",
     '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">'
     '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/>'
     '<circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none"/></svg>'),
    ("TikTok", "https://www.tiktok.com/@oastrosvaldo",
     '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>'),
    ("YouTube Shorts", "https://www.youtube.com/@oastrosvaldo",
     '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M17.77 10.32c-.77-.32-1.2-.5-1.2-.5L18 9.06c1.84-.96 2.53-3.23 1.56-5.06s-3.24-2.53-5.07-1.56L6 6.94c-1.29.68-2.07 2.04-2 3.49.07 1.42.93 2.67 2.22 3.25.03.01 1.2.5 1.2.5L6 14.93c-1.83.97-2.53 3.24-1.56 5.07.97 1.83 3.24 2.53 5.07 1.56l8.5-4.5c1.29-.68 2.06-2.04 1.99-3.49a3.7 3.7 0 0 0-2.23-3.25M10 14.65v-5.3L15 12z"/></svg>'),
]


def redes():
    itens = "".join(
        f'<a href="{u}" target="_blank" rel="noopener noreferrer" aria-label="{n} do Astrosvaldo (abre em nova aba)">{svg}</a>'
        for n, u, svg in REDES
    )
    return f'<div class="sitefoot-social">{itens}</div>'


def rodape(creditos):
    return f"""<footer class="sitefoot">
<div class="sitefoot-top">
<div class="sitefoot-brand">
<img src="assets/logo.svg" alt="Astrosvaldo" width="275" height="32">
<p>Astronomia explicada para mentes curiosas, em todos os níveis. Artigos, trilhas, simuladores e observação do céu, em construção.</p>
{redes()}
</div>
</div>
{CREDITOS if creditos else ""}
</footer>"""


# ---- Curiosidade do Dia ------------------------------------------------------
MARCAS = {
    "atualizacao": ("Atualização", "Algo mudou desde a edição original do livro, de 2016."),
    "correcao": ("Correção", "O livro traz um dado errado neste ponto; aqui vai a versão corrigida."),
}
DIAS = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"]
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]


def texto_com_links(it):
    """Texto da curiosidade, com cada trecho de fonte virando link (o mesmo trabalho que assets/curiosidade.js faz)."""
    t = esc(it["texto"])
    for l in it.get("links", []):
        a = f'<a href="{esc(l["u"], quote=True)}" target="_blank" rel="noopener noreferrer">{esc(l["t"])}<span class="sr"> (abre em nova aba)</span></a>'
        t = t.replace(esc(l["t"]), a, 1)
    return t


def curiosidade():
    """A página já nasce com a curiosidade do primeiro dia; assets/curiosidade.js troca pela do dia de quem abre."""
    from datetime import date
    dados = json.loads((RAIZ / "data/curiosidades.json").read_text(encoding="utf-8"))
    it = dados["itens"][dados["ordem"][0]]
    ini = date.fromisoformat(dados["inicio"])
    data = f"{DIAS[ini.weekday()]}, {ini.day} de {MESES[ini.month - 1]} de {ini.year}"
    marca = ""
    if it.get("marca"):
        rotulo, nota = MARCAS[it["marca"]]
        marca = f'<p class="cur-marca"><b>{rotulo}.</b> {nota}</p>'
    return f"""<main id="conteudo" class="cur-main"><div class="cur-wrap">
<header class="cur-head">
<p class="cur-eyebrow">Uma por dia · {len(dados["itens"])} curiosidades</p>
<h1 class="cur-title ff-h">Curiosidade <span>do Dia</span></h1>
<p class="cur-lead">Uma curiosidade nova sobre o universo a cada dia, curta e fácil de compartilhar. A ordem foi sorteada uma vez e segue a mesma para todo mundo: quem abre a página hoje lê a mesma curiosidade que você.</p>
</header>
<article id="cur-hoje" class="cur-card" aria-labelledby="cur-data">
<p id="cur-data" class="cur-data"><time datetime="{dados["inicio"]}">{data}</time></p>
<p class="cur-texto">{texto_com_links(it)}</p>
{marca}
<div class="cur-acoes"><button type="button" class="cta" id="cur-compartilhar" hidden>Compartilhar</button><span id="cur-aviso" class="cur-aviso" role="status"></span></div>
</article>
<noscript><p class="cur-nota">Para a curiosidade de cada dia, ative o JavaScript. Sem ele, esta página mostra sempre a primeira.</p></noscript>
<section id="cur-ontem" class="cur-ant" aria-labelledby="h-ant" hidden><h2 id="h-ant" class="ff-h">Curiosidade de ontem</h2><div class="cur-item"><time></time><p></p></div></section>
</div></main>"""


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
<p class="news-eyebrow">Astronomia e astrofísica · {len(itens)} notícias · atualizado em 01/01/2027</p>
<h1 class="news-title ff-h">Newsletter <span>/ Notícias</span></h1>
<p class="news-lead">O que saiu de mais interessante sobre o céu, explicado sem complicação. Cada resumo foi escrito a partir da matéria original, traz a ressalva que importa e leva à fonte.</p>
<section aria-label="Notícias">{"".join(cartao(n) + chr(10) for n in itens)}</section>
</div></main>"""


# ---- Céu & Glossário ---------------------------------------------------------
def sigla_curta(texto):
    """'Pegasus (Peg)' -> 'Peg'."""
    m = re.search(r"\(([^)]+)\)", texto)
    return m.group(1) if m else texto


def atlas(regioes, e):
    """Visualizador das 33 constelações: foto + desenho opcional. Dados em data/atlas.json."""
    itens = json.loads((RAIZ / "data/atlas.json").read_text(encoding="utf-8"))["itens"]
    por_sigla = {i["sigla"]: i for i in itens}
    grupos = []
    for r in regioes:
        ids = [por_sigla[sigla_curta(c["sigla"])] for c in r["itens"] if sigla_curta(c["sigla"]) in por_sigla]
        if ids:
            grupos.append((r["nome"], ids))
    ordem = [i for _, ids in grupos for i in ids]
    faltam = set(por_sigla) - {i["sigla"] for i in ordem}
    if faltam:
        raise SystemExit(f"constelações do atlas fora das regiões: {sorted(faltam)}")
    ini = next(i for i in ordem if i["slug"] == "orion")
    opcoes = "".join(
        f'<optgroup label="{esc(nome)}">'
        + "".join(
            f'<option value="{i["slug"]}"{" selected" if i is ini else ""}>{e(i["pt"])}</option>' for i in ids
        )
        + "</optgroup>"
        for nome, ids in grupos
    )
    dados = json.dumps(
        [{k: i[k] for k in ("slug", "latim", "pt", "sigla", "nota", "fonte")} for i in ordem],
        ensure_ascii=False,
        separators=(",", ":"),
    ).replace("</", "<\\/")
    return f"""<section id="atlas" class="ceu-sec" aria-labelledby="h-atlas"><h2 id="h-atlas" class="ff-h">Veja como são as constelações</h2>
<p>Fotografias reais do céu, uma por constelação. Escolha uma constelação na lista, ou toque no nome dela na seção anterior, e use o botão <b>Desenho</b> para ligar ou desligar a figura e o nome das estrelas. Sem o desenho, você vê o céu como ele aparece, e fica mais fácil perceber que a figura é uma convenção.</p>
<div class="atlas" id="atlas-ui">
<figure class="atlas-fig">
<div class="atlas-stage lines" id="atlas-stage">
<img id="atlas-foto" src="assets/atlas/{ini["slug"]}-clean.webp" width="960" height="960" alt="Fotografia do céu com a constelação {e(ini["latim"])} no centro">
<img id="atlas-linhas" class="a-lines" src="assets/atlas/{ini["slug"]}-lines.webp" width="960" height="960" alt="">
<div id="atlas-ov" class="a-ov" aria-hidden="true"></div>
</div>
</figure>
<div class="atlas-side">
<div class="atlas-ctl">
<label for="atlas-sel">Constelação</label>
<select id="atlas-sel">{opcoes}</select>
<div class="atlas-btns">
<button type="button" id="atlas-prev" class="btn-s">← Anterior</button>
<button type="button" id="atlas-next" class="btn-s">Próxima →</button>
<button type="button" id="atlas-tog" class="btn-s atlas-tog" aria-pressed="true">Desenho</button>
</div>
</div>
<div class="atlas-cap" id="atlas-cap" aria-live="polite">
<h3 class="ff-h" id="atlas-latim">{e(ini["latim"])}</h3>
<p class="atlas-pt" id="atlas-pt">{e(ini["pt"])} · {e(ini["sigla"])}</p>
<p id="atlas-nota">{e(ini["nota"])}</p>
</div>
<p class="atlas-cr">Fotografias: Eckhard Slawik / NOIRLab / NSF / AURA / M. Zamani, <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, via Wikimedia Commons. <a id="atlas-fonte" href="{esc(ini["fonte"], quote=True)}" target="_blank" rel="noopener noreferrer">Ver esta foto no Commons<span class="sr"> (abre em nova aba)</span></a>. O desenho foi recortado da versão anotada do NOIRLab e a foto de Altar (Ara) foi reconstruída. Os nomes das estrelas seguem a lista da União Astronômica Internacional, com posições do catálogo Hipparcos.</p>
</div>
</div>
<script type="application/json" id="atlas-dados">{dados}</script>
</section>"""


def ceu():
    d = json.loads((RAIZ / "data/ceu.json").read_text(encoding="utf-8"))
    e = lambda t: esc(t, quote=False)
    slugs = {
        i["sigla"]: i["slug"] for i in json.loads((RAIZ / "data/atlas.json").read_text(encoding="utf-8"))["itens"]
    }

    def nome_constelacao(c, _):
        slug = slugs.get(sigla_curta(c["sigla"]))
        if not slug:
            return f'<b>{e(c["nome"])}</b>'
        return (
            f'<button type="button" class="ver" data-s="{slug}"><b>{e(c["nome"])}</b>'
            f'<span class="sr"> (ver a foto)</span></button>'
        )

    por_sigla = None

    def lista_regioes():
        return "".join(
            f'<section class="reg" aria-labelledby="reg-{i}"><h3 id="reg-{i}">{e(r["nome"])}</h3><ul>'
            + "".join(
                f'<li>{nome_constelacao(c, por_sigla)}<span class="sig">{e(c["sigla"])}</span><p>{e(c["obs"])}</p></li>'
                for c in r["itens"]
            )
            + "</ul></section>"
            for i, r in enumerate(d["ceu"]["regioes"])
        )

    def evento(x):
        alerta = f'<p class="ev-alerta"><b>Atenção.</b> {e(x["alerta"])}</p>' if x.get("alerta") else ""
        return (
            f'<li><div class="ev-data">{e(x["data"])}</div><div><b>{e(x["evento"])}</b><p>{e(x["como"])}</p>{alerta}</div></li>'
        )

    eventos = "".join(
        f'<h3 class="ev-mes">{e(m["nome"])}</h3><ul class="eventos">{"".join(evento(x) for x in m["itens"])}</ul>'
        for m in d["eventos"]["meses"]
    )
    # Tabela opcional de eclipse solar por capital: só existe nos meses em que há um visível no Brasil.
    ecl = d["eventos"].get("eclipse")
    if ecl:
        linhas = "".join(
            f'<tr><th scope="row">{e(c["cidade"])}</th><td>{e(c["inicio"])}</td><td>{e(c["max"])}</td><td>{e(c["fim"])}</td><td>{e(c["sol"])}</td></tr>'
            for c in ecl["capitais"]
        )
        eventos += (
            f'<details class="ev-capitais"><summary>{e(ecl["titulo"])}</summary><p>{e(ecl["nota"])}</p>'
            '<div class="tabela" tabindex="0" role="region" aria-label="Horários do eclipse nas capitais"><table><thead><tr><th scope="col">Capital</th><th scope="col">Começo</th>'
            f'<th scope="col">Máximo</th><th scope="col">Fim</th><th scope="col">Sol coberto</th></tr></thead><tbody>{linhas}</tbody></table></div></details>'
        )
    passos = "".join(f'<li><b>{e(x["t"])}</b> {e(x["d"])}</li>' for x in d["observar"]["passos"])
    indigena = "".join(f'<li><b>{e(x["t"])}:</b> {e(x["d"])}</li>' for x in d["indigena"]["itens"])
    termos = "".join(f'<div><dt>{e(x["t"])}</dt><dd>{e(x["d"])}</dd></div>' for x in d["glossario"]["termos"])
    bncc = "".join(
        f'<tr><th scope="row">{e(x["h"])}</th><td>{e(x["etapa"])}</td><td>{e(x["onde"])}</td></tr>' for x in d["bncc"]["itens"]
    )
    fontes = "".join(
        "<li>"
        + " e ".join(
            f'<a href="{esc(l["u"], quote=True)}" target="_blank" rel="noopener noreferrer">{e(l["t"])}</a>' for l in f["links"]
        )
        + (f" {e(f['nota'])}" if f.get("nota") else "")
        + "</li>"
        for f in d["fontes"]
    )
    return f"""<main id="conteudo" class="ceu-main"><div class="ceu-wrap">
<header class="ceu-head">
<p class="ceu-eyebrow">Guia de campo · 33 constelações · 36 termos</p>
<h1 class="ceu-title ff-h">Céu <span>&amp; Glossário</span></h1>
<p class="ceu-lead">{e(d["abertura"]["texto"])}</p>
<p class="ceu-note">{e(d["latitude"])}</p>
<nav class="ceu-toc" aria-label="Nesta página"><a class="em-alta" href="#eventos">Eventos do céu</a><a href="#observar">Como observar</a><a href="#direcoes">Direção por direção</a><a href="#atlas">Veja as constelações</a><a href="#indigena">Céu indígena</a><a href="#glossario">Glossário</a><a href="#professor">Para o professor</a></nav>
</header>
<section id="eventos" class="ceu-sec" aria-labelledby="h-eventos"><h2 id="h-eventos" class="ff-h">{e(d["eventos"]["titulo"])}</h2>
<p>{e(d["eventos"]["intro"])}</p>{eventos}<p>{e(d["eventos"]["planetas"])}</p></section>
<section id="observar" class="ceu-sec" aria-labelledby="h-observar"><h2 id="h-observar" class="ff-h">Como observar</h2>
<p>{e(d["observar"]["intro"])}</p><ol class="passos">{passos}</ol><p>{e(d["observar"]["mao"])}</p></section>
<section id="direcoes" class="ceu-sec" aria-labelledby="h-direcoes"><h2 id="h-direcoes" class="ff-h">O céu de novembro e dezembro, direção por direção</h2>
<p>{e(d["ceu"]["intro"])}</p><div class="regs">{lista_regioes()}</div><p>{e(d["ceu"]["nota"])}</p></section>
{atlas(d["ceu"]["regioes"], e)}
<section id="indigena" class="ceu-sec" aria-labelledby="h-indigena"><h2 id="h-indigena" class="ff-h">O céu indígena: o Homem Velho</h2>
<p>{e(d["indigena"]["intro"])}</p><ul class="fatos">{indigena}</ul><p>{e(d["indigena"]["nota"])}</p></section>
<section id="glossario" class="ceu-sec" aria-labelledby="h-glossario"><h2 id="h-glossario" class="ff-h">Glossário</h2>
<p>{e(d["glossario"]["intro"])}</p><dl class="glos">{termos}</dl></section>
<section id="professor" class="ceu-sec" aria-labelledby="h-professor"><h2 id="h-professor" class="ff-h">Para o professor: vínculo com a BNCC</h2>
<p>{e(d["bncc"]["intro"])}</p>
<div class="tabela"><table><thead><tr><th scope="col">Habilidade</th><th scope="col">Etapa</th><th scope="col">Onde aparece nesta seção</th></tr></thead><tbody>{bncc}</tbody></table></div>
<p>{e(d["bncc"]["nota"])}</p></section>
<section class="ceu-sec" aria-labelledby="h-fontes"><h2 id="h-fontes" class="ff-h">Fontes</h2><ul class="fontes">{fontes}</ul>
<p class="ceu-note">{e(d["fontes_nota"])}</p>
<p class="ceu-note">As imagens do atlas são de Eckhard Slawik / NOIRLab, CC BY 4.0.</p></section>
</div></main>"""


# ---- Em breve ----------------------------------------------------------------
def em_breve():
    voltar = '<a class="cta" href="./">Voltar ao início</a> <a class="cta" href="modelos-astronomicos">Ver os Modelos Astronômicos</a>'
    secoes = "".join(
        f'<section id="{i}" class="soon" aria-labelledby="t-{i}"><div class="soon-card"><p class="soon-tag">Em construção</p>'
        f'<h1 id="t-{i}" class="ff-h">{esc(t)}</h1><p>{esc(d)}</p>{voltar}</div></section>'
        for i, t, d in EM_BREVE
    )
    padrao = (
        '<section id="geral" class="soon-default"><div class="soon-card"><p class="soon-tag">Em construção</p>'
        '<h1 class="ff-h">Esta seção chega em breve</h1><p>Estamos montando o conteúdo. Enquanto isso, explore os modelos astronômicos.</p>'
        '<a class="cta" href="modelos-astronomicos">Ver os Modelos Astronômicos</a></div></section>'
    )
    return f'<main id="conteudo"><div class="soon-main">{secoes}{padrao}</div></main>'


def trocar(texto, nome, novo):
    padrao = re.compile(rf"<!--{nome}:inicio-->.*?<!--{nome}:fim-->", re.S)
    if not padrao.search(texto):
        raise SystemExit(f"marcador {nome} não encontrado")
    return padrao.sub(lambda _: f"<!--{nome}:inicio-->\n{novo}\n<!--{nome}:fim-->", texto)


DOMINIO = "https://www.astrosvaldo.com.br"


def url_publica(arquivo):
    """index.html -> '/', newsletter.html -> '/newsletter' (endereço canônico, sem .html)."""
    nome = arquivo.removesuffix(".html")
    return "/" if nome == "index" else f"/{nome}"


def sitemap():
    # em-breve só reúne seções ainda vazias: fica fora, para o Google não indexar páginas sem conteúdo
    paginas = [a for a in PAGINAS if a != "em-breve.html"]
    linhas = "".join(f"  <url><loc>{DOMINIO}{url_publica(a)}</loc></url>\n" for a in paginas)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + linhas + "</urlset>\n"
    )


def robots():
    return f"User-agent: *\nAllow: /\n\nSitemap: {DOMINIO}/sitemap.xml\n"


def main():
    so_conferir = "--check" in sys.argv
    desatualizadas = []
    for arquivo, (atual, creditos) in PAGINAS.items():
        caminho = RAIZ / arquivo
        antigo = caminho.read_text(encoding="utf-8")
        novo = trocar(antigo, "shell-cabecalho", cabecalho(atual))
        novo = trocar(novo, "shell-rodape", rodape(creditos))
        if arquivo == "curiosidade.html":
            novo = trocar(novo, "curiosidade", curiosidade())
        if arquivo == "newsletter.html":
            novo = trocar(novo, "noticias", noticias())
        if arquivo == "ceu.html":
            novo = trocar(novo, "ceu", ceu())
        if arquivo == "em-breve.html":
            novo = trocar(novo, "em-breve", em_breve())
        if novo != antigo:
            desatualizadas.append(arquivo)
            if not so_conferir:
                caminho.write_text(novo, encoding="utf-8")
    for nome, texto in (("sitemap.xml", sitemap()), ("robots.txt", robots())):
        caminho = RAIZ / nome
        if not caminho.exists() or caminho.read_text(encoding="utf-8") != texto:
            desatualizadas.append(nome)
            if not so_conferir:
                caminho.write_text(texto, encoding="utf-8")
    if so_conferir:
        if desatualizadas:
            print("fora de dia:", ", ".join(desatualizadas))
            sys.exit(1)
        print("páginas em dia")
    else:
        print("atualizadas:", ", ".join(desatualizadas) or "nenhuma")


if __name__ == "__main__":
    main()
