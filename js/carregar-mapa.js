// Carrega o MapLibre (CSS + JS) e depois o mapa só quando a seção #mapa está perto da tela.
// Assim a primeira visita não baixa a biblioteca (cerca de 200 KB) antes de precisar dela.
(function () {
  var secao = document.getElementById('mapa');
  if (!secao) return;
  var iniciado = false;
  var observador = null;

  function iniciar() {
    if (iniciado) return;
    iniciado = true;
    if (observador) observador.disconnect();
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
    document.head.appendChild(css);
    var lib = document.createElement('script');
    lib.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
    lib.onload = function () {
      var mapa = document.createElement('script');
      mapa.src = 'js/mapa.js?v=2';
      document.body.appendChild(mapa);
    };
    document.head.appendChild(lib);
  }

  if ('IntersectionObserver' in window) {
    observador = new IntersectionObserver(function (entradas) {
      if (entradas.some(function (e) { return e.isIntersecting; })) iniciar();
    }, { rootMargin: '500px 0px' });
    observador.observe(secao);
  } else {
    iniciar();
  }
  // Segurança: se alguém interagir com o mapa antes, carrega na hora
  secao.addEventListener('pointerdown', iniciar, { once: true });
  secao.addEventListener('focusin', iniciar, { once: true });
})();
