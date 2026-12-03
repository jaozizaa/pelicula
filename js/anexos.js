// Anexos da revista: papéis colados nas páginas, como no livro impresso.
// Passar o mouse puxa o papel um pouco para o lado; clicar abre o anexo em foco, com a revista desfocada atrás.
(function () {
  var secao = document.getElementById('revista');
  if (!secao) return;

  // Um item por anexo. pagina = número do arquivo da página (1 = capa) onde o papel está colado;
  // x, y e largura são % da página (papel quadrado de 15 × 15 cm numa página de 22 × 20 cm).
  var ANEXOS = [
    {
      tipo: 'tira',               // papel dobrado em sanfona: abre inteiro, com zoom
      pagina: 27,
      nome: 'Anexo 1: linha do tempo dos cinemas de rua de Belo Horizonte',
      imagem: 'img/anexos/anexo-1.webp?v=1',
      proporcao: 4016 / 1004,
      x: 14, y: 11, largura: 68.2
    },
    {
      tipo: 'livreto',           // livreto de 22 páginas dentro de um envelope azul: abre folheável
      pagina: 47,                // página 45 impressa (a 47ª contando a capa)
      nome: 'Anexo 2: livreto Memória Gráfica',
      paginas: 22,
      arquivo: function (i) { return 'img/anexos/livreto-2/' + String(i + 1).padStart(2, '0') + '.webp?v=2'; },
      larg: 641, alt: 910,        // proporção de cada página (A6: 7,4 × 10,5 cm)
      x: 19.9, y: 10.9, largura: 34.6, altura: 74.2
    }
  ];

  var ICONE_FECHAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  var ICONE_ANT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5.5M11 5.5 4.5 12l6.5 6.5"/></svg>';
  var ICONE_PROX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13.5M13 5.5l6.5 6.5-6.5 6.5"/></svg>';
  var ICONE_MAIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM16 16l5 5M7.5 10.5h6M10.5 7.5v6"/></svg>';
  var ICONE_MENOS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM16 16l5 5M7.5 10.5h6"/></svg>';

  // ---------- Visualização em foco (uma só, reaproveitada por todos os anexos) ----------
  var vista = document.createElement('div');
  vista.className = 'anexo-vista';
  vista.setAttribute('role', 'dialog');
  vista.setAttribute('aria-modal', 'true');
  vista.hidden = true;
  vista.innerHTML =
    '<div class="anexo-vista__rolagem" tabindex="-1">' +
      '<div class="anexo-vista__papel"><img class="anexo-vista__img" alt="" draggable="false"></div>' +
    '</div>' +
    '<div class="anexo-vista__livreto" hidden><div class="anexo-vista__livro"></div></div>' +
    '<div class="anexo-vista__barra">' +
      '<button type="button" class="anexo-vista__botao anexo-vista__ant" aria-label="Página anterior">' + ICONE_ANT + '</button>' +
      '<button type="button" class="anexo-vista__botao anexo-vista__prox" aria-label="Próxima página">' + ICONE_PROX + '</button>' +
      '<button type="button" class="anexo-vista__botao anexo-vista__zoom" aria-label="Ampliar">' + ICONE_MAIS + '</button>' +
      '<button type="button" class="anexo-vista__botao anexo-vista__fechar" aria-label="Fechar anexo">' + ICONE_FECHAR + '</button>' +
    '</div>';
  secao.appendChild(vista);

  var rolagem = vista.querySelector('.anexo-vista__rolagem');
  var papel = vista.querySelector('.anexo-vista__papel');
  var img = vista.querySelector('.anexo-vista__img');
  var caixaLivreto = vista.querySelector('.anexo-vista__livreto');
  var livroEl = vista.querySelector('.anexo-vista__livro');
  var btnAnt = vista.querySelector('.anexo-vista__ant');
  var btnProx = vista.querySelector('.anexo-vista__prox');
  var folhear = null;       // leitor do livreto (criado na primeira abertura)
  var btnZoom = vista.querySelector('.anexo-vista__zoom');
  var btnFechar = vista.querySelector('.anexo-vista__fechar');
  var barra = vista.querySelector('.anexo-vista__barra');
  var aberto = null;        // anexo aberto
  var origem = null;        // botão que abriu (o foco volta para ele)
  var ampliado = false;
  var fechando = null;

  function pre(anexo) {
    if (anexo._pre || anexo.tipo === 'livreto') return;
    anexo._pre = new Image();
    anexo._pre.src = anexo.imagem;
  }

  function ajustar() {
    if (!aberto || aberto.tipo === 'livreto') return;
    var vw = vista.clientWidth, vh = vista.clientHeight;
    var p = aberto.proporcao;
    var fitL = Math.min(vw * 0.94, (vh - 150) * p);   // cabe inteiro na tela
    var ampH = vw <= 640 ? Math.min(vh * 0.5, 360) : Math.min(vh * 0.8, 900);   // ampliado: mais alto, rola para o lado
    var ampL = Math.max(ampH * p, fitL);
    papel.style.width = Math.round(ampliado ? ampL : fitL) + 'px';
    // Nas telas estreitas o anexo inteiro fica pequeno demais para ler: abre já ampliado
    vista.classList.toggle('is-ampliado', ampliado);
    btnZoom.innerHTML = ampliado ? ICONE_MENOS : ICONE_MAIS;
    btnZoom.setAttribute('aria-label', ampliado ? 'Reduzir' : 'Ampliar');
    btnZoom.setAttribute('aria-pressed', ampliado ? 'true' : 'false');
    btnZoom.hidden = !ampliado && Math.round(fitL) >= Math.round(ampL) - 2;
  }

  function abrir(anexo, botao) {
    if (aberto) return;
    clearTimeout(fechando);
    aberto = anexo;
    origem = botao;
    var livreto = anexo.tipo === 'livreto';
    vista.classList.toggle('is-livreto', livreto);
    vista.classList.toggle('is-tira', !livreto);
    rolagem.hidden = livreto;
    caixaLivreto.hidden = !livreto;
    vista.setAttribute('aria-label', anexo.nome);
    vista.hidden = false;
    if (livreto) {
      iniciarLivreto(anexo);
    } else {
      img.src = anexo.imagem;
      img.alt = anexo.nome;
      ampliado = false;     // abre inteiro; clicar no anexo ou no botão amplia
      ajustar();
      rolagem.scrollLeft = 0;
    }
    void vista.offsetWidth;                       // reinicia a animação
    vista.classList.add('is-aberto');
    secao.classList.add('anexo-aberto');
    btnFechar.focus({ preventScroll: true });
  }

  // ---------- Livreto folheável ----------
  function atualizarSetas() {
    if (!folhear) return;
    var i = folhear.getCurrentPageIndex(), n = folhear.getPageCount();
    btnAnt.disabled = i <= 0;
    btnProx.disabled = i >= n - 1;
  }

  // Tamanho do livreto em pixels: duas páginas lado a lado (uma só no celular), cabendo na tela
  function medidasLivreto(anexo) {
    var vw = vista.clientWidth, vh = vista.clientHeight;
    var prop = anexo.larg / anexo.alt;
    var estreito = vw <= 640;
    var h = Math.min(vh - 150, estreito ? (vw * 0.88) / prop : (vw * 0.94) / (2 * prop));
    h = Math.max(h, 220);
    var w = Math.floor(h * prop);
    // duas páginas: a caixa tem alguns pixels a mais, senão o leitor cai no modo de uma página só
    return { pagH: Math.round(h), pagW: w, caixaW: estreito ? w : 2 * w + 6 };
  }

  function iniciarLivreto(anexo, indice) {
    if (!window.St || !window.St.PageFlip) return;
    if (folhear) { try { folhear.destroy(); } catch (e) {} folhear = null; }
    // Livro novo a cada abertura (e a cada mudança de tamanho da tela), no tamanho certo
    var novo = document.createElement('div');
    novo.className = 'anexo-vista__livro';
    if (livroEl.parentNode) livroEl.parentNode.replaceChild(novo, livroEl); else caixaLivreto.appendChild(novo);
    livroEl = novo;
    var m = medidasLivreto(anexo);
    caixaLivreto.style.width = m.caixaW + 'px';
    caixaLivreto.style.height = m.pagH + 'px';
    for (var i = 0; i < anexo.paginas; i++) {
      var pg = document.createElement('div');
      pg.className = 'anexo-livreto__pagina';
      if (i === 0 || i === anexo.paginas - 1) pg.setAttribute('data-density', 'hard');
      var im = document.createElement('img');
      im.alt = 'Página ' + (i + 1) + ' do livreto';
      im.draggable = false;
      im.src = anexo.arquivo(i);
      pg.appendChild(im);
      livroEl.appendChild(pg);
    }
    folhear = new St.PageFlip(livroEl, {
      width: m.pagW, height: m.pagH, size: 'fixed', autoSize: false,
      showCover: true, usePortrait: true,
      maxShadowOpacity: 0.3, flippingTime: 720,
      useMouseEvents: false, showPageCorners: false, mobileScrollSupport: false
    });
    folhear.loadFromHTML(livroEl.querySelectorAll('.anexo-livreto__pagina'));
    folhear.on('flip', atualizarSetas);
    folhear.on('changeOrientation', atualizarSetas);
    if (indice) folhear.turnToPage(indice);
    atualizarSetas();
  }
  var tempoResize = null;
  window.addEventListener('resize', function () {
    if (!aberto || aberto.tipo !== 'livreto') return;
    clearTimeout(tempoResize);
    tempoResize = setTimeout(function () {
      iniciarLivreto(aberto, folhear ? folhear.getCurrentPageIndex() : 0);
    }, 250);
  });
  // Vista vertical (uma página por vez): sem animação de virar, a página sairia da tela
  function virarLivreto(dir) {
    if (!folhear) return;
    if (folhear.getOrientation() === 'portrait') {
      var prev = folhear.getCurrentPageIndex() + dir;
      if (prev < 0 || prev >= folhear.getPageCount()) return;
      // Espera a imagem decodificar: sem isso o fundo branco pisca ao trocar de página
      var im = livroEl.querySelectorAll('img')[prev];
      (im && im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(function () {
        if (!folhear) return;
        var alvo = folhear.getCurrentPageIndex() + dir;
        if (alvo < 0 || alvo >= folhear.getPageCount()) return;
        folhear.turnToPage(alvo);
        atualizarSetas();
      });
    } else if (dir > 0) {
      folhear.flipNext();
    } else {
      folhear.flipPrev();
    }
  }
  // Clicar nas páginas vira: metade de fora da página direita = próxima, metade de fora da esquerda = anterior
  // (na vista de uma página só: metade direita = próxima, esquerda = anterior)
  function zonaDoClique(e) {
    if (!folhear) return 0;
    var paginas = caixaLivreto.querySelectorAll('.anexo-livreto__pagina');
    var retrato = folhear.getOrientation() === 'portrait';
    for (var i = 0; i < paginas.length; i++) {
      var pg = paginas[i];
      if (pg.offsetParent === null) continue;
      var r = pg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) continue;
      var metade = r.left + r.width / 2;
      if (retrato) return e.clientX > metade ? 1 : -1;
      if (pg.classList.contains('--left')) return e.clientX < metade ? -1 : 0;
      return e.clientX > metade ? 1 : 0;
    }
    return 0;
  }
  caixaLivreto.addEventListener('click', function (e) {
    var z = zonaDoClique(e);
    if (z) virarLivreto(z);
  });
  caixaLivreto.addEventListener('mousemove', function (e) {
    var z = zonaDoClique(e);
    caixaLivreto.style.cursor = z > 0 ? 'e-resize' : z < 0 ? 'w-resize' : '';
  });
  btnAnt.addEventListener('click', function () { virarLivreto(-1); });
  btnProx.addEventListener('click', function () { virarLivreto(1); });

  function fechar() {
    if (!aberto) return;
    vista.classList.remove('is-aberto');
    secao.classList.remove('anexo-aberto');
    aberto = null;
    var volta = origem; origem = null;
    fechando = setTimeout(function () { vista.hidden = true; }, 380);
    if (volta && volta.focus) volta.focus({ preventScroll: true });
  }

  btnFechar.addEventListener('click', fechar);
  btnZoom.addEventListener('click', function (e) { e.stopPropagation(); ampliado = !ampliado; ajustar(); });
  // Clique fora do papel fecha; clique no papel alterna ajustado/ampliado
  vista.addEventListener('click', function (e) {
    var caminho = e.composedPath ? e.composedPath() : [];
    if (caminho.indexOf(barra) > -1 || (e.target.closest && e.target.closest('.anexo-vista__barra'))) return;
    if (aberto && aberto.tipo === 'livreto') { if (e.target === vista) fechar(); return; }
    if (e.target === img && !btnZoom.hidden) { if (!arrasto.moveu) { ampliado = !ampliado; ajustar(); } return; }
    if (e.target === img) return;
    if (!arrasto.moveu) fechar();
  });
  window.addEventListener('resize', ajustar);

  // Arrastar para o lado quando ampliado
  var arrasto = { ativo: false, x: 0, ini: 0, moveu: false };
  rolagem.addEventListener('pointerdown', function (e) {
    arrasto.moveu = false;
    if (!ampliado || e.button !== 0) return;
    arrasto.ativo = true; arrasto.x = e.clientX; arrasto.ini = rolagem.scrollLeft;
    vista.classList.add('is-arrastando');
  });
  window.addEventListener('pointermove', function (e) {
    if (!arrasto.ativo) return;
    var dx = e.clientX - arrasto.x;
    if (Math.abs(dx) > 4) arrasto.moveu = true;
    rolagem.scrollLeft = arrasto.ini - dx;
  });
  window.addEventListener('pointerup', function () {
    if (!arrasto.ativo) return;
    arrasto.ativo = false;
    vista.classList.remove('is-arrastando');
    setTimeout(function () { arrasto.moveu = false; }, 0);
  });
  // A roda do mouse rola o anexo para o lado (a página atrás não se mexe)
  vista.addEventListener('wheel', function (e) {
    e.preventDefault();   // nunca rola a página de trás (nem com o livreto aberto)
    if (aberto && aberto.tipo === 'livreto') return;
    if (!ampliado) return;
    rolagem.scrollLeft += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  }, { passive: false });

  // Teclado: Esc fecha; as setas rolam o anexo e não viram as páginas da revista
  document.addEventListener('keydown', function (e) {
    if (!aberto) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.stopImmediatePropagation();
      if (aberto.tipo === 'livreto') {
        e.preventDefault();
        virarLivreto(e.key === 'ArrowRight' ? 1 : -1);
      } else if (ampliado) { e.preventDefault(); rolagem.scrollLeft += (e.key === 'ArrowRight' ? 1 : -1) * 160; }
    }
    if (e.key === 'Tab') {                      // foco preso nos dois botões
      var lista = [btnAnt, btnProx, btnZoom, btnFechar].filter(function (b) { return b.offsetParent !== null && !b.disabled; });
      var i = lista.indexOf(document.activeElement);
      e.preventDefault();
      lista[(i + (e.shiftKey ? lista.length - 1 : 1)) % lista.length].focus();
    }
  }, true);

  // ---------- Papéis nas páginas ----------
  function montar() {
    var paginas = document.querySelectorAll('#livro .revista__pagina');
    if (!paginas.length) return false;
    ANEXOS.forEach(function (anexo) {
      var pg = paginas[anexo.pagina - 1];
      if (!pg) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'anexo anexo--' + anexo.tipo;
      b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-label', 'Abrir ' + anexo.nome.charAt(0).toLowerCase() + anexo.nome.slice(1));
      b.style.left = anexo.x + '%';
      b.style.top = anexo.y + '%';
      b.style.width = anexo.largura + '%';
      if (anexo.altura) b.style.height = anexo.altura + '%';
      b.innerHTML = anexo.tipo === 'livreto'
        ? '<span class="anexo__livreto"></span><span class="anexo__envelope"></span>'
        : '<span class="anexo__folhas"></span><span class="anexo__capa"></span>';
      b.addEventListener('pointerenter', function () { pre(anexo); });
      b.addEventListener('focus', function () { pre(anexo); });
      b.addEventListener('click', function () { abrir(anexo, b); });
      pg.appendChild(b);
    });
    return true;
  }
  montar();

  // Baixa a imagem grande só quando a revista aparece na tela
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { ANEXOS.forEach(pre); io.disconnect(); }
    }, { rootMargin: '400px' });
    io.observe(secao);
  }
})();
