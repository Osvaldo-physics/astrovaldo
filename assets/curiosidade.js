/* Curiosidade do Dia: escolhe a curiosidade pela data do aparelho de quem abre a página.
   A ordem (data/curiosidades.json) foi sorteada uma vez; cada dia avança uma posição e, depois
   da última, volta à primeira. */
(function () {
  var MARCAS = {
    atualizacao: ['Atualização', 'Algo mudou desde a edição original do livro, de 2016.'],
    correcao: ['Correção', 'O livro traz um dado errado neste ponto; aqui vai a versão corrigida.']
  };
  var DIA_MS = 86400000;

  var card = document.getElementById('cur-hoje');
  if (!card) return;

  function diasDesde(inicio, hoje) {
    var a = inicio.split('-');
    var ini = Date.UTC(+a[0], +a[1] - 1, +a[2]);
    var h = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    return Math.round((h - ini) / DIA_MS);
  }
  function dataLonga(d) {
    return d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function iso(d) {
    var m = d.getMonth() + 1, dia = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dia < 10 ? '0' : '') + dia;
  }
  function noDia(dados, dia) {
    var n = dados.ordem.length;
    return dados.itens[dados.ordem[((dia % n) + n) % n]];
  }
  /* Texto com cada trecho de fonte virando link, sem innerHTML. */
  function paraNos(it) {
    var frag = document.createDocumentFragment();
    var resto = it.texto;
    (it.links || []).forEach(function (l) {
      var i = resto.indexOf(l.t);
      if (i < 0) return;
      frag.appendChild(document.createTextNode(resto.slice(0, i)));
      var a = document.createElement('a');
      a.href = l.u; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.appendChild(document.createTextNode(l.t));
      var sr = document.createElement('span');
      sr.className = 'sr'; sr.textContent = ' (abre em nova aba)';
      a.appendChild(sr);
      frag.appendChild(a);
      resto = resto.slice(i + l.t.length);
    });
    frag.appendChild(document.createTextNode(resto));
    return frag;
  }
  function limpa(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function el(tag, cls, texto) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto) e.textContent = texto;
    return e;
  }

  function mostraHoje(it, hoje) {
    var t = card.querySelector('time');
    t.textContent = dataLonga(hoje);
    t.setAttribute('datetime', iso(hoje));
    var texto = card.querySelector('.cur-texto');
    limpa(texto); texto.appendChild(paraNos(it));
    Array.prototype.forEach.call(card.querySelectorAll('.cur-marca,.cur-nota'), function (e) { e.remove(); });
    var acoes = card.querySelector('.cur-acoes');
    if (it.marca) {
      var m = el('p', 'cur-marca');
      m.appendChild(el('b', '', MARCAS[it.marca][0] + '.'));
      m.appendChild(document.createTextNode(' ' + MARCAS[it.marca][1]));
      card.insertBefore(m, acoes);
    }
  }

  function mostraAnteriores(dados, dia, hoje) {
    var secao = document.getElementById('cur-anteriores');
    var lista = document.getElementById('cur-lista');
    var qtd = Math.min(dia, 7);
    if (qtd < 1) return;
    limpa(lista);
    for (var k = 1; k <= qtd; k++) {
      var d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - k);
      var li = el('li');
      var t = el('time', '', dataLonga(d));
      t.setAttribute('datetime', iso(d));
      var p = el('p');
      var ant = noDia(dados, dia - k);
      if (ant.marca) p.appendChild(el('b', 'cur-pre', MARCAS[ant.marca][0] + '. '));
      p.appendChild(paraNos(ant));
      li.appendChild(t); li.appendChild(p);
      lista.appendChild(li);
    }
    secao.hidden = false;
  }

  function compartilhar(it, hoje) {
    var btn = document.getElementById('cur-compartilhar');
    var aviso = document.getElementById('cur-aviso');
    var msg = it.texto + '\n\nCuriosidade do Dia · Astrosvaldo\n' + location.origin + location.pathname;
    btn.hidden = false;
    /* Com suporte, abre a janela que gera a imagem; sem suporte, segue compartilhando o texto. */
    if (window.AstroCompartilhar && AstroCompartilhar.funciona) {
      btn.onclick = function () { AstroCompartilhar.abrir(it.texto, hoje); };
      return;
    }
    btn.onclick = function () {
      if (navigator.share) {
        navigator.share({ title: 'Curiosidade do Dia · Astrosvaldo', text: msg }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(msg).then(function () { aviso.textContent = 'Copiado para a área de transferência.'; },
          function () { aviso.textContent = 'Não foi possível copiar.'; });
      }
    };
    if (!navigator.share && !navigator.clipboard) btn.hidden = true;
  }

  fetch('data/curiosidades.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (dados) {
      var hoje = new Date();
      var dia = Math.max(0, diasDesde(dados.inicio, hoje));
      var it = noDia(dados, dia);
      mostraHoje(it, hoje);
      mostraAnteriores(dados, dia, hoje);
      compartilhar(it, hoje);
    })
    .catch(function () { /* mantém a curiosidade que já veio na página */ });
})();
