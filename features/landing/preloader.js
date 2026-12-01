'use strict';

/* La intro del logo es CSS puro y arranca con el primer pintado (ver el bloque
   .smart-preloader de index.html). Este script solo decide cuándo salir:
   1) cuando la intro ha terminado de verdad (sus animaciones, no un reloj),
   2) con los estilos críticos y el primer viewport listos,
   3) y con landing.js ya ejecutado. landing.js se descarga durante la intro
      (preload en <head>) pero se ejecuta al acabarla: su arranque (vídeo,
      observers) no compite con la animación. El runtime de Spline, en cambio,
      se compila durante la intro, donde su coste no se ve. */
(function initSmartPreloader() {
  const root = document.documentElement;
  const loader = document.getElementById('smart-preloader');
  const LANDING_JS = '/features/landing/landing.js?v=20261201-unslop';

  const timeout = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const cap = (pr, ms) => Promise.race([pr, timeout(ms)]);
  let landing;
  const runLanding = () => landing || (landing = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = LANDING_JS;
    script.onload = resolve;
    script.onerror = resolve;
    document.body.appendChild(script);
  }));

  if (!loader) {
    root.classList.remove('preloader-active');
    runLanding();
    return;
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const connection = navigator.connection || {};
  const constrained = connection.saveData === true || /(^|-)(2g|slow-2g)$/.test(connection.effectiveType || '');
  const mobile = window.matchMedia('(max-width: 760px)').matches;
  const mark = loader.querySelector('.preloader-mark');

  const imageReady = (src) => new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (image.decode) image.decode().catch(() => {}).finally(resolve);
      else resolve();
    };
    image.onerror = resolve;
    image.src = src;
  });
  const styleReady = (id) => new Promise((resolve) => {
    const link = document.getElementById(id);
    if (!link || link.sheet) return resolve();
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', resolve, { once: true });
  });

  /* Fin real de la intro: todas sus animaciones finitas. Si el navegador no
     expone getAnimations, un reloj equivalente. */
  const introFallback = reduced ? 1100 : 3300;
  const cssDone = (mark && mark.getAnimations)
    ? Promise.race([
        Promise.all(mark.getAnimations({ subtree: true })
          .filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity)
          .map((a) => a.finished.catch(() => {}))),
        timeout(introFallback + 400)
      ])
    : timeout(introFallback);

  const criticalStyles = Promise.all([
    styleReady('landing-styles'),
    styleReady('font-styles'),
    styleReady('refresh-styles')
  ]);
  const visualAssets = [imageReady(mobile
    ? '/features/landing/media/hero-poster-mobile.jpg'
    : '/features/landing/media/hero-poster.jpg'), imageReady(mobile
    ? '/features/landing/media/hero/olas-hd-movil.webp'
    : '/features/landing/media/hero/olas-hd.webp')];
  if (document.fonts && document.fonts.load) visualAssets.push(document.fonts.load('900 1em Archivo').catch(() => {}));
  /* Los 11 segmentos de la «o» se encienden por CSS, en barrido continuo
     (ver la intro en index.html): antes los pintaba este script según
     llegaban los recursos y, con el hilo ocupado, la «o» iba a saltos y casi
     no se veía completa. Ahora el fin de la intro son sus animaciones. */
  const introDone = cssDone;

  const visualReady = Promise.race([
    Promise.allSettled(visualAssets),
    timeout(constrained ? 1200 : 1650)
  ]);

  /* El runtime de Spline (2,2 MB de JS) se compila aquí, detrás de la intro,
     que corre en el compositor: antes landing.js lo montaba 2,5 s después de
     entrar y congelaba la web ~0,4 s. Mismos requisitos que initVoiceSpline
     (landing.js), que reutiliza window.__splineRuntime. */
  const warmSpline = () => {
    /* También en móvil: el robot tiene que estar ya ahí al llegar a Voz. Se
       salta con ahorro de datos o red 2g (constrained) y en equipos cortos
       (abajo); en móvil, el vigilante de landing.js lo cambia por el robot de
       CSS si el teléfono no lo mueve con soltura. */
    if (reduced || constrained) return;
    if (window.__splineRuntime || !document.getElementById('voice-3d')) return;
    const cores = navigator.hardwareConcurrency || 0;
    const memory = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null;
    if ((cores && cores < 4) || (memory !== null && memory < 3)) return;
    try {
      const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!gl) return;
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } catch (e) { return; }
    window.__splineRuntime = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = '/features/landing/spline/spline-viewer.js';
      script.onload = resolve;
      script.onerror = () => { window.__splineRuntime = null; reject(); };
      document.head.appendChild(script);
    });
    window.__splineRuntime.catch(() => {});
    /* Y la escena: se monta aquí, detrás del logo, para que al bajar a Voz no
       haya que descargar ni preparar nada. En cuanto pinta se PARA (landing.js
       la reanuda al llegar a la sección con play()). landing.js adopta este
       mismo visor (window.__splineVisor) en vez de crear otro. */
    window.__splineLista = window.__splineRuntime.then(() => new Promise((resolve) => {
      const fig = document.getElementById('voice-3d');
      const url = fig && fig.getAttribute('data-scene');
      if (!fig || !url || window.__splineVisor) return resolve();
      const visor = document.createElement('spline-viewer');
      visor.setAttribute('url', url);
      visor.setAttribute('loading', 'eager');
      visor.setAttribute('loading-anim-type', 'none');
      if (window.matchMedia('(pointer: fine)').matches) visor.setAttribute('events-target', 'global');
      const listo = () => {
        if (window.__splineCargado) return;
        window.__splineCargado = true;
        resolve();
        /* Mientras el logo tapa la pantalla, el robot SIGUE animándose: así
           termina de colocarse y, al llegar a Voz, ya está ahí en reposo y no
           «arrancando». Se para al salir la intro (si sale antes de cargar,
           enseguida); landing.js lo reanuda antes de que la sección se vea. */
        const parar = () => window.setTimeout(() => {
          const app = visor._spline;
          if (app && typeof app.stop === 'function' && !window.__splineEnVista) app.stop();
        }, 120);
        if (root.classList.contains('preloader-active')) window.addEventListener('ditbo:ready', parar, { once: true });
        else parar();
      };
      visor.addEventListener('load-complete', listo, { once: true });
      visor.addEventListener('rendered', listo, { once: true });
      fig.classList.add('is-spline-mounted');
      window.__splineVisor = visor;
      fig.appendChild(visor);
    })).catch(() => {});
  };

  /* Intro de Cristina: al acabar la carga, su cara (la pantalla del
     televisor) se enciende a pantalla completa, como una tele vieja, mira a un
     lado y a otro y viaja hasta su sitio en la portada. El cuadro se encoge
     hasta el televisor (left/top/width/height, una sola vez) y la cara va en
     unidades de contenedor (cqmin), así que se escala sola sin deformarse. */
  const introCristina = () => new Promise((resolve) => {
    const tv = document.getElementById('tv');
    const t = tv && tv.getBoundingClientRect();
    if (reduced || !t || t.width < 40 || t.bottom < 0 || t.top > window.innerHeight) return resolve(false);
    // Destino: el televisor entero de la Cristina 3D (o el plano, si no hay 3D).
    const box = (window.ditboTele && window.ditboTele()) || { left: t.left, top: t.top, width: t.width, height: t.height };
    const W = window.innerWidth, H = window.innerHeight;
    // El televisor ya está en su sitio y con su forma; al principio se
    // agranda (solo transform, va por la tarjeta gráfica) hasta llenar la
    // pantalla con el marco entero a la vista.
    const S = Math.min(W / box.width, H / box.height) * 0.9;
    const dx = W / 2 - (box.left + box.width / 2), dy = H / 2 - (box.top + box.height / 2);
    const css = document.createElement('style');
    /* Proporciones del televisor de la foto (cristina3d.js: TV, PANEL, PANTALLA). */
    css.textContent = '.ci-fondo{position:fixed;inset:0;z-index:2147483599;background:radial-gradient(70% 70% at 50% 50%,#1a2422 0%,#070a0a 75%);pointer-events:none}'
      + '.ci{position:fixed;z-index:2147483600;pointer-events:none;transform-origin:50% 50%;will-change:transform,opacity;backface-visibility:hidden;border-radius:4.2%/4.8%;'
      + 'background:linear-gradient(150deg,#d9d3ce 0%,#a7a09b 22%,#7d7671 45%,#b3aca7 62%,#6b6560 82%,#9a938e 100%);'
      + 'box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),inset 0 2px 3px rgba(255,255,255,.5),inset 0 -3px 6px rgba(0,0,0,.35),0 30px 80px -20px rgba(0,0,0,.7)}'
      + '.ci-panel{position:absolute;left:6.47%;right:6.47%;top:7.12%;bottom:7.31%;border-radius:3.2%/3.8%;background:linear-gradient(180deg,#1a1c1c,#0b0c0c);box-shadow:inset 0 2px 6px rgba(0,0,0,.8),0 1px 0 rgba(255,255,255,.25)}'
      + '.ci-led{position:absolute;left:50.7%;top:88.6%;width:1.6%;aspect-ratio:2.4;translate:-50% -50%;border-radius:50%;background:#2f74ff;box-shadow:0 0 6px 2px rgba(47,116,255,.7)}'
      + '.ci-pant{position:absolute;left:10.17%;right:8.64%;top:10.06%;bottom:15.75%;border-radius:3%/4%;overflow:hidden;container-type:size;background:#020303}'
      + '.ci-tv{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 45%,#13201e 0%,#070b0b 70%);transform-origin:50% 50%;animation:ciOn .42s cubic-bezier(.2,.8,.2,1) .35s both}'
      + '.ci-tv::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(180deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px);mix-blend-mode:screen}'
      + '.ci-tv::after{content:"";position:absolute;inset:0;background:radial-gradient(60% 55% at 50% 45%,rgba(90,240,216,.16),transparent 70%),radial-gradient(120% 100% at 30% 10%,rgba(255,255,255,.08),transparent 45%)}'
      + '.ci-cara{position:absolute;left:50%;top:50%;display:flex;align-items:center;gap:9cqmin;translate:-50% -50%;filter:drop-shadow(0 0 4cqmin rgba(90,240,216,.45))}'
      + '.ci-i{width:16cqmin;display:grid;gap:2.6cqmin}.ci-i i{display:block;height:5.4cqmin;border-radius:1.4cqmin;background:linear-gradient(120deg,#5af0d8,#35c9f0)}.ci-i i:nth-child(-n+2){opacity:.28}'
      + '.ci-o{position:relative;width:42cqmin;height:42cqmin}.ci-o svg{width:100%;height:100%;display:block}'
      + '.ci-p{position:absolute;left:50%;top:50%;width:8cqmin;height:8cqmin;margin:-4cqmin 0 0 -4cqmin;border-radius:50%;background:#fff;box-shadow:0 0 3cqmin rgba(255,255,255,.8);animation:ciMira 1s ease-in-out .8s both}'
      + '.ci-entra{animation:ciEntra .45s cubic-bezier(.2,.8,.2,1) both}'
      + '@keyframes ciEntra{from{opacity:0}to{opacity:1}}'
      + '@keyframes ciOn{0%{transform:scale(1,.004);filter:brightness(4);opacity:1}55%{transform:scale(1,.004);filter:brightness(3)}100%{transform:none;filter:none}}'
      + '@keyframes ciMira{0%,100%{translate:0 0}30%{translate:-4.5cqmin -1cqmin}65%{translate:4.5cqmin -1cqmin}}';
    document.head.appendChild(css);
    const fondo = document.createElement('div');
    fondo.className = 'ci-fondo ci-entra';
    const ci = document.createElement('div');
    ci.className = 'ci ci-entra';
    fondo.setAttribute('aria-hidden', 'true'); ci.setAttribute('aria-hidden', 'true');
    Object.assign(ci.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px',
      transform: `translate(${dx}px,${dy}px) scale(${S})` });
    ci.innerHTML = '<div class="ci-panel"></div><span class="ci-led"></span><div class="ci-pant"><div class="ci-tv"><div class="ci-cara"><span class="ci-i"><i></i><i></i><i></i><i></i><i></i><i></i></span>'
      + '<span class="ci-o"><svg viewBox="0 0 100 100"><use href="#tv-o" width="100" height="100"/></svg><i class="ci-p"></i></span></div></div></div>';
    document.body.appendChild(fondo);
    document.body.appendChild(ci);
    // Con el televisor delante, el logo de carga ya no hace falta.
    window.setTimeout(() => { loader.style.visibility = 'hidden'; }, 460);
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; ci.remove(); fondo.remove(); css.remove(); resolve(true); };
    window.setTimeout(() => {
      const curva = 'cubic-bezier(.65,0,.2,1)';
      fondo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in', fill: 'forwards' });
      const vuelo = ci.animate([
        { transform: `translate(${dx}px,${dy}px) scale(${S})` },
        { transform: 'translate(0,0) scale(1)' }
      ], { duration: 1200, easing: curva, fill: 'forwards' });
      vuelo.finished
        .then(() => ci.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'forwards' }).finished)
        .then(fin, fin);
    }, 1900);
    window.setTimeout(fin, 4800); // freno
  });

  let left = false;
  const leave = () => {
    if (left) return;
    left = true;
    // Intro del televisor desactivada a petición: vuelve la de siempre (el
    // logo vuela hasta el de la barra). introCristina() se deja por si se recupera.
    const conCara = false;
    if (conCara) {
      // El logo se desvanece (sin volar al nav) y entra la cara de Cristina.
      // La portada queda lista debajo (el logo aún la tapa) y, ya con su
      // tamaño final, entra la cara.
      root.classList.remove('preloader-active');
      root.classList.add('preloader-done');
      loader.classList.add('is-leaving');
      new Promise((r) => requestAnimationFrame(() => r())).then(introCristina).then(() => {
        window.dispatchEvent(new CustomEvent('ditbo:ready'));
        window.setTimeout(() => loader.remove(), 200);
      });
      return;
    }
    /* El logo vuela hasta el del nav (mismo archivo, mismo tamaño al llegar)
       mientras el fondo se desvanece; al aterrizar, el del nav toma el relevo. */
    const target = !reduced && document.querySelector('.site-nav .brand-wordmark');
    const to = target && target.getBoundingClientRect();
    const from = mark && mark.getBoundingClientRect();
    let flight = 0;
    if (to && from && to.width > 0 && to.bottom > 0 && to.top < window.innerHeight) {
      mark.style.setProperty('--fx', ((to.left + to.width / 2) - (from.left + from.width / 2)) + 'px');
      mark.style.setProperty('--fy', ((to.top + to.height / 2) - (from.top + from.height / 2)) + 'px');
      mark.style.setProperty('--fs', String(to.width / from.width));
      mark.style.setProperty('--fo', '1');
      root.classList.add('preloader-flying');
      flight = 820;
    }
    loader.classList.add('is-leaving');
    root.classList.remove('preloader-active');
    root.classList.add('preloader-done');
    window.dispatchEvent(new CustomEvent('ditbo:ready'));
    /* Fuera del DOM al acabar: libera sus capas del compositor. */
    window.setTimeout(() => {
      root.classList.remove('preloader-flying');
      loader.remove();
    }, Math.max(flight, 800));
  };

  /* Sin relevo a <img> al final: las capas usan el mismo viewBox que
     logo-ditbo.svg, y cambiar de una a otra movía los bordes un subpíxel
     (se veía como un pequeño salto del logo). */

  criticalStyles.then(warmSpline);

  /* El robot 3D cuenta como parte de la carga, pero nunca retiene la intro
     más de ~4,8 s desde que empezó la página. */
  const robotListo = () => (window.__splineLista
    ? cap(window.__splineLista, Math.max(0, 4800 - performance.now()))
    : Promise.resolve());

  /* Cristina en 3D (hero.js) también se espera, para que al entrar ya esté
     montada y no se vea el paso de la foto al 3D. Mismo tope que el robot. */
  const cristinaLista = () => (window.__cristina3d
    ? cap(window.__cristina3d, Math.max(0, 4800 - performance.now()))
    : Promise.resolve());

  Promise.all([introDone, criticalStyles])
    .then(() => Promise.all([runLanding(), visualReady, robotListo(), cristinaLista()]))
    .then(() => timeout(reduced ? 60 : 380)) // el logo completo, con su punto, se sostiene un instante
    .then(leave);

  /* Freno absoluto: ningún recurso puede retener la navegación. */
  window.setTimeout(() => {
    if (left) return;
    runLanding();
    leave();
  }, reduced ? 2600 : Math.max(5200, 6500 - performance.now()));
})();
