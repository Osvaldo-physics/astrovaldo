/* Cursor em forma de estrela. Só aparece com mouse (ignora toque) e é criado aqui
   para não repetir a marcação em cada página. */
(function () {
  'use strict';
  var el = document.createElement('div');
  el.id = 'star-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div id="star-cursor-in"><div class="sc-glow"></div><div class="sc-h"></div><div class="sc-v"></div><div class="sc-dot"></div></div>';
  document.body.appendChild(el);
  var inner = el.firstChild;

  /* <dialog> aberto com showModal() vai para a "camada superior" do navegador e cobre qualquer z-index.
     Como popover, a estrela também entra nessa camada e volta ao topo a cada janela que abre. */
  var camada = typeof el.showPopover === 'function';
  var subida = null;
  if (camada) {
    el.popover = 'manual';
    try { el.showPopover(); } catch (e) { camada = false; }
  }
  function sobe() {
    if (!camada) return;
    var modal = document.querySelector('dialog:modal');
    if (modal === subida) return;
    subida = modal;
    if (modal) { try { el.hidePopover(); el.showPopover(); } catch (e) { /* segue por baixo */ } }
  }

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    document.body.setAttribute('data-star', '1');
    sobe();
    el.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
    el.style.opacity = '1';
    var t = e.target;
    inner.style.transform = t && t.closest && t.closest('a,button') ? 'scale(1.8)' : 'scale(1)';
  }, { passive: true });

  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget) el.style.opacity = '0';
  });
})();
