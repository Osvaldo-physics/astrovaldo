/* Compartilhar a Curiosidade do Dia e as notícias como imagem.
   Desenha o card num <canvas> no próprio navegador, sem servidor e sem biblioteca.
   Uso: AstroCompartilhar.abrir('texto da curiosidade', new Date())
        AstroCompartilhar.abrirNoticia({ tema, titulo, fonte, data, link }) */
(function () {
  'use strict';

  var BASE = document.currentScript.src.replace(/[^/]*$/, '');
  var FUNDO = '#0B0D17', TEXTO = '#F8F9FA', CIANO = '#4CC9F0', APOIO = '#B9BEC9', FIO = '#2A3550';
  var L = 1080, MARGEM = 84, LARG = L - MARGEM * 2;

  /* topo/base: respiro do card. Nos Stories, o topo fica abaixo do nome do perfil e o rodapé vai no pé da imagem.
     lua / luaMing: [x, y, raio]. Na fase minguante o lado claro fica à direita, então a Lua
     entra inteira no quadro para ele não ser cortado. */
  var FORMATOS = {
    stories:  { rotulo: 'Stories',  prop: '9:16', h: 1920, topo: 250, base: 100, logo: 400, titulo: 44, letra: [104, 48], vaoTexto: 36, vaoRodape: 72, vaoFio: 32, lua: [890, 790, 530], luaMing: [690, 780, 400] },
    feed:     { rotulo: 'Feed',     prop: '4:5',  h: 1350, topo: 84,  base: 84,  logo: 360, titulo: 44, letra: [92, 46],  vaoTexto: 36, vaoRodape: 60, vaoFio: 32, lua: [915, 350, 400], luaMing: [735, 340, 320] },
    quadrado: { rotulo: 'Quadrado', prop: '1:1',  h: 1080, topo: 72,  base: 72,  logo: 350, titulo: 40, letra: [80, 42],  vaoTexto: 26, vaoRodape: 44, vaoFio: 26, lua: [905, 240, 325], luaMing: [785, 245, 265] }
  };

  var ICONES = {
    instagram: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
    shorts: 'm18.931 9.99-1.441-.601 1.717-.913a4.48 4.48 0 0 0 1.874-6.078 4.506 4.506 0 0 0-6.09-1.874L4.792 5.929a4.504 4.504 0 0 0-2.402 4.193 4.521 4.521 0 0 0 2.666 3.904c.036.012 1.442.6 1.442.6l-1.706.901a4.51 4.51 0 0 0-2.369 3.967A4.528 4.528 0 0 0 6.93 24c.725 0 1.437-.174 2.08-.508l10.21-5.406a4.494 4.494 0 0 0 2.39-4.192 4.525 4.525 0 0 0-2.678-3.904ZM9.597 15.19V8.824l6.007 3.184z',
    tiktok: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z'
  };

  /* ---------- Lua ---------- */
  /* Ângulo entre a Lua e o Sol vistos da Terra, em graus: 0 nova, 90 crescente, 180 cheia,
     270 minguante. Fórmula resumida de Meeus, com erro abaixo de 1 grau. */
  function elongacao(data) {
    var r = Math.PI / 180;
    var T = (data.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
    var D = 297.8501921 + 445267.1114034 * T;
    var M = (357.5291092 + 35999.0502909 * T) * r;
    var m = (134.9633964 + 477198.8675055 * T) * r;
    var F = (93.272095 + 483202.0175233 * T) * r;
    var d = D * r;
    var e = D + 6.289 * Math.sin(m) + 1.274 * Math.sin(2 * d - m) + 0.658 * Math.sin(2 * d) +
      0.214 * Math.sin(2 * m) - 0.186 * Math.sin(M) - 0.114 * Math.sin(2 * F) - 1.915 * Math.sin(M);
    return ((e % 360) + 360) % 360;
  }
  function faseDoDia(data) {
    var noite = new Date(data.getFullYear(), data.getMonth(), data.getDate(), 21);
    var e = elongacao(noite);
    return { graus: e, arquivo: BASE + 'lua/' + ('0' + Math.round(e / 12) % 30).slice(-2) + '.webp' };
  }

  /* ---------- Carregamento ---------- */
  var cache = {};
  function imagem(url) {
    if (!cache[url]) {
      cache[url] = new Promise(function (ok, falha) {
        var i = new Image();
        i.onload = function () { ok(i); };
        i.onerror = function () { delete cache[url]; falha(new Error('imagem: ' + url)); };
        i.src = url;
      });
    }
    return cache[url];
  }
  function fontes() {
    return Promise.all([
      document.fonts.load('500 44px "Space Grotesk"', 'Curiosidade'),
      document.fonts.load('400 32px Inter', 'dezembro'),
      document.fonts.load('500 66px Inter', 'ação')
    ]).catch(function () { /* sem a fonte da web, usa a do sistema */ });
  }

  /* ---------- Desenho ---------- */
  function fonte(c, peso, px, familia, espaco) {
    c.font = peso + ' ' + px + 'px ' + familia + ', system-ui, sans-serif';
    if ('letterSpacing' in c) c.letterSpacing = (espaco || 0) * px + 'px';
  }
  /* Espaço que não quebra: "10 mil", "5 km/h", "HD 209458 b" e o artigo que abre a frase. */
  function prende(texto) {
    return texto.trim().replace(/\s+/g, ' ')
      .replace(/(\d) (?=(mil|milh|bilh|trilh|km|anos|metros|horas|dias|vezes|%))/g, '$1\u00A0')
      .replace(/(mil) (?=km)/g, '$1\u00A0')
      .replace(/(\d) (?=[b-df-np-z]([ ,.;:]|$))/g, '$1\u00A0')
      .replace(/([.:?!] [OAE]s?) /g, '$1\u00A0');
  }
  function quebra(c, texto, larg) {
    var linhas = [], atual = '';
    prende(texto).split(' ').forEach(function (p) {
      var t = atual ? atual + ' ' + p : p;
      if (atual && c.measureText(t).width > larg) { linhas.push(atual); atual = p; } else atual = t;
    });
    if (atual) linhas.push(atual);
    /* evita uma palavra curta sozinha na última linha */
    var n = linhas.length;
    if (n > 1 && linhas[n - 1].indexOf(' ') < 0) {
      var ant = linhas[n - 2].split(' ');
      if (ant.length > 2) {
        var nova = ant[ant.length - 1] + ' ' + linhas[n - 1];
        if (c.measureText(nova).width <= larg) { ant.pop(); linhas[n - 2] = ant.join(' '); linhas[n - 1] = nova; }
      }
    }
    return linhas;
  }
  /* Maior letra que cabe em 5 linhas; só os textos mais longos passam disso, na letra mínima. */
  function ajusta(c, texto, f) {
    for (var px = f.letra[0]; px >= f.letra[1]; px -= 2) {
      fonte(c, 500, px, 'Inter', -0.022);
      var linhas = quebra(c, texto, LARG);
      var cabe = linhas.every(function (l) { return c.measureText(l).width <= LARG; });
      if ((cabe && linhas.length <= 5) || px - 2 < f.letra[1]) return { px: px, linhas: linhas };
    }
  }
  /* y = topo da caixa da linha, como no CSS */
  function escreve(c, texto, x, y, px, entrelinha, cor, alinha) {
    var m = c.measureText(texto);
    var sobe = m.fontBoundingBoxAscent || px * 0.97, desce = m.fontBoundingBoxDescent || px * 0.24;
    c.fillStyle = cor; c.textAlign = alinha || 'left'; c.textBaseline = 'alphabetic';
    c.fillText(texto, x, y + (px * entrelinha - sobe - desce) / 2 + sobe);
  }
  function icone(c, d, x, y, lado) {
    c.save(); c.translate(x, y); c.scale(lado / 24, lado / 24); c.fillStyle = TEXTO; c.fill(new Path2D(d)); c.restore();
  }

  function dataLonga(d) { return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  /* Diminui a letra até a linha caber na largura, sem passar do mínimo. */
  function cabe(c, texto, peso, px, min, familia, espaco) {
    for (; px > min; px -= 2) { fonte(c, peso, px, familia, espaco); if (c.measureText(texto).width <= LARG) return px; }
    fonte(c, peso, min, familia, espaco); return min;
  }

  /* opc: rotulo (linha ciano), linha2 (linha cinza) e site (rodapé). Sem opc, é a Curiosidade do Dia. */
  function desenha(nome, texto, data, opc) {
    opc = opc || {};
    var rotulo = opc.rotulo || 'Curiosidade do Dia', linha2 = opc.linha2 || dataLonga(data), site = opc.site || 'astrosvaldo.com.br';
    var f = FORMATOS[nome], fase = faseDoDia(data);
    return Promise.all([imagem(BASE + 'logo.svg'), imagem(fase.arquivo), fontes()]).then(function (r) {
      var logo = r[0], lua = r[1];
      var tela = document.createElement('canvas'); tela.width = L; tela.height = f.h;
      var c = tela.getContext('2d');
      c.fillStyle = FUNDO; c.fillRect(0, 0, L, f.h);

      var p = fase.graus > 225 ? f.luaMing : f.lua;
      c.drawImage(lua, p[0] - p[2], p[1] - p[2], p[2] * 2, p[2] * 2);

      /* de baixo para cima: o texto cresce e empurra o título */
      var t = ajusta(c, texto, f), alt = t.linhas.length * t.px * 1.24;
      var yRodape = f.h - f.base - 40, yFio = yRodape - f.vaoFio - 2;
      var yTexto = yFio - f.vaoRodape - alt, yData = yTexto - f.vaoTexto - 32 * 1.3;
      var yTitulo = yData - 8 - f.titulo * 1.15, yVeu = yTitulo - 220;

      var v = c.createLinearGradient(0, yVeu, 0, yVeu + 340);
      v.addColorStop(0, 'rgba(11,13,23,0)'); v.addColorStop(200 / 340, 'rgba(11,13,23,.86)'); v.addColorStop(1, FUNDO);
      c.fillStyle = v; c.fillRect(0, yVeu, L, f.h - yVeu);

      c.drawImage(logo, MARGEM, f.topo, f.logo, f.logo * 120 / 1030);

      var pxR = cabe(c, rotulo, 500, f.titulo, 32, '"Space Grotesk"', -0.01);
      escreve(c, rotulo, MARGEM, yTitulo + (f.titulo - pxR) * 1.15, pxR, 1.15, CIANO);
      var px2 = cabe(c, linha2, 400, 32, 26, 'Inter');
      escreve(c, linha2, MARGEM, yData, px2, 32 * 1.3 / px2, APOIO);
      fonte(c, 500, t.px, 'Inter', -0.022);
      t.linhas.forEach(function (l, i) { escreve(c, l, MARGEM, yTexto + i * t.px * 1.24, t.px, 1.24, TEXTO); });

      c.fillStyle = FIO; c.fillRect(MARGEM, yFio, LARG, 2);
      icone(c, ICONES.instagram, MARGEM, yRodape, 40);
      icone(c, ICONES.tiktok, MARGEM + 56, yRodape, 40);
      icone(c, ICONES.shorts, MARGEM + 112, yRodape, 40);
      /* o endereço das notícias é mais longo: diminui a letra até sobrar um vão entre os dois textos */
      var pxS = 34;
      do { fonte(c, 500, pxS, 'Inter'); }
      while (168 + c.measureText('@oastrosvaldo').width + 44 + c.measureText(site).width > LARG && --pxS > 26);
      escreve(c, '@oastrosvaldo', MARGEM + 168, yRodape - 0.4, pxS, 40.8 / pxS, TEXTO);
      escreve(c, site, L - MARGEM, yRodape - 0.4, pxS, 40.8 / pxS, TEXTO, 'right');

      return new Promise(function (ok, falha) {
        tela.toBlob(function (b) { b ? ok(b) : falha(new Error('toBlob')); }, 'image/png');
      });
    });
  }

  /* ---------- Janela ---------- */
  var janela, ui = {}, atual = null, pedido = 0;

  function monta() {
    janela = document.createElement('dialog');
    janela.className = 'cmp';
    janela.setAttribute('aria-labelledby', 'cmp-titulo');
    var formatos = Object.keys(FORMATOS).map(function (k) {
      var f = FORMATOS[k];
      return '<label class="cmp-op"><input type="radio" name="cmp-formato" value="' + k + '">' +
        '<span><i class="cmp-forma cmp-' + k + '" aria-hidden="true"></i>' + f.rotulo + ' <small>' + f.prop + '</small></span></label>';
    }).join('');
    janela.innerHTML =
      '<div class="cmp-in">' +
      '<header class="cmp-topo"><h2 id="cmp-titulo" class="ff-h">Compartilhar</h2>' +
      '<button type="button" class="cmp-x" aria-label="Fechar"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>' +
      '<div class="cmp-palco"><img class="cmp-img" alt=""><p class="cmp-msg"></p></div>' +
      '<div class="cmp-lado"><fieldset class="cmp-formatos"><legend>Formato</legend>' + formatos + '</fieldset>' +
      '<div class="cmp-acoes"><button type="button" class="cmp-b cmp-b1" data-a="principal"></button>' +
      '<button type="button" class="cmp-b cmp-b2" data-a="baixar">Baixar imagem</button>' +
      '<button type="button" class="cmp-b cmp-b3" data-a="copiar">Copiar texto</button></div>' +
      '<p class="cmp-aviso" role="status"></p></div></div>';
    document.body.appendChild(janela);
    ui = {
      palco: janela.querySelector('.cmp-palco'), img: janela.querySelector('.cmp-img'), msg: janela.querySelector('.cmp-msg'),
      b1: janela.querySelector('[data-a=principal]'), baixar: janela.querySelector('[data-a=baixar]'),
      copiar: janela.querySelector('[data-a=copiar]'), aviso: janela.querySelector('.cmp-aviso')
    };
    janela.querySelector('.cmp-x').onclick = function () { janela.close(); };
    janela.addEventListener('click', function (e) { if (e.target === janela) janela.close(); });
    janela.addEventListener('change', function (e) { if (e.target.name === 'cmp-formato') gera(e.target.value); });
    janela.addEventListener('close', function () { pedido++; solta(); });
    ui.baixar.onclick = function () { if (janela.dataset.estado === 'pronto') baixa(); };
    ui.copiar.onclick = copia;
    ui.b1.onclick = function () {
      if (!atual) return;
      if (janela.dataset.estado === 'erro') gera(atual.formato);
      else if (janela.dataset.estado === 'pronto') (atual.compartilha ? compartilha : baixa)();
    };
  }
  function solta() { if (atual && atual.url) { URL.revokeObjectURL(atual.url); atual.url = null; } }

  function estado(e) {
    janela.dataset.estado = e;
    ui.palco.setAttribute('aria-busy', e === 'gerando');
    ui.b1.setAttribute('aria-disabled', e === 'gerando');
    ui.baixar.hidden = e === 'erro' || !atual.compartilha;
    ui.baixar.setAttribute('aria-disabled', e === 'gerando');
    ui.msg.textContent = e === 'gerando' ? 'Gerando imagem…' : e === 'erro' ? 'Não deu para gerar a imagem. Tente de novo ou copie o texto.' : '';
    ui.b1.textContent = e === 'gerando' ? 'Gerando imagem…' : e === 'erro' ? 'Tentar de novo' : atual.compartilha ? 'Compartilhar imagem' : 'Baixar imagem';
    ui.aviso.textContent = e === 'erro' ? ui.msg.textContent : '';
  }

  function gera(nome) {
    var meu = ++pedido;
    solta();
    atual.formato = nome;
    ui.palco.style.setProperty('--prop', L / FORMATOS[nome].h);
    estado('gerando');
    desenha(nome, atual.texto, atual.data, atual.opc).then(function (blob) {
      if (meu !== pedido) return;
      var d = atual.data, dois = function (n) { return ('0' + n).slice(-2); };
      var arq = 'astrosvaldo-' + (atual.prefixo || '') + d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()) + '-' + nome + '.png';
      atual.blob = blob; atual.nome = arq; atual.url = URL.createObjectURL(blob);
      if (atual.compartilha) atual.arquivo = new File([blob], arq, { type: 'image/png' });
      ui.img.src = atual.url;
      ui.img.alt = 'Prévia do card: ' + atual.texto;
      estado('pronto');
    }).catch(function () { if (meu === pedido) estado('erro'); });
  }

  function compartilha() {
    navigator.share({ files: [atual.arquivo] }).catch(function (e) {
      if (e.name !== 'AbortError') ui.aviso.textContent = 'O compartilhamento não abriu. Baixe a imagem e poste pelo aplicativo.';
    });
  }
  function baixa() {
    var a = document.createElement('a');
    a.href = atual.url; a.download = atual.nome;
    document.body.appendChild(a); a.click(); a.remove();
    ui.aviso.textContent = 'Imagem baixada.';
  }
  function copia() {
    var msg = atual.copia || atual.texto + '\n\nCuriosidade do Dia · Astrosvaldo\n' + location.origin + location.pathname;
    var falhou = function () { ui.aviso.textContent = 'Não foi possível copiar.'; };
    if (!navigator.clipboard) return falhou();
    navigator.clipboard.writeText(msg).then(function () { ui.aviso.textContent = 'Texto copiado.'; }, falhou);
  }

  /* O aparelho consegue mandar um PNG para outro aplicativo? */
  function mandaImagem() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })); }
    catch (e) { return false; }
  }

  function mostra(dados) {
    if (!janela) monta();
    atual = dados; atual.compartilha = mandaImagem();
    janela.querySelector('input[value=stories]').checked = true;
    janela.showModal();
    gera('stories');
  }

  window.AstroCompartilhar = {
    funciona: !!(window.HTMLDialogElement && window.Path2D && document.fonts && HTMLCanvasElement.prototype.toBlob),
    abrir: function (texto, data) { mostra({ texto: texto, data: data }); },
    /* n: { tema, titulo, fonte, data, link }, como aparecem na página de notícias.
       A Lua é a do dia em que a pessoa compartilha; a data escrita é a da notícia. */
    abrirNoticia: function (n) {
      var fonte = n.fonte.replace(/\s*\(via [^)]*\)/, ''), quando = n.data;
      var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(quando);
      if (m) quando = dataLonga(new Date(+m[3], m[2] - 1, +m[1]));
      var tema = n.tema.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      mostra({
        texto: n.titulo, data: new Date(), prefixo: 'noticia-' + (tema ? tema + '-' : ''),
        opc: { rotulo: 'Notícia · ' + n.tema, linha2: fonte + ' · ' + quando, site: 'astrosvaldo.com.br/newsletter' },
        copia: n.titulo + '\n\nFonte: ' + n.fonte + ' · ' + n.data + (n.link ? '\n' + n.link : '') +
          '\n\nNotícias · Astrosvaldo\n' + location.origin + location.pathname
      });
    },
    /* para testes */
    desenha: desenha, elongacao: elongacao
  };
})();
