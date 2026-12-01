'use strict';
/* Cristina guía: al salir de la portada, su televisor se queda en una
   esquina y su pantalla cambia según la sección (teléfono, panel, WhatsApp,
   agenda…). Un bocadillo dice una frase corta al llegar a cada una. Al
   pulsarla se abre la demo (data-demo-open, lo gestiona landing.js). */
(function initGuia() {
  const guia = document.getElementById('guia');
  const pant = document.getElementById('guia-pant');
  const txt = document.getElementById('guia-txt');
  const hero = document.getElementById('inicio');
  if (!guia || !pant || !hero || !('IntersectionObserver' in window)) return;

  const S = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
  const cara = S('<rect x="9" y="13" width="6" height="22" rx="2" class="mtv-f"/><circle cx="31" cy="24" r="10"/><circle cx="31" cy="24" r="3" class="mtv-f2"/>');
  const ESCENAS = {
    como: [cara, '¿Te cuento cómo trabajo? Son cuatro pasos.'],
    proceso: [S('<g class="sonar"><path d="M14 9h7l3 8-4 3a20 20 0 0 0 8 8l3-4 8 3v7a3 3 0 0 1-3 3A28 28 0 0 1 11 12a3 3 0 0 1 3-3z"/></g><path class="mtv-ac" d="M34 8c3 2 5 5 5 9M31 13c1.5 1 2.5 2.6 2.5 4.5"/>'), 'Cuando suena y nadie puede coger, contesto yo.'],
    inbox: [S('<rect x="8" y="10" width="32" height="28" rx="3"/><path d="M14 18h12M14 24h18M14 30h9"/><circle cx="34" cy="18" r="2.5" class="mtv-f-or"/>'), 'Todo lo que hago queda en este panel.'],
    flujo: [S('<path d="M10 36l2.5-7A14 14 0 1 1 18 34z"/><path d="M18 19c1 4 4 7 8 8l2.5-2.5 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 15 19a2 2 0 0 1 2-2h3l1.5 4z" class="mtv-f"/>'), 'También contesto los WhatsApp.'],
    programas: [S('<rect x="9" y="11" width="30" height="27" rx="3"/><path d="M9 19h30M17 8v6M31 8v6"/><rect x="15" y="24" width="6" height="5" rx="1" class="mtv-f"/><rect x="27" y="24" width="6" height="5" rx="1" class="mtv-f-or"/>'), 'Trabajo con vuestra agenda.'],
    precio: [S('<path d="M33 14a11 11 0 1 0 0 20"/><path d="M11 21h16M11 27h16"/>'), 'El primer mes, gratis y sin permanencia.'],
    faq: [S('<path d="M18 18a6 6 0 1 1 9 5c-2 1-3 2-3 4v1"/><circle cx="24" cy="34" r="1.6" class="mtv-f"/>'), '¿Dudas? Aquí van las más habituales.'],
    contacto: [cara, 'Pulsa aquí y te enseño cómo funcionaría en tu clínica.'],
  };

  let actual = '', hablaHasta = 0;
  const poner = (id) => {
    const e = ESCENAS[id];
    if (!e || id === actual) return;
    actual = id;
    pant.classList.add('cambia');
    window.setTimeout(() => {
      pant.innerHTML = e[0];
      pant.classList.remove('cambia');
    }, 220);
    txt.textContent = e[1];
    guia.classList.add('habla');
    hablaHasta = Date.now() + 3600;
    window.setTimeout(() => { if (Date.now() >= hablaHasta) guia.classList.remove('habla'); }, 3700);
  };
  pant.innerHTML = cara;

  // Visible solo fuera de la portada.
  new IntersectionObserver(([e]) => {
    const fuera = !e.isIntersecting || e.intersectionRatio < 0.15;
    guia.classList.toggle('on', fuera);
    if (!fuera) { actual = ''; guia.classList.remove('habla'); }
  }, { threshold: [0, 0.15, 0.3] }).observe(hero);

  // La sección que ocupa el centro de la pantalla manda.
  const secciones = Object.keys(ESCENAS).map((id) => document.getElementById(id)).filter(Boolean);
  const io = new IntersectionObserver((entradas) => {
    entradas.forEach((en) => { if (en.isIntersecting && guia.classList.contains('on')) poner(en.target.id); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  secciones.forEach((s) => io.observe(s));

  guia.addEventListener('mouseenter', () => guia.classList.add('habla'));
  guia.addEventListener('mouseleave', () => { if (Date.now() >= hablaHasta) guia.classList.remove('habla'); });
})();

/* Botón de modo claro / oscuro. El claro es la hoja claro.css; el oscuro,
   la web de antes (se desactiva esa hoja). El panel (iframe, mismo origen)
   se entera por el evento storage y por un mensaje. */
(function initTema() {
  const btn = document.getElementById('tema-btn');
  const hoja = document.getElementById('claro-styles');
  if (!btn || !hoja) return;
  const root = document.documentElement;
  const aplicar = (oscuro, animar) => {
    if (animar) { root.classList.add('cambiando-tema'); window.setTimeout(() => root.classList.remove('cambiando-tema'), 600); }
    hoja.disabled = oscuro;
    root.classList.toggle('oscuro', oscuro);
    btn.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    const t = btn.querySelector('.tema-txt'); if (t) t.textContent = oscuro ? 'Modo claro' : 'Modo oscuro';
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', oscuro ? '#050706' : '#c3b5b1');
    const panel = document.getElementById('panel-demo');
    try { panel && panel.contentWindow && panel.contentWindow.postMessage({ tema: oscuro ? 'oscuro' : 'claro' }, location.origin); } catch (e) {}
  };
  aplicar(root.classList.contains('oscuro'), false);
  btn.addEventListener('click', () => {
    const oscuro = !root.classList.contains('oscuro');
    try { localStorage.setItem('ditbo-tema', oscuro ? 'oscuro' : 'claro'); } catch (e) {}
    aplicar(oscuro, true);
  });
})();
