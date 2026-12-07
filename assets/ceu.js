/* Atlas de constelações da página Céu & Glossário: troca a foto, liga e desliga o desenho. */
(() => {
  const ui = document.getElementById("atlas-ui");
  if (!ui) return;
  const dados = JSON.parse(document.getElementById("atlas-dados").textContent);
  const $ = (id) => document.getElementById(id);
  const stage = $("atlas-stage"), foto = $("atlas-foto"), linhas = $("atlas-linhas"), ov = $("atlas-ov");
  const sel = $("atlas-sel"), tog = $("atlas-tog");
  const cache = new Map();
  let atual = dados.findIndex((c) => c.slug === sel.value);
  let pedido = 0;

  const overlay = (slug) => {
    if (!cache.has(slug)) {
      cache.set(slug, fetch(`assets/atlas/${slug}.svg`).then((r) => (r.ok ? r.text() : "")).catch(() => ""));
    }
    return cache.get(slug);
  };

  function mostrar(i) {
    atual = (i + dados.length) % dados.length;
    const c = dados[atual], meu = ++pedido;
    sel.value = c.slug;
    foto.src = `assets/atlas/${c.slug}-clean.webp`;
    foto.alt = `Fotografia do céu com a constelação ${c.latim} no centro`;
    linhas.src = `assets/atlas/${c.slug}-lines.webp`;
    $("atlas-latim").textContent = c.latim;
    $("atlas-pt").textContent = `${c.pt} · ${c.sigla}`;
    $("atlas-nota").textContent = c.nota;
    $("atlas-fonte").href = c.fonte;
    overlay(c.slug).then((svg) => {
      if (meu === pedido) ov.innerHTML = svg;
    });
  }

  const desenho = (on) => {
    stage.classList.toggle("lines", on);
    tog.setAttribute("aria-pressed", on);
  };

  sel.addEventListener("change", () => mostrar(dados.findIndex((c) => c.slug === sel.value)));
  $("atlas-prev").addEventListener("click", () => mostrar(atual - 1));
  $("atlas-next").addEventListener("click", () => mostrar(atual + 1));
  tog.addEventListener("click", () => desenho(tog.getAttribute("aria-pressed") !== "true"));

  document.querySelectorAll(".ver").forEach((b) =>
    b.addEventListener("click", () => {
      mostrar(dados.findIndex((c) => c.slug === b.dataset.s));
      ui.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start" });
      sel.focus({ preventScroll: true });
    })
  );

  overlay(dados[atual].slug).then((svg) => (ov.innerHTML = svg));
})();
