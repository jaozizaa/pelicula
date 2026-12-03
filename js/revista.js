// Leitor da revista com animação de virar página (StPageFlip)
(function () {
  var TOTAL = 72;                       // número de páginas em img/revista/
  var PASTA = 'img/revista/pagina-';    // pagina-01.webp, pagina-02.jpg ...
  var LARG = 1100, ALT = 1001;          // proporção da página: 22 (L) × 20 (A) cm

  var livroEl = document.getElementById('livro');
  if (!livroEl) return;
  if (!window.St || !window.St.PageFlip) {
    livroEl.innerHTML = '<p class="revista__aviso">Não foi possível carregar o leitor.</p>';
    return;
  }

  function arquivo(i) { return PASTA + String(i + 1).padStart(2, '0') + '.webp?v=3'; }

  // Cria as páginas (as imagens só carregam quando estão perto da página atual)
  var paginas = [];
  for (var i = 0; i < TOTAL; i++) {
    var pg = document.createElement('div');
    pg.className = 'revista__pagina';
    if (i === 0 || i === TOTAL - 1) pg.setAttribute('data-density', 'hard'); // capa e contracapa duras
    var img = document.createElement('img');
    img.alt = 'Página ' + (i + 1);
    img.decoding = 'async';
    img.draggable = false;
    img.dataset.src = arquivo(i);
    pg.appendChild(img);
    livroEl.appendChild(pg);
    paginas.push(img);
  }

  function carregarPerto(indice) {
    for (var j = Math.max(0, indice - 4); j <= Math.min(TOTAL - 1, indice + 6); j++) {
      var im = paginas[j];
      if (im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; }
    }
  }
  carregarPerto(0);

  var livro = new St.PageFlip(livroEl, {
    width: LARG,
    height: ALT,
    size: 'stretch',
    minWidth: 280,
    maxWidth: 2200,
    minHeight: 255,
    maxHeight: 2000,
    showCover: true,
    usePortrait: true,
    autoSize: true,
    maxShadowOpacity: 0.3,
    flippingTime: 820,
    // As páginas só viram pelas setas (botões e teclado): sem animação ao passar o mouse, clicar ou arrastar
    useMouseEvents: false,
    showPageCorners: false
  });
  livro.loadFromHTML(document.querySelectorAll('#livro .revista__pagina'));

  // Virada de página com ease-in-out (o StPageFlip anima em velocidade constante).
  // Os quadros da animação são reordenados pela curva: começa e termina devagar.
  (function () {
    var render = livro.getRender && livro.getRender();
    if (!render || typeof render.startAnimation !== 'function') return;
    var original = render.startAnimation.bind(render);
    function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    render.startAnimation = function (quadros, duracao, aoTerminar) {
      var n = quadros.length;
      if (n > 2) {
        quadros = quadros.map(function (_, i) {
          return quadros[Math.round(easeInOut(i / (n - 1)) * (n - 1))];
        });
      }
      return original(quadros, duracao, aoTerminar);
    };
  })();

  // Controles
  var contador = document.getElementById('revista-contador');
  var anterior = document.getElementById('revista-anterior');
  var proxima = document.getElementById('revista-proxima');
  var telaCheia = document.getElementById('revista-tela-cheia');
  var secao = document.getElementById('revista');

  function atualizar(indice) {
    carregarPerto(indice);
    // Decodifica de antemão as páginas vizinhas (virar na vista vertical é instantâneo)
    [indice - 1, indice + 1, indice + 2].forEach(function (j) {
      var im = paginas[j];
      if (im && im.src && im.decode) im.decode().catch(function () {});
    });
    var retrato = livro.getOrientation() === 'portrait';
    var atual;
    if (retrato || indice === 0 || indice === TOTAL - 1) {
      atual = String(indice + 1);
    } else {
      var esq = indice % 2 === 1 ? indice : indice - 1;
      atual = (esq + 1) + '–' + Math.min(esq + 2, TOTAL);
    }
    var a = document.createElement('span'); a.className = 'revista__atual'; a.textContent = atual;
    var t = document.createElement('span'); t.className = 'revista__total'; t.textContent = '\u2009/\u2009' + TOTAL;
    contador.replaceChildren(a, t);
    anterior.disabled = indice === 0;
    proxima.disabled = indice >= TOTAL - 1;
  }

  livro.on('flip', function (e) { atualizar(e.data); });
  livro.on('changeOrientation', function () { sincronizarVista(); atualizar(livro.getCurrentPageIndex()); });
  // ---- Vista vertical (uma página por vez, sem animação) ----
  // Duas imagens empilhadas, sempre visíveis: a página nova é carregada, decodificada e PINTADA por baixo
  // da atual, e só então sobe para a frente. Assim nunca aparece o fundo branco entre uma página e outra
  // (com o leitor escondendo/mostrando as páginas por display:none, alguns navegadores móveis piscam).
  var vertical = document.createElement('div');
  vertical.className = 'revista__retrato';
  vertical.hidden = true;
  var camadas = [0, 1].map(function () {
    var c = document.createElement('img');
    c.className = 'revista__retrato-img';
    c.draggable = false;
    c.decoding = 'async';
    c.alt = '';
    vertical.appendChild(c);
    return c;
  });
  livroEl.parentNode.appendChild(vertical);
  var frente = 0;          // camada que está na frente
  var corrente = 0;        // página mostrada (ou a caminho de ser mostrada)
  var ficha = 0;           // só a última virada pedida vale

  function ehRetrato() { return livro.getOrientation() === 'portrait'; }

  function mostrarVertical(alvo, aoTerminar) {
    var minha = ++ficha;
    var atras = camadas[1 - frente];
    var src = arquivo(alvo);
    if (atras.getAttribute('src') !== src) atras.src = src;
    atras.alt = 'Página ' + (alvo + 1);
    var pronta = atras.decode ? atras.decode() : Promise.resolve();
    pronta.catch(function () {}).then(function () {
      // dois quadros: garante que a imagem já foi pintada por baixo da atual
      return new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(ok); }); });
    }).then(function () {
      if (minha !== ficha) return;
      camadas[frente].classList.remove('is-frente');
      atras.classList.add('is-frente');
      frente = 1 - frente;
      if (aoTerminar) aoTerminar();
    });
  }

  function sincronizarVista() {
    var retrato = ehRetrato();
    vertical.hidden = !retrato;
    livroEl.parentNode.classList.toggle('is-retrato', retrato);
    if (retrato) {
      corrente = livro.getCurrentPageIndex();
      mostrarVertical(corrente);
    }
  }

  // Virar página. Na vista vertical não há animação: a página que vira sairia da tela
  function virar(dir) {
    if (ehRetrato()) {
      var alvo = corrente + dir;
      if (alvo < 0 || alvo >= TOTAL) return;
      corrente = alvo;
      carregarPerto(alvo);
      mostrarVertical(alvo, function () {
        livro.turnToPage(alvo);   // o leitor (escondido) acompanha, para a troca de vista continuar na mesma página
        atualizar(alvo);
      });
    } else if (dir > 0) {
      livro.flipNext();
    } else {
      livro.flipPrev();
    }
  }
  anterior.addEventListener('click', function () { virar(-1); });
  proxima.addEventListener('click', function () { virar(1); });

  // Clicar na revista dá foco a ela (o leitor de páginas pode cancelar o foco padrão do clique)
  var palco = secao.querySelector('.revista__palco');
  if (palco) secao.addEventListener('pointerdown', function (e) {
    if (!e.target.closest('button') && palco.focus) palco.focus({ preventScroll: true });
  }, true);

  // Setas do teclado, só com a revista em foco
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // Só com o foco na revista (clicou nela ou chegou pelo Tab): no mapa e em campos as setas são deles
    var foco = document.activeElement;
    if (!foco || !secao.contains(foco)) return;
    if (e.key === 'ArrowRight') virar(1);
    if (e.key === 'ArrowLeft') virar(-1);
  });

  // Tela cheia
  if (!secao.requestFullscreen) {
    telaCheia.hidden = true;
  } else {
    telaCheia.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else secao.requestFullscreen();
    });
    document.addEventListener('fullscreenchange', function () {
      var ativo = document.fullscreenElement === secao;
      secao.classList.toggle('is-tela-cheia', ativo);
      telaCheia.setAttribute('aria-label', ativo ? 'Sair da tela cheia' : 'Tela cheia');
      telaCheia.setAttribute('aria-pressed', ativo ? 'true' : 'false');
      // Recalcula o tamanho do livro depois que o layout muda
      setTimeout(function () { livro.update(); }, 60);
    });
  }

  atualizar(0);
  sincronizarVista();
})();
