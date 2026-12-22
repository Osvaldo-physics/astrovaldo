/* Botão "Compartilhar" em cada notícia da página Newsletter / Notícias.
   Lê as notícias que já estão na página, então vale também para as que entrarem depois.

   Duas opções: o link da notícia no site, com uma síntese, e a imagem para stories e feed.
   A imagem vem de compartilhar.js, carregado antes; em navegador sem suporte, a opção não aparece. */
(function () {
  'use strict';

  var LIMITE = 280; /* tamanho da síntese, em letras; sempre termina em frase completa */
  var canonico = document.querySelector('link[rel=canonical]');
  var PAGINA = canonico ? canonico.href : location.origin + location.pathname;
  var ICONE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
  var temImagem = !!(window.AstroCompartilhar && window.AstroCompartilhar.funciona);
  var aberto = null;

  function texto(el) { return el ? el.textContent.trim().replace(/\s+/g, ' ') : ''; }

  /* "Luas de Haumea indicam…" vira "luas-de-haumea-indicam": o endereço de cada notícia na página */
  function endereco(titulo) {
    var s = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return s.length > 60 ? s.slice(0, 61).replace(/-[^-]*$/, '') : s;
  }

  /* As primeiras frases completas do resumo, até o limite */
  function sintese(resumo) {
    var frases = resumo.replace(/([.!?]["”)]?) (?=["“(]?[A-ZÀ-Ý0-9])/g, '$1\n').split('\n');
    /* "Vera C. Rubin": inicial de nome não termina frase */
    for (var j = frases.length - 2; j >= 0; j--) {
      if (/(^|\s)[A-Z]\.$/.test(frases[j])) frases.splice(j, 2, frases[j] + ' ' + frases[j + 1]);
    }
    var s = frases[0];
    for (var i = 1; i < frases.length && (s + ' ' + frases[i]).length <= LIMITE; i++) s += ' ' + frases[i];
    return s;
  }

  function fecha(devolveFoco) {
    if (!aberto) return;
    aberto.menu.hidden = true;
    aberto.botao.setAttribute('aria-expanded', 'false');
    if (devolveFoco) aberto.botao.focus();
    aberto = null;
  }

  function abre(botao, menu) {
    fecha();
    menu.hidden = false;
    menu.classList.remove('ncmp-acima');
    var r = menu.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8 && botao.getBoundingClientRect().top > r.height + 130) menu.classList.add('ncmp-acima');
    botao.setAttribute('aria-expanded', 'true');
    aberto = { botao: botao, menu: menu };
  }

  function copia(msg, avisa) {
    var falhou = function () { avisa('Não foi possível copiar.'); };
    if (!navigator.clipboard) return falhou();
    navigator.clipboard.writeText(msg).then(function () { avisa('Síntese e link copiados.'); }, falhou);
  }

  function mandaLink(n, avisa) {
    var msg = n.titulo + '\n\n' + n.sintese + '\n\n';
    if (!navigator.share) return copia(msg + n.link, avisa);
    navigator.share({ title: n.titulo, text: msg, url: n.link }).catch(function (e) {
      if (e.name !== 'AbortError') copia(msg + n.link, avisa);
    });
  }

  function monta(artigo, i, usados) {
    var rodape = artigo.querySelector('.nsrc');
    var ler = rodape && rodape.querySelector('a');
    var titulo = texto(artigo.querySelector('h2'));
    if (!ler || !titulo) return;

    if (!artigo.id) {
      var base = endereco(titulo) || 'noticia', id = base, k = 2;
      while (usados[id] || document.getElementById(id)) id = base + '-' + k++;
      artigo.id = id;
    }
    usados[artigo.id] = true;

    var resumo = texto(artigo.querySelector('p:not(.caut)'));
    var n = {
      titulo: titulo, resumo: resumo, sintese: sintese(resumo),
      tema: texto(artigo.querySelector('.chip')), fonte: texto(rodape.querySelector('span')),
      link: PAGINA + '#' + artigo.id, materia: ler.href
    };

    var acoes = document.createElement('div');
    acoes.className = 'ncmp-acoes';
    acoes.innerHTML =
      '<div class="ncmp"><button type="button" class="ncmp-botao" aria-expanded="false" aria-controls="ncmp-' + i + '">' + ICONE +
      '<span class="ncmp-rotulo">Compartilhar</span></button>' +
      '<div class="ncmp-menu" id="ncmp-' + i + '" hidden>' +
      '<button type="button" data-a="link">' + (navigator.share ? 'Compartilhar link' : 'Copiar link') + '<small>Com a síntese da notícia</small></button>' +
      (temImagem ? '<button type="button" data-a="imagem">Compartilhar imagem<small>Para stories e feed</small></button>' : '') + '</div></div>' +
      '<span class="ncmp-aviso" role="status"></span>';
    rodape.insertBefore(acoes, ler);
    acoes.insertBefore(ler, acoes.lastChild);

    var botao = acoes.querySelector('.ncmp-botao'), menu = acoes.querySelector('.ncmp-menu');
    var aviso = acoes.querySelector('.ncmp-aviso'), imagem = menu.querySelector('[data-a=imagem]'), relogio;

    function avisa(t) {
      aviso.textContent = t;
      clearTimeout(relogio);
      relogio = setTimeout(function () { aviso.textContent = ''; }, 4000);
    }
    botao.onclick = function () { aberto && aberto.menu === menu ? fecha() : abre(botao, menu); };
    menu.querySelector('[data-a=link]').onclick = function () { fecha(true); mandaLink(n, avisa); };
    if (imagem) imagem.onclick = function () {
      fecha(true);
      var partes = n.fonte.split(' · ');
      window.AstroCompartilhar.abrirNoticia({
        tema: n.tema || 'Astronomia', titulo: n.titulo,
        fonte: partes.slice(0, -1).join(' · ') || partes[0],
        data: partes.length > 1 ? partes[partes.length - 1] : '',
        link: n.materia
      });
    };
  }

  /* Quem chega por um link compartilhado cai direto na notícia */
  function vaiParaNoticia() {
    var alvo = location.hash && document.getElementById(location.hash.slice(1));
    if (!alvo || !alvo.classList.contains('news')) return;
    var topo = document.querySelector('.sitehdr'); /* o cabeçalho fixo é mais alto no celular */
    if (topo) alvo.style.scrollMarginTop = topo.offsetHeight + 14 + 'px';
    var mexeu = false;
    var vai = function () { if (!mexeu) alvo.scrollIntoView({ behavior: 'instant', block: 'start' }); };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (e) {
      addEventListener(e, function () { mexeu = true; }, { once: true, passive: true });
    });
    vai();
    addEventListener('load', vai, { once: true });
    if (document.fonts) document.fonts.ready.then(vai);
  }

  var usados = {};
  document.querySelectorAll('article.news').forEach(function (a, i) { monta(a, i, usados); });
  document.addEventListener('pointerdown', function (e) {
    if (aberto && !aberto.menu.parentNode.contains(e.target)) fecha();
  });
  document.addEventListener('focusin', function (e) {
    if (aberto && !aberto.menu.parentNode.contains(e.target)) fecha();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecha(true); });
  vaiParaNoticia();
})();
