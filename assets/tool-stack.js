// El abanico de herramientas de la portada. Sigue la receta «card-stack»: las
// cartas suben una a una (cada vez más seguidas), forman un mazo, el mazo se abre
// de golpe y la carta central sale hacia arriba. Tiempos en fotogramas a 30 fps.
(function () {
  var stack = document.querySelector(".stack");
  if (!stack || !window.IntersectionObserver) return;

  var list = stack.querySelector(".stack-list");
  var cards = [].slice.call(list.children);
  var faces = cards.map(function (c) { return c.querySelector(".tool-face"); });
  var caption = stack.querySelector(".stack-caption");
  var wide = window.matchMedia("(min-width: 1040px)");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var MID = (cards.length - 1) / 2;
  var END = 130;
  var selected = MID;
  var frame = 0;
  var started = false;

  // Muelle amortiguado (masa 1) de 0 a 1.
  function spring(f, start, damping, stiffness) {
    var t = (f - start) / 30;
    if (t <= 0) return 0;
    var w0 = Math.sqrt(stiffness);
    var z = damping / (2 * w0);
    if (z >= 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    var wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
  }

  // Entrada: intervalos grandes al principio y cortos al final.
  function startOf(i) {
    var x = i / (cards.length - 1);
    return 2 + 40 * (1 - Math.pow(1 - x, 2));
  }

  function draw(f) {
    if (!wide.matches) return;
    var u = list.clientWidth / 2040;
    var open = spring(f, 68, 20, 95);
    var tighten = 1 - 0.02 * Math.min(1, Math.max(0, (f - 62) / 10)) * (1 - Math.min(1, open));
    var dip = 0;
    cards.forEach(function (_, i) {
      var d = (f - startOf(i) - 6) / 9;
      if (d > 0 && d < 1) dip += 5 * Math.sin(Math.PI * d);
    });

    cards.forEach(function (card, i) {
      var k = i - MID;
      var p = spring(f, startOf(i), 13, 150);
      // Desorden fijo del mazo, como cartas apiladas a mano.
      var jr = Math.sin(i * 12.9898) * 3.2;
      var jx = Math.cos(i * 78.233) * 11;
      var rot = jr * (1 - open) + k * 6.5 * open + (i % 2 ? 9 : -9) * (1 - p);
      var x = jx * (1 - open) + k * 138 * open;
      var y = 820 * (1 - p) + dip * (1 - Math.min(1, open));
      card.style.transform =
        "translate(" + x * u + "px," + y * u + "px) rotate(" + rot + "deg) scale(" + tighten + ")";
      var pull = i === selected ? 72 * (f >= END ? 1 : spring(f, 96, 13, 150)) : 0;
      faces[i].style.transform = "translateY(" + -pull * u + "px)";
    });
  }

  function select(i) {
    selected = i;
    cards.forEach(function (c, n) { c.classList.toggle("is-on", n === i); });
    var name = document.createElement("strong");
    name.textContent = faces[i].querySelector("h3").textContent;
    caption.replaceChildren(name, faces[i].querySelector(".tool-short").textContent);
    if (frame >= END) draw(END);
  }

  function finish() {
    frame = END;
    stack.classList.add("is-ready");
    select(selected);
  }

  function play() {
    if (started) return;
    started = true;
    if (still.matches || !wide.matches) return finish();
    var t0;
    requestAnimationFrame(function tick(now) {
      if (frame >= END) return;
      if (t0 === undefined) t0 = now;
      frame = Math.min(END, ((now - t0) / 1000) * 30);
      if (frame >= 96) cards[MID].classList.add("is-on");
      draw(frame);
      if (frame < END) requestAnimationFrame(tick);
      else finish();
    });
  }

  function layout() {
    stack.classList.toggle("is-fan", wide.matches);
    if (!wide.matches) {
      cards.forEach(function (c, i) { c.style.transform = faces[i].style.transform = ""; });
      return;
    }
    draw(frame);
  }

  cards.forEach(function (card, i) {
    function on() { if (frame >= END) select(i); }
    // En el <li> y no en la cara: la cara sube al elegirla y el puntero oscilaría.
    card.addEventListener("pointerenter", on);
    faces[i].querySelector(".tool-open").addEventListener("click", function () {
      if (wide.matches) { finish(); select(i); }
      show(i);
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    card.addEventListener("focusin", function () { if (wide.matches) { finish(); select(i); } });
  });

  // ── El detalle ────────────────────────────────────────────────────────────
  var dialog = stack.querySelector(".tool-dialog");
  var shown = 0;

  function show(i) {
    shown = (i + cards.length) % cards.length;
    var face = faces[shown];
    dialog.querySelector(".tool-dialog-art").replaceChildren(face.querySelector(".art").cloneNode(true));
    dialog.querySelector(".tool-kicker").textContent = face.querySelector(".tool-kicker").textContent;
    dialog.querySelector("h3").textContent = face.querySelector("h3").textContent;
    var more = cards[shown].querySelector(".tool-more").cloneNode(true);
    dialog.querySelector(".tool-dialog-text").replaceChildren.apply(
      dialog.querySelector(".tool-dialog-text"), [].slice.call(more.children));
  }

  dialog.addEventListener("click", function (e) {
    // El propio <dialog> sólo recibe el clic cuando cae fuera, en el telón.
    var r = dialog.getBoundingClientRect();
    var outside = e.target === dialog &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest(".tool-close")) return dialog.close();
    var step = e.target.closest("[data-step]");
    if (step) show(shown + Number(step.dataset.step));
  });
  dialog.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") show(shown - 1);
    if (e.key === "ArrowRight") show(shown + 1);
  });

  stack.classList.add("is-js");
  layout();
  caption.textContent = "";
  wide.addEventListener("change", function () {
    if (started) finish();
    layout();
  });
  window.addEventListener("resize", function () { draw(frame); });

  new IntersectionObserver(function (entries, observer) {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    play();
  }, { threshold: 0.4 }).observe(stack.querySelector(".stack-stage"));
})();
