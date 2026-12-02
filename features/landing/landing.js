'use strict';

/* Eventos anónimos en GoatCounter (sin cookies ni identificadores; ver /legal/cookies.html).
   Si el script aún no ha cargado o un bloqueador lo impide, no pasa nada. */
function contarEvento(path, title) {
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title, event: true }); } catch (e) {}
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchDevice = window.matchMedia('(hover: none)').matches;
const mobileViewport = window.matchMedia('(max-width: 760px)').matches;
const lowEndDevice = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
  || (navigator.deviceMemory && navigator.deviceMemory <= 2);
const lightweightMotion = reduceMotion || touchDevice || mobileViewport || lowEndDevice;

/* Fondo vivo del hero.
   Dos cortes del mismo plano: 1280x720 (586 KB) en escritorio y 640x360
   (80 KB) en movil. Ninguno viaja con la pagina: preload="none" y src puesto por JS
   cuando el hilo queda libre, asi que no compite con el LCP. Y se pausa en
   cuanto el hero sale de pantalla: el vídeo esta en una capa fija que cubre
   toda la web, y decodificar durante el resto del scroll no aporta nada.
   Si el dispositivo pide ahorro de datos, va por red lenta, tiene muy poca
   memoria o pide menos movimiento, no se descarga nada: mandan las capas CSS
   (aurora + haz + rejilla), que ya se mueven solas. */
(function initAmbientVideo() {
  const video = document.getElementById('bg-video');
  if (!video || reduceMotion) return;

  const red = navigator.connection || {};
  const redLenta = red.saveData === true || /(^|-)2g$/.test(red.effectiveType || '');
  const memoriaJusta = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 1;
  if (redLenta || memoriaJusta) return;

  const fuente = mobileViewport ? (video.dataset.srcMovil || video.dataset.src) : video.dataset.src;
  if (!fuente) return;

  let montado = false;
  const montar = () => {
    if (montado) return;
    montado = true;
    video.src = fuente;
    video.load();
    video.play().catch(() => {});
    video.classList.add('is-live');
  };
  const arrancar = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(montar, { timeout: 1500 });
    else window.setTimeout(montar, 600);
  };
  // Con la intro delante, el vídeo espera a que termine su salida: decodificarlo
  // durante el fundido era lo que daba el tirón al entrar.
  if (document.documentElement.classList.contains('preloader-active')) {
    window.addEventListener('ditbo:ready', () => window.setTimeout(arrancar, 900), { once: true });
  } else arrancar();

  // Solo se reproduce mientras el hero esta a la vista.
  const hero = document.getElementById('inicio');
  if (!hero || !('IntersectionObserver' in window)) return;
  new IntersectionObserver((entradas) => {
    const visible = entradas.some((e) => e.isIntersecting);
    if (!montado) return;
    if (visible) video.play().catch(() => {});
    else video.pause();
  }, { rootMargin: '10% 0px' }).observe(hero);
})();

/* El recorte del degradado de «automatizada» espera a que las fuentes estén
   cargadas: pintar texto recortado mientras la fuente cambia es lo que en
   WebKit dejaba el degradado SIN recortar y tapaba el hero con un bloque
   blanco. Hasta entonces el titular es aqua sólido, perfectamente legible, y
   si JS no llega se queda así. Además el destello se pausa en cuanto el hero
   sale de pantalla: es la única animación que repinta texto. */
(function initTituloDestello() {
  const raiz = document.documentElement;
  const encender = () => raiz.classList.add('fx-listo');
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(encender).catch(encender);
    window.setTimeout(encender, 2500);
  } else {
    encender();
  }

  if (reduceMotion) return;

  /* Las animaciones decorativas del hero (aurora, haz y el destello del
     titular) arrancan cuando la pagina ya esta cargada y el hilo libre.
     Medido: corriendo durante la carga, el TBT movil pasa de ~310 ms a
     ~1.000 ms; arrancando despues, la carga no las paga y el usuario las ve
     igual. */
  const arrancar = () => {
    const ahora = () => raiz.classList.add('fx-anima');
    if ('requestIdleCallback' in window) requestIdleCallback(ahora, { timeout: 1200 });
    else window.setTimeout(ahora, 400);
  };
  if (document.readyState === 'complete') arrancar();
  else window.addEventListener('load', arrancar, { once: true });

  // Y se paran en cuanto el hero sale de pantalla: la capa es fija y cubre
  // toda la web, asi que animarla durante el resto del scroll no aporta nada.
  const hero = document.getElementById('inicio');
  if (!hero || !('IntersectionObserver' in window)) return;
  new IntersectionObserver((entradas) => {
    raiz.classList.toggle('fx-quieto', !entradas.some((e) => e.isIntersecting));
  }, { rootMargin: '10% 0px' }).observe(hero);
})();

(function initHeroEnhancements() {
  const hero = document.querySelector('[data-spotlight]');
  if (!hero || reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;
  let frame = 0;
  hero.addEventListener('pointermove', (event) => {
    const clientX = event.clientX, clientY = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      const rect = hero.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * 100;
      const y = ((clientY - rect.top) / rect.height) * 100;
      hero.style.setProperty('--spotlight-x', `${x.toFixed(2)}%`);
      hero.style.setProperty('--spotlight-y', `${y.toFixed(2)}%`);
      frame = 0;
    });
  });
})();

// Escenarios alineados con las 4 cards (Consulta capturada > Hueco propuesto >
// Ausencia evitada > Paciente recuperado). Cada burbuja: [quien, texto, hora].
const phoneScenarios = [
  {
    status: 'preguntando disponibilidad...',
    label: 'Pedir una cita',
    action: 'Consulta cualificada',
    time: 'Limpieza · datos confirmados',
    bubbles: [
      ['patient', 'Hola, quería pedir cita para una limpieza. Mejor por la tarde.', '9:40'],
      ['ai', 'Hola, le atiende el asistente de la clínica. ¿Es una limpieza rutinaria o tiene alguna molestia?', '9:40'],
      ['patient', 'Rutinaria, sin dolor. Ya he ido otras veces.', '9:41'],
      ['ai', 'Perfecto. ¿Me indica su nombre para localizar la ficha?', '9:41'],
      ['patient', 'Laura Pérez.', '9:42'],
      ['ai', 'Gracias, Laura. Dejo anotada limpieza rutinaria y preferencia de tarde. Recepción le confirma el hueco disponible.', '9:42'],
    ],
  },
  {
    status: 'en línea',
    label: 'Cambiar una cita',
    action: 'Cambio de cita solicitado',
    time: 'Pendiente de confirmación final',
    bubbles: [
      ['patient', 'Necesito cambiar mi cita del jueves. ¿Puede ser por la tarde?', '9:43'],
      ['ai', 'Lo anoto. Antes de pasarlo a recepción: ¿sigue usando el teléfono terminado en 214?', '9:43'],
      ['patient', 'Sí, correcto.', '9:44'],
      ['ai', 'Perfecto. Recepción revisa agenda y le confirma la opción de última hora que encaje mejor.', '9:44'],
      ['patient', 'Gracias.', '9:45'],
      ['ai', 'Gracias a usted. Si necesita cambiarla después, puede responder a este mismo chat.', '9:45'],
    ],
  },
  {
    status: 'en línea',
    label: 'Recordatorio y no-show · configuración incluida',
    action: 'Cambio preparado',
    time: 'Recepción avisada',
    bubbles: [
      ['ai', 'Hola, Ana. Le recordamos su cita de mañana a las 10:15. ¿Puede confirmarnos si acudirá?', '8:02'],
      ['patient', 'Uy, creo que no voy a poder.', '8:03'],
      ['ai', 'De acuerdo. ¿Quiere que intentemos moverla esta semana o prefiere dejarla para más adelante?', '8:03'],
      ['patient', 'Esta semana, si puede ser por la tarde.', '8:04'],
      ['ai', 'Anoto preferencia de tarde y aviso para liberar el hueco de mañana. Recepción le confirma la nueva cita.', '8:04'],
    ],
  },
  {
    status: 'en línea',
    label: 'Lista de espera · configuración incluida',
    action: 'Hueco recolocado',
    time: 'Lista de espera avisada',
    bubbles: [
      ['ai', 'Hola, Marta. Se ha liberado un hueco para mañana a las 17:30 y usted estaba en lista de espera. ¿Le interesa?', '16:20'],
      ['patient', '¡Sí! Me viene mucho mejor que el de dentro de tres semanas.', '16:21'],
      ['ai', '¿Le confirmo entonces que dejamos el de mañana y liberamos el otro?', '16:21'],
      ['patient', 'Sí, perfecto.', '16:22'],
      ['ai', 'Hecho. Recepción confirma el cambio y el hueco antiguo vuelve a la agenda.', '16:22'],
    ],
  },
  {
    status: 'en línea',
    label: 'Pasar a una persona',
    action: 'Pasado a recepción',
    time: 'Prioridad alta',
    bubbles: [
      ['patient', 'Llevo desde anoche con un dolor de muela fuerte, casi no he dormido.', '8:12'],
      ['ai', 'Lo siento. Para ayudarle bien: ¿hay inflamación, fiebre o dolor al morder?', '8:12'],
      ['patient', 'Está algo hinchado y me duele al masticar.', '8:13'],
      ['ai', 'Gracias. Esto lo valora una persona: aviso a recepción con prioridad alta para que le llamen cuanto antes.', '8:13'],
      ['patient', 'Gracias, quedo atento.', '8:14'],
    ],
  },
  {
    status: 'en línea',
    label: 'Paciente dormido · configuración incluida',
    action: 'Interés recuperado',
    time: 'Revisión solicitada',
    bubbles: [
      ['ai', 'Hola, Javier. Le escribimos de la clínica porque tiene pendiente la revisión anual. ¿Quiere que le pasemos opciones?', 'Lun'],
      ['patient', 'Sí, se me pasó. ¿Hay algo esta semana?', 'Lun'],
      ['ai', 'Lo revisa recepción. Para orientar la búsqueda: ¿le viene mejor mañana o tarde?', 'Lun'],
      ['patient', 'Tardes, por favor.', 'Lun'],
      ['ai', 'Anotado. Recepción le confirmará un hueco de tarde si hay disponibilidad esta semana.', 'Lun'],
    ],
  },
];

// true cuando el visitante ha activado el chat de demo REAL: la animacion
// guionizada deja de repintar el movil (los pasos del scroll ya no mandan).
let demoLive = false;
// Ping a /demo/estado (lo crea initDemoChat). Resuelve a true si hay backend:
// entonces el movil ofrece elegir entre ver la animacion o escribir de verdad.
let demoEstadoPromise = null;
// La define initDemoChat: enseña el pill "Escribir yo" sobre el movil (V2:
// el guion corre de fondo y el CTA flota encima).
let demoMostrarCTA = null;
// true cuando hay una llamada de voz REAL en curso: el guion de #voice-chat para.
let vozLive = false;
// La define el guion de voz: detiene su bucle (la usa la llamada real).
let vozPararGuion = null;
// La define el guion de voz: arranca el bucle (se retoma al colgar).
let vozArrancarGuion = null;

// Base de la API del backend: mismo origen en local, api.ditbo.es en produccion.
const DEMO_API_BASE = window.DITBO_API
  || (['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'https://api.ditbo.es');

// Modo presentacion (solo Alex): si la URL trae ?demo_key=XXXX, se guarda y se
// borra de la barra al instante; a partir de ahi se adjunta a las llamadas de la
// API para saltar el limite por IP (backend: DEMO_BYPASS_KEY). El JUEGO publico
// no lleva clave, asi que sigue con su limite. La clave NO se hardcodea aqui:
// solo se reenvia la que el propio Alex mete en la URL, asi el repo publico no
// filtra ningun secreto. Va como query param (no cabecera) para no disparar el
// preflight CORS (allow_headers solo permite content-type).
const DEMO_KEY_STORE = 'ditbo-demo-key';
(function capturarDemoKey() {
  try {
    const p = new URLSearchParams(location.search);
    const k = p.get('demo_key');
    if (!k) return;
    localStorage.setItem(DEMO_KEY_STORE, k); // persiste (chat + voz, aguanta reload)
    p.delete('demo_key');
    const q = p.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    console.log('[demo] modo presentacion activo (clave guardada, URL limpiada)');
  } catch (e) { /* nada */ }
})();
function conClave(url) {
  let k = null;
  try { k = localStorage.getItem(DEMO_KEY_STORE); } catch (e) { /* nada */ }
  if (!k) return url;
  return url + (url.includes('?') ? '&' : '?') + 'demo_key=' + encodeURIComponent(k);
}

// Burbuja de chat compartida entre la animacion guionizada y la demo real.
function makeWaBubble(kind, text, time) {
  const bubble = document.createElement('div');
  bubble.className = `bubble ${kind}`;
  const body = document.createElement('span');
  body.className = 'b-text';
  body.textContent = text;
  const meta = document.createElement('span');
  meta.className = 'b-meta';
  meta.textContent = time || '';
  bubble.appendChild(body);
  bubble.appendChild(meta);
  return bubble;
}

function renderPhone(chatEl, statusEl, scenario, instant = false) {
  if (!chatEl || !scenario || demoLive) return;
  if (chatEl._bubbleTimers) {
    chatEl._bubbleTimers.forEach((timer) => clearTimeout(timer));
  }
  chatEl._bubbleTimers = [];
  chatEl.innerHTML = '';

  function appendOutcome() {
    const chip = document.createElement('div');
    const label = document.createElement('b');
    const detail = document.createElement('span');

    chip.className = 'wa-system';
    label.textContent = scenario.action;
    detail.textContent = scenario.time;
    chip.appendChild(label);
    chip.appendChild(detail);
    chatEl.appendChild(chip);
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  // Sin animacion: pinta todo de golpe.
  if (reduceMotion || instant) {
    if (statusEl) statusEl.textContent = 'en l\u00ednea';
    scenario.bubbles.forEach(([kind, text, time]) => chatEl.appendChild(makeWaBubble(kind, text, time)));
    appendOutcome();
    return;
  }

  let elapsed = 70;
  let typingBubble = null;

  function clearTyping() {
    if (typingBubble) { typingBubble.remove(); typingBubble = null; }
  }
  function appendBubble(kind, text, time) {
    clearTyping();
    chatEl.appendChild(makeWaBubble(kind, text, time));
    chatEl.scrollTop = chatEl.scrollHeight;
  }
  function showTyping(kind) {
    clearTyping();
    typingBubble = document.createElement('div');
    typingBubble.className = `bubble ${kind} typing`;
    typingBubble.innerHTML = '<span></span><span></span><span></span>';
    chatEl.appendChild(typingBubble);
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  scenario.bubbles.forEach(([kind, text, time], index) => {
    if (statusEl && kind === 'ai') {
      chatEl._bubbleTimers.push(setTimeout(() => { statusEl.textContent = 'escribiendo...'; }, Math.max(0, elapsed - 70)));
    }
    if (index > 0) {
      chatEl._bubbleTimers.push(setTimeout(() => showTyping(kind), elapsed));
      elapsed += 170;
    }
    chatEl._bubbleTimers.push(setTimeout(() => {
      appendBubble(kind, text, time);
      if (statusEl) statusEl.textContent = 'en l\u00ednea';
    }, elapsed));
    elapsed += Math.max(1800, Math.min(4200, text.length * 35));
  });
  chatEl._bubbleTimers.push(setTimeout(appendOutcome, elapsed + 320));
}







(function initDiscovery() {
  const board = document.getElementById('discovery-board');
  if (!board) return;

  const data = {
    llamadas: {
      kicker: 'Llamadas perdidas',
      title: 'Recupera oportunidades aunque nadie coja el tel\u00e9fono.',
      copy: 'Cuando entra una llamada perdida, ditbo prepara respuesta, prioridad y seguimiento para que no quede en el aire.',
      lines: ['68%', '76%', '48%'],
      detected: 'Llamada perdida sin seguimiento',
      decision: 'Priorizar por horario y motivo probable',
      next: 'Enviar mensaje de recuperaci\u00f3n',
    },
    agenda: {
      kicker: 'Agenda viva',
      title: 'Mueve citas y protege los huecos buenos.',
      copy: 'Propone alternativas, evita solapes y prepara los cambios que recepción debe confirmar.',
      lines: ['74%', '88%', '52%'],
      detected: 'Hueco disponible en agenda',
      decision: 'Cruzar preferencia del paciente con disponibilidad',
      next: 'Proponer dos opciones cerradas',
    },
    noshows: {
      kicker: 'No-shows',
      title: 'Actúa antes de que el hueco se pierda.',
      copy: 'Detecta citas sin confirmar, prepara recordatorios por plantilla y escala los casos que necesitan una persona.',
      lines: ['62%', '80%', '42%'],
      detected: 'Cita sin confirmar',
      decision: 'Medir riesgo y activar recordatorio',
      next: 'Recordar con plantilla aprobada',
    },
    reactivacion: {
      kicker: 'Pacientes dormidos',
      title: 'Vuelve a llenar agenda sin perseguir a mano.',
      copy: 'Segmenta revisiones pendientes y prepara reactivacion con plantilla aprobada por Meta.',
      lines: ['86%', '54%', '66%'],
      detected: 'Paciente 8 meses sin volver',
      decision: 'Preparar motivo y oferta de revisi\u00f3n',
      next: 'Preparar plantilla de reactivacion',
    },
    whatsapp: {
      kicker: 'WhatsApp',
      title: 'Vista previa del canal de WhatsApp.',
      copy: 'Incluido en los planes. El canal se activa cuando Meta aprueba la cuenta de WhatsApp Business de la clínica y sus plantillas.',
      lines: ['82%', '58%', '70%'],
      detected: 'Paciente pide limpieza fuera de horario',
      decision: 'Confirmar datos y buscar hueco real',
      next: 'Responder + preparar cita',
    },
  };

  const els = {
    kicker: document.getElementById('discovery-kicker'),
    title: document.getElementById('discovery-title'),
    copy: document.getElementById('discovery-copy'),
    lines: document.getElementById('discovery-lines'),
    detected: document.getElementById('system-detected'),
    decision: document.getElementById('system-decision'),
    next: document.getElementById('system-next'),
    nodes: Array.from(board.querySelectorAll('[data-discovery]')),
  };

  function select(key) {
    const item = data[key] || data.whatsapp;
    els.kicker.textContent = item.kicker;
    els.title.textContent = item.title;
    els.copy.textContent = item.copy;
    els.lines.innerHTML = item.lines.map((w) => `<span style="--w:${w}"></span>`).join('');
    if (els.detected) els.detected.textContent = item.detected;
    if (els.decision) els.decision.textContent = item.decision;
    if (els.next) els.next.textContent = item.next;
    els.nodes.forEach((node) => node.classList.toggle('active', node.dataset.discovery === key));
  }

  els.nodes.forEach((node) => {
    node.addEventListener('mouseenter', () => select(node.dataset.discovery));
    node.addEventListener('focus', () => select(node.dataset.discovery));
    node.addEventListener('click', () => select(node.dataset.discovery));
  });

  let pointerFrame = 0;
  board.addEventListener('pointermove', (event) => {
    const clientX = event.clientX, clientY = event.clientY;
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      const rect = board.getBoundingClientRect();
      board.style.setProperty('--mx', `${((clientX - rect.left) / rect.width) * 100}%`);
      board.style.setProperty('--my', `${((clientY - rect.top) / rect.height) * 100}%`);
      pointerFrame = 0;
    });
  });
})();

(function initStoryScenes() {
  const phone = document.getElementById('story-phone');
  const chat = document.getElementById('story-phone-chat');
  const status = document.getElementById('story-status');
  const chooser = document.querySelector('.story-chooser');
  if (!phone || !chat || !chooser) return;
  const buttons = [...chooser.querySelectorAll('[data-scene]')];
  const pause = chooser.querySelector('[data-scene-pause]');
  const caption = document.getElementById('story-scene-caption');
  const labels = phoneScenarios.map((escena) => escena.label);
  // Rail de avance: seis tramos, el activo se llena durante lo que dura la
  // escena. Es lo que convierte el carrusel automatico en un recorrido: se ve
  // por donde vas y cuanto queda. Solo transform en una barra de 2 px.
  const tramos = [...document.querySelectorAll('#story-avance > span')];
  function pintarAvance(activo, duracion) {
    tramos.forEach((tramo, i) => {
      const barra = tramo.firstElementChild;
      tramo.classList.toggle('es-pasado', i < activo);
      tramo.classList.toggle('es-activo', i === activo);
      if (barra) barra.style.animation = 'none';
    });
    // El reinicio se hace en el siguiente fotograma. Leer offsetWidth para
    // forzarlo, como se suele hacer, son seis reflows sincronos por escena.
    requestAnimationFrame(() => {
      const barra = tramos[activo] && tramos[activo].firstElementChild;
      if (!barra) return;
      barra.style.animation = duracion ? `storyAvance ${duracion}ms linear forwards` : '';
    });
  }
  let index = 0, timer = null, visible = false, paused = reduceMotion;
  function stop() {
    clearTimeout(timer);
    (chat._bubbleTimers || []).forEach(clearTimeout);
  }
  function show(next = index) {
    stop(); index = next;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    caption.textContent = labels[index];
    if (demoLive || !visible || document.hidden) return;
    renderPhone(chat, status, phoneScenarios[index], paused);
    if (demoEstadoPromise && demoMostrarCTA) demoEstadoPromise.then(ok => { if (ok) demoMostrarCTA(); }).catch(() => {});
    if (!paused) {
      const reading = phoneScenarios[index].bubbles.reduce((sum, bubble) => sum + Math.max(1800, Math.min(4200, bubble[1].length * 35)) + 170, 5000);
      pintarAvance(index, reading);
      timer = setTimeout(() => show((index + 1) % phoneScenarios.length), reading);
    } else {
      pintarAvance(index, 0);
    }
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
  pause.hidden = reduceMotion;
  pause.addEventListener('click', () => {
    if (reduceMotion) return;
    paused = !paused;
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = paused ? 'Reproducir escenas' : 'Leer sin animación';
    show();
  });
  pause.setAttribute('aria-pressed', String(paused));
  pause.textContent = paused ? 'Reproducir escenas' : 'Leer sin animación';
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) show(); else stop();
  }, {threshold: .15});
  observer.observe(phone);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : show());
  show();
})();

(function initSystemCases() {
  const wrap = document.getElementById('system-cases');
  const win = document.getElementById('discovery-board');
  if (!wrap || !win) return;

  const tabs = Array.from(wrap.querySelectorAll('.os-tab'));
  const steps = Array.from(win.querySelectorAll('.os-step'));
  const els = {
    message: document.getElementById('case-message'),
    decision: document.getElementById('case-decision'),
    action: document.getElementById('case-action'),
    done: document.getElementById('case-done'),
    human: document.getElementById('case-human'),
    metricLabel: document.getElementById('case-metric-label'),
    metricVal: document.getElementById('case-metric-val'),
    meter: document.getElementById('case-meter'),
    note: document.getElementById('case-note'),
    caption: document.getElementById('os-caption'),
  };

  const cases = {
    llamadas: {
      caption: 'Cuando nadie puede coger el teléfono, Cristina atiende la llamada, entiende qué quiere el paciente y le da cita o deja el caso apuntado para recepción.',
      message: 'Llaman a las 14:10. La clínica está cerrada para comer y nadie puede coger.',
      decision: 'Cristina coge, se presenta como asistente con IA y pregunta qué necesita: una revisión para esta semana.',
      action: 'Le ofrece dos huecos libres de la agenda, reserva el que elige y recepción lo ve en el panel al volver.',
      done: 9, human: 2, metric: 'Llamadas atendidas', value: 100,
      note: 'Datos de ejemplo, no de una clínica real.',
    },
    agenda: {
      caption: 'Si alguien anula, ditbo ofrece ese hueco a los pacientes en lista de espera para que no quede vacío. (En desarrollo.)',
      message: 'Un paciente anula su cita de mañana a las 18:30.',
      decision: 'ditbo mira quién está en lista de espera y prefiere esa hora.',
      action: 'Les escribe ofreciendo el hueco y lo reserva para el primero que dice que sí.',
      done: 21, human: 1, metric: 'Agenda ocupada', value: 88,
      note: 'Datos de ejemplo, no de una clínica real.',
    },
    noshows: {
      caption: 'El día antes, ditbo recuerda cada cita y pide confirmación. Si el paciente no puede venir, la cambia y el hueco queda libre a tiempo.',
      message: 'Mañana a las 10:15 hay una cita sin confirmar. Ese paciente ya faltó una vez.',
      decision: 'ditbo la marca como cita con riesgo de que no venga.',
      action: 'Le manda un recordatorio y le pregunta si viene, si quiere cambiarla o si prefiere hablar con recepción.',
      done: 17, human: 4, metric: 'Riesgo de ausencia', value: 64,
      note: 'Datos de ejemplo, no de una clínica real.',
    },
    reactivacion: {
      caption: 'Encuentra a los pacientes que llevan meses sin venir y les escribe para que pidan su revisión.',
      message: 'Una paciente no viene desde hace 8 meses y tiene la revisión pendiente.',
      decision: 'ditbo prepara un mensaje personal recordándole la revisión.',
      action: 'Se lo envía y, si contesta que sí, le ofrece huecos de esta semana.',
      done: 32, human: 5, metric: 'Vuelven a la consulta', value: 58,
      note: 'Datos de ejemplo, no de una clínica real.',
    },
    whatsapp: {
      caption: 'Contesta los WhatsApp de los pacientes y da cita sin que recepción tenga que escribir. Se activa con la cuenta de WhatsApp Business de la clínica.',
      message: '«Hola, ¿tenéis hueco para una limpieza? Mejor por la tarde.»',
      decision: 'ditbo entiende que quiere cita de limpieza y que prefiere la tarde.',
      action: 'Le propone dos huecos de tarde y deja la cita lista cuando elige.',
      done: 14, human: 3, metric: 'Respuestas sin recepción', value: 82,
      note: 'Datos de ejemplo, no de una clínica real.',
    },
  };

  let stepTimer = null;
  function lightSteps() {
    if (stepTimer) clearTimeout(stepTimer);
    steps.forEach((s) => s.classList.remove('lit'));
    if (lightweightMotion) { steps.forEach((s) => s.classList.add('lit')); return; }
    let i = 0;
    const next = () => {
      if (i >= steps.length) return;
      steps[i].classList.add('lit');
      i += 1;
      stepTimer = setTimeout(next, 520);
    };
    next();
  }

  function countUp(el, target) {
    if (!el) return;
    if (lightweightMotion) { el.textContent = String(target); return; }
    const start = performance.now();
    const dur = 650;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function select(key) {
    const data = cases[key] || cases.llamadas;
    if (els.caption) els.caption.textContent = data.caption;
    if (els.message) els.message.textContent = data.message;
    if (els.decision) els.decision.textContent = data.decision;
    if (els.action) els.action.textContent = data.action;
    if (els.note) els.note.textContent = data.note;
    if (els.metricLabel) els.metricLabel.textContent = data.metric;
    if (els.metricVal) els.metricVal.textContent = `${data.value}%`;
    if (els.meter) els.meter.style.setProperty('--w', `${data.value}%`);
    win.style.setProperty('--os-scan', `${8 + data.value * 0.82}%`);
    win.setAttribute('aria-labelledby', `tab-${key}`);
    document.getElementById('os-body')?.setAttribute('aria-labelledby', `tab-${key}`);
    countUp(els.done, data.done);
    countUp(els.human, data.human);
    tabs.forEach((tab) => {
      const on = tab.dataset.case === key;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });
    if (!lightweightMotion) {
      win.classList.remove('swap');
      void win.offsetWidth;
      win.classList.add('swap');
    }
    lightSteps();
  }

  // Auto-demo: rota entre casos hasta que el usuario interactua.
  let autoIndex = 0;
  let auto = null;
  let userStoppedAuto = false;
  const keys = Object.keys(cases);
  function stopAuto() { if (auto) { clearInterval(auto); auto = null; } }
  function startAuto() {
    if (lightweightMotion || userStoppedAuto || auto || document.hidden) return;
    auto = setInterval(() => {
      autoIndex = (autoIndex + 1) % keys.length;
      select(keys[autoIndex]);
    }, 4200);
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => { userStoppedAuto = true; stopAuto(); select(tab.dataset.case); });
    tab.addEventListener('mouseenter', () => { userStoppedAuto = true; stopAuto(); select(tab.dataset.case); });
    tab.addEventListener('focus', () => { userStoppedAuto = true; stopAuto(); select(tab.dataset.case); });
    tab.addEventListener('keydown', (event) => {
      const current = tabs.indexOf(tab);
      let next = current;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      userStoppedAuto = true;
      stopAuto();
      select(tabs[next].dataset.case);
      tabs[next].focus();
    });
  });

  if (!lightweightMotion && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) startAuto();
      else stopAuto();
    }, { rootMargin: '120px 0px' }).observe(win);
    document.addEventListener('visibilitychange', () => document.hidden ? stopAuto() : startAuto());
  } else if (!lightweightMotion) startAuto();

  select(keys[0]);
})();

(function initPanelDemo() {
  const marco = document.getElementById('panel-demo');
  // El panel pesa y ejecuta mucho: se carga solo cuando el visitante se acerca a él.
  if (marco && marco.dataset.src && !marco.src) {
    const cargar = () => { if (!marco.getAttribute('src')) marco.src = marco.dataset.src; };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { cargar(); io.disconnect(); } }, { rootMargin: '900px 0px' });
      io.observe(marco);
    } else cargar();
  }
  // Fuera de pantalla el panel no se pinta (ahorra fps al hacer scroll).
  if (marco && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { marco.style.visibility = e.isIntersecting ? 'visible' : 'hidden'; }, { rootMargin: '300px 0px' }).observe(marco);
  }
  const botones = Array.from(document.querySelectorAll('[data-panel]'));
  if (!marco || !botones.length) return;
  botones.forEach((b) => b.addEventListener('click', () => {
    botones.forEach((x) => x.classList.toggle('on', x === b));
    try { marco.contentWindow.postMessage({ ir: b.dataset.panel }, location.origin); } catch (e) {}
  }));
})();

(function initInbox() {
  const list = document.getElementById('message-list');
  const els = {
    avatar: document.getElementById('reader-avatar'),
    from: document.getElementById('reader-from'),
    meta: document.getElementById('reader-meta'),
    pill: document.getElementById('reader-pill'),
    subject: document.getElementById('reader-subject'),
    summary: document.getElementById('reader-summary'),
    draft: document.getElementById('reader-draft'),
    action: document.getElementById('reader-action'),
    body: document.getElementById('reader-body'),
  };
  if (!list || !els.from) return;

  // Colores por etiqueta (coinciden con la leyenda del sidebar)
  const labelColor = {
    Prioritario: '#ff8066',
    Cita: '#5af0d8',
    Cambio: '#f1b64b',
    Reactivar: '#3978ff',
    Info: '#a4f4fd',
  };

  const messages = [
    {
      from: 'Carlos Martín', avatar: 'C', time: '8:12', label: 'Prioritario', unread: true,
      subject: 'Dolor de muela desde anoche',
      preview: 'Dolor fuerte, pide cita para hoy.',
      meta: 'Mensaje \u00b7 8:12 \u00b7 prioridad alta',
      summary: 'Dolor agudo. ditbo pregunta por síntomas, marca prioridad alta y prepara el caso para recepción.',
      body: ['Llevo desde anoche con un dolor de muela fuerte, casi no he dormido.', '\u00bfTen\u00e9is alg\u00fan hueco para hoy? Es bastante urgente.'],
      draft: 'Lo siento, Carlos. Para ayudarte bien: \u00bfhay inflamaci\u00f3n, fiebre o dolor al morder? Aviso a recepci\u00f3n para que te llamen cuanto antes.',
      cta: 'Pasar a recepci\u00f3n',
    },
    {
      from: 'Laura Pérez', avatar: 'L', time: '9:41', label: 'Cita', unread: true,
      subject: 'Limpieza esta semana',
      preview: 'Prefiere por la tarde, tel\u00e9fono confirmado.',
      meta: 'Mensaje \u00b7 9:41',
      summary: 'Paciente interesada en limpieza. ditbo confirma motivo, datos y preferencia antes de proponer huecos.',
      body: ['Hola, necesito una limpieza esta semana.', 'Si puede ser por la tarde, mejor. Gracias.'],
      draft: 'Hola Laura, perfecto. \u00bfSer\u00eda una limpieza normal y sigues usando este tel\u00e9fono? Si es as\u00ed, te paso dos huecos de tarde.',
      cta: 'Preguntar y preparar cita',
    },
    {
      from: 'Familia Soler', avatar: 'S', time: '9:08', label: 'Cita', unread: true,
      subject: 'Primera visita para mi hijo',
      preview: 'Ni\u00f1o de 7 a\u00f1os, revisi\u00f3n general.',
      meta: 'Mensaje \u00b7 9:08',
      summary: 'Primera visita infantil. ditbo pide datos b\u00e1sicos y ofrece pasar el caso a odontopediatr\u00eda.',
      body: ['Buenos d\u00edas, quer\u00eda pedir cita para mi hijo de 7 a\u00f1os.', 'Es la primera vez que viene a la cl\u00ednica.'],
      draft: 'Encantados de recibirle. Para orientarle bien: \u00bfla visita es revisi\u00f3n general o hay alguna molestia? Despu\u00e9s le paso opciones con odontopediatr\u00eda.',
      cta: 'Pedir datos',
    },
    {
      from: 'Marta Ruiz', avatar: 'M', time: 'Ayer', label: 'Cambio', unread: false,
      subject: 'Mover la cita del jueves',
      preview: 'No puede asistir, pide el viernes.',
      meta: 'Mensaje \u00b7 ayer 19:02',
      summary: 'La paciente pide cambio. ditbo pregunta disponibilidad y deja el nuevo hueco preparado para confirmar.',
      body: ['No voy a poder ir el jueves al final.', '\u00bfMe lo pod\u00e9is cambiar al viernes?'],
      draft: 'Sin problema, Marta. El viernes veo disponibilidad a las 12:00. \u00bfTe encaja ese horario para dejar el cambio preparado?',
      cta: 'Preparar cambio',
    },
    {
      from: 'Javier Gómez', avatar: 'J', time: 'Ayer', label: 'Info', unread: false,
      subject: 'Dudas con el presupuesto de ortodoncia',
      preview: 'Pregunta por financiaci\u00f3n y plazos.',
      meta: 'Mensaje \u00b7 ayer 17:40',
      summary: 'Consulta sobre el presupuesto de ortodoncia. ditbo responde dudas frecuentes y ofrece llamada con coordinadora.',
      body: ['Me pasasteis el presupuesto de ortodoncia la semana pasada.', '\u00bfHay opci\u00f3n de pagarlo a plazos?'],
      draft: 'Hola Javier, s\u00ed: financiamos la ortodoncia hasta en 12 meses sin intereses. \u00bfTe llamo ma\u00f1ana para verlo contigo?',
      cta: 'Enviar respuesta',
    },
    {
      from: 'Ana López', avatar: 'A', time: 'Lun', label: 'Cambio', unread: false,
      subject: 'Confirmaci\u00f3n cita 10:15',
      preview: 'Sin confirmar, 1 ausencia previa.',
      meta: 'Recordatorio \u00b7 lunes',
      summary: 'Cita sin confirmar con riesgo de ausencia. ditbo pide confirmaci\u00f3n o reprogramaci\u00f3n antes de tocar la agenda.',
      body: ['Recordatorio enviado para la cita de ma\u00f1ana a las 10:15.', 'Paciente con una ausencia previa. A la espera de confirmaci\u00f3n.'],
      draft: 'Hola Ana, te recordamos tu cita ma\u00f1ana a las 10:15. Responde S\u00cd para confirmar o NO para reprogramarla.',
      cta: 'Reenviar recordatorio',
    },
    {
      from: 'Pacientes dormidos', avatar: 'P', time: 'Lun', label: 'Reactivar', unread: false,
      subject: '12 pacientes sin revisi\u00f3n hace +6 meses',
      preview: 'Segmento listo para reactivar.',
      meta: 'Campa\u00f1a \u00b7 lunes',
      summary: '12 pacientes con revisi\u00f3n pendiente y alta probabilidad de retorno. Campa\u00f1a personalizada lista para enviar.',
      body: ['Segmento: \u00faltima visita hace m\u00e1s de 6 meses.', '12 candidatos a revisi\u00f3n y limpieza con buen hist\u00f3rico.'],
      draft: 'Hola {nombre}, hace tiempo que no vemos tu revisi\u00f3n. Si te viene bien retomarla, podemos pasarte opciones para esta semana.',
      cta: 'Enviar seguimiento',
    },
  ];

  // La marca en texto: «i» y «o» en aqua, igual que el logo (medidor y dial).
  function brandify(str) {
    return String(str).replace(/ditbo/g, 'd<span class="b-ai">i</span>tb<span class="b-ai">o</span>');
  }

  function render(index) {
    const m = messages[index];
    els.avatar.textContent = m.avatar;
    els.from.textContent = m.from;
    els.meta.textContent = m.meta;
    els.pill.textContent = m.label;
    els.pill.style.color = labelColor[m.label] || 'var(--aqua)';
    if (els.subject) els.subject.textContent = m.subject;
    els.summary.innerHTML = brandify(m.summary);
    if (els.draft) els.draft.textContent = m.draft;
    if (els.action) els.action.textContent = m.cta;
    els.body.innerHTML = '';
    m.body.forEach((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      els.body.appendChild(p);
    });
    Array.from(list.children).forEach((child, i) => {
      const on = i === index;
      child.classList.toggle('active', on);
      if (on) child.classList.remove('unread');
    });
  }

  messages.forEach((m, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `message-item${index === 0 ? ' active' : ''}${m.unread ? ' unread' : ''}`;
    const color = labelColor[m.label] || 'var(--aqua)';
    item.innerHTML = `
      <span class="mi-tag" style="background:${color}"></span>
      <span class="mi-from">${m.from}</span>
      <span class="mi-time">${m.time}</span>
      <span class="mi-sub">${m.subject}</span>
      <span class="mi-prev">${m.preview}</span>
    `;
    item.addEventListener('click', () => render(index));
    list.appendChild(item);
  });
  render(0);
})();



/* -------------------------------------------------------------------
   Cal.com — carga perezosa.

   El snippet oficial se autoinyecta al evaluarse: llama a Cal("init") y eso
   mete embed.js en el <head> durante la carga de la pagina. Aqui NO. En movil
   el LCP lo gobierna el ancho de banda (2.758 KiB a ~200 KiB/s), asi que un
   origen de terceros mas en el arranque lo empeora — el mismo error que ya
   costo 22 s de TBT con Spline.

   Se arranca al ABRIR el modal: eso es intencion del usuario, ocurre siempre
   despues del LCP, y le da al visitante los segundos que tarda en rellenar el
   formulario para que embed.js llegue. Lighthouse no abre modales: coste 0.
   ------------------------------------------------------------------- */
const CAL_LINK = 'aitomat/demo';
const CAL_NS = 'demo';

function ensureCal() {
  if (window.__calLoading) return window.__calLoading;
  window.__calLoading = new Promise((resolve, reject) => {
    // El preconnect va aqui, no en el <head>: en la carga costaria un
    // handshake para algo que el 99% de las visitas no usa.
    const pre = document.createElement('link');
    pre.rel = 'preconnect';
    pre.href = 'https://app.cal.com';
    pre.crossOrigin = 'anonymous';
    document.head.appendChild(pre);

    // Cargador oficial de Cal, tal cual, pero disparado por nosotros.
    (function (C, A, L) {
      let p = function (a, ar) { a.q.push(ar); };
      let d = C.document;
      C.Cal = C.Cal || function () {
        let cal = C.Cal; let ar = arguments;
        if (!cal.loaded) {
          cal.ns = {}; cal.q = cal.q || [];
          const sc = d.createElement('script');
          sc.src = A;
          sc.onload = resolve;
          sc.onerror = reject;
          d.head.appendChild(sc);
          cal.loaded = true;
        }
        if (ar[0] === L) {
          const api = function () { p(api, arguments); };
          const namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === 'string') {
            cal.ns[namespace] = cal.ns[namespace] || api;
            p(cal.ns[namespace], ar);
            p(cal, ['initNamespace', namespace]);
          } else p(cal, ar);
          return;
        }
        p(cal, ar);
      };
    })(window, 'https://app.cal.com/embed/embed.js', 'init');

    window.Cal('init', CAL_NS, { origin: 'https://app.cal.com' });
    window.Cal.config = window.Cal.config || {};
    // FALSE a proposito: con true, Cal reenvia los query params de nuestra URL
    // a app.cal.com. La landing usa ?demo_key= como bypass de la demo y ese
    // valor acabaria en un tercero.
    window.Cal.config.forwardQueryParams = false;

  // Tokens reales de la landing, no el tema "dark" de serie, que deja un
  // recuadro gris dentro de una marca aqua.
  //
  // EN LOS DOS TEMAS a proposito: quien decide si el Booker se pinta claro u
  // oscuro es la configuracion del tipo de evento en el panel de Cal, no este
  // `theme`. Definiendo solo `dark`, si Cal resuelve claro no se aplica nada y
  // sale el gris de serie. La landing es oscura siempre, asi que los mismos
  // valores valen para ambos.
  //
  // Todo en hex: la documentacion de Cal solo usa hex y los valores con alfa
  // pueden no parsear. Los equivalentes solidos salen del design system.
  //
  // OJO, bug conocido de Cal (calcom/cal.com#16732): `--cal-brand-color` se
  // escribe inline y la hoja del embed no le gana por especificidad, asi que
  // el spinner de carga puede seguir saliendo oscuro. No tiene arreglo desde
  // aqui; se cambia en Ajustes > Apariencia del panel de Cal.
  const CAL_VARS = {
    'cal-brand': '#5af0d8',
    'cal-brand-emphasis': '#7be7ff',
    'cal-brand-text': '#050706',
    'cal-text': '#f7fbf8',
    'cal-text-emphasis': '#f7fbf8',
    'cal-text-subtle': '#c6cdcb',
    // NO tocar esto para cambiar los dias no disponibles del Booker: se probo
    // subirlo a #919592 y no cambio nada. Medido sobre la captura, esos numeros
    // se pintan a #edf2ef (15,0:1) frente a #f7fbf8 (16,2:1) de los
    // disponibles, o sea practicamente el mismo color. Lo que los separa es que
    // los disponibles llevan pastilla de fondo (`cal-bg-emphasis`) y tipografia
    // mas gruesa. Si algun dia hay que marcarlos mas, el token es ese, no este.
    'cal-text-muted': '#78807e',
    'cal-bg': '#050706',
    // Fondo de la PASTILLA de los dias disponibles. Es lo que de verdad separa
    // disponible de no disponible en el Booker (medido: los numeros de ambos
    // salen casi al mismo color, ver la nota de cal-text-muted). Estaba en
    // #12201d, que sobre #050706 daba 1,19:1 y casi no se veia.
    'cal-bg-emphasis': '#2d5f53',
    'cal-bg-subtle': '#0b1110',
    'cal-bg-muted': '#02211e',
    'cal-border': '#252a27',
    'cal-border-emphasis': '#5af0d8',
    'cal-border-subtle': '#252a27',
    'cal-text-error': '#ff8066',
  };

  window.Cal.ns[CAL_NS]('ui', {
      theme: 'dark',
      hideEventTypeDetails: false,
      layout: 'month_view',
      cssVarsPerTheme: { light: CAL_VARS, dark: CAL_VARS },
    });
  }).catch((e) => { window.__calLoading = null; throw e; });
  return window.__calLoading;
}

function mountCal(destino) {
  return ensureCal().then(() => {
    window.Cal.ns[CAL_NS]('inline', {
      elementOrSelector: destino,
      calLink: CAL_LINK,
      layout: 'month_view',
      config: { layout: 'month_view', useSlotsViewOnSmallScreen: 'true', theme: 'dark' },
    });
  });
}

(function initLeadForms() {
  const forms = Array.from(document.querySelectorAll('form[data-lead-form]'));
  if (!forms.length) return;

  // En producción la web está en GitHub Pages, pero los leads entran por el
  // backend propio para quedar guardados en la BD y visibles en el panel.
  forms.forEach((form) => wireLeadForm(form));

  function wireLeadForm(form) {
  const status = form.querySelector('.lead-status');
  const button = form.querySelector('button[type="submit"]');
  const inModal = form.closest('.demo-modal');
  // La rejilla de 2 columnas es el padre en ambos casos: .demo-modal-card y
  // .cta-section. El panel del paso 2 es hermano del formulario.
  const rejilla = form.parentElement;
  const panel = rejilla ? rejilla.querySelector('.lead-cal') : null;
  const hueco = panel ? panel.querySelector('.lead-cal-embed') : null;

  // Arranque perezoso para el formulario de #contacto, que no tiene modal que
  // abrir: al primer foco ya hay intencion suficiente. Sigue siendo despues
  // del LCP, asi que no entra en la medicion.
  form.addEventListener('focusin', function warm() {
    form.removeEventListener('focusin', warm);
    ensureCal().catch(() => {});
  });

  // Salir del paso 2 sin calendario.
  const skip = panel ? panel.querySelector('[data-cal-skip]') : null;
  if (skip) {
    skip.addEventListener('click', () => {
      if (inModal) {
        const closer = inModal.querySelector('[data-demo-close]');
        if (closer) { closer.click(); return; }
      }
      panel.hidden = true;
      form.hidden = false;
      if (rejilla) rejilla.classList.remove('is-step2');
      setStatus('Perfecto. Te escribimos en 24 h.', 'ok');
    });
  }

  function setStatus(message, type) {
    if (!status) return;
    status.textContent = message;
    status.className = `lead-status ${type || ''}`.trim();
  }

  function leadEndpoint() {
    const host = window.location.hostname;
    const isLocalhost = host === 'localhost' || host === '127.0.0.1';
    const isLocalStatic = isLocalhost && window.location.port === '8000';
    // Pruebas locales: igual que antes, contra el FastAPI local.
    if (isLocalStatic) return 'http://127.0.0.1:8001/api/lead';
    if (window.location.protocol === 'file:') return 'http://127.0.0.1:8001/api/lead';
    if (isLocalhost) return '/api/lead';
    // Producción (dominio / GitHub Pages): backend propio.
    return 'https://api.ditbo.es/api/lead';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const honeypot = String(data.get('web') || '');
    const payload = {
      nombre: String(data.get('nombre') || '').trim(),
      clinica: String(data.get('clinica') || '').trim(),
      whatsapp: String(data.get('whatsapp') || '').trim(),
      web: honeypot,                 // honeypot para el backend
      _gotcha: honeypot,             // alias de honeypot por compatibilidad
      _subject: 'Nuevo lead ditbo',
      consent: data.get('consent') === 'on',
    };

    try {
      if (button) {
        button.disabled = true;
        button.textContent = 'Enviando...';
      }
      setStatus('Enviando solicitud...', '');
      const response = await fetch(leadEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        let detail = 'No se pudo enviar. Inténtalo otra vez.';
        try {
          const body = await response.json();
          detail = body.detail || detail;
        } catch (_) {}
        throw new Error(detail);
      }
      form.reset();
      setStatus('Solicitud enviada. Te escribimos pronto.', 'ok');
      // Conversión para Meta (solo si la persona aceptó el píxel).
      if (window.ditboPixel) window.ditboPixel('Lead', { content_name: 'Pedir demo' });
      // Conversión anónima en GoatCounter (sin cookies): solo tras la respuesta OK del servidor.
      contarEvento('evento/pedir-demo-enviada', 'Pedir demo enviada');
      // Paso 2: el lead YA esta guardado en la BD. El calendario es un extra,
      // no un requisito: si abandonan aqui, el contacto no se pierde. Vale
      // igual para el modal y para el formulario de #contacto: el panel es
      // hermano del <form> y la rejilla es el padre en los dos casos.
      if (panel && hueco) {
        form.hidden = true;
        panel.hidden = false;
        if (rejilla) rejilla.classList.add('is-step2');
        if (!panel.dataset.montado) {
          panel.dataset.montado = '1';
          mountCal(hueco).catch(() => {
            // Si Cal no carga, no dejamos al usuario mirando un hueco vacio:
            // el lead esta guardado y basta con decirlo.
            panel.dataset.montado = '';
            hueco.innerHTML = '<p class="lead-cal-fallback">No hemos podido abrir el calendario. '
              + 'No pasa nada: tus datos ya han llegado y te escribimos en 24 h.</p>';
          });
        }
      } else if (inModal) {
        window.setTimeout(() => {
          const closer = inModal.querySelector('[data-demo-close]');
          if (closer) closer.click();
        }, 1800);
      }
    } catch (error) {
      const usingLocalApi = leadEndpoint().includes('127.0.0.1:8001');
      const message = usingLocalApi
        ? 'No conecta con FastAPI. Arranca el servidor en el puerto 8001 y vuelve a enviar.'
        : (error.message || 'No se pudo enviar. Inténtalo otra vez.');
      setStatus(message, 'error');
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Solicitar demo';
      }
    }
  });
  }
})();

/* ===================================================================
   21st patterns reimplementados en vanilla (mismas guardas: reduceMotion,
   pointer, low-end). #6 partículas título · #1 escena 3D voz ·
   #5 lamp lateral · #7 modal demo expandible.
   =================================================================== */





(function initLampEdges() {
  const sections = Array.from(document.querySelectorAll('[data-lamp]'));
  if (!sections.length) return;
  // En reduced-motion se deja el estado de reposo visible (sin animar).
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js-lamp');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add('lamp-in');
    });
  }, { threshold: 0.2 });
  sections.forEach((s) => io.observe(s));
})();

(function initDemoModal() {
  const modal = document.getElementById('demo-modal');
  if (!modal) return;
  const card = modal.querySelector('.demo-modal-card');
  const opens = Array.from(document.querySelectorAll('[data-demo-open]'));
  const closes = Array.from(modal.querySelectorAll('[data-demo-close]'));
  let lastFocus = null;

  function open(ev) {
    if (ev) ev.preventDefault();
    lastFocus = document.activeElement;
    const trigger = ev && (ev.currentTarget || ev.target);
    if (trigger && card && trigger.getBoundingClientRect) {
      const r = trigger.getBoundingClientRect();
      const ox = ((r.left + r.width / 2) / window.innerWidth * 100).toFixed(1);
      const oy = ((r.top + r.height / 2) / window.innerHeight * 100).toFixed(1);
      card.style.transformOrigin = `${ox}% ${oy}%`;
    }
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('demo-open');
    // Calentar Cal.com aqui: abrir el modal es intencion, siempre ocurre
    // despues del LCP, y da margen a que embed.js llegue mientras rellenan.
    ensureCal().catch(() => {});
    const first = modal.querySelector('input, button[type="submit"]');
    if (first) window.setTimeout(() => first.focus(), 60);
    document.addEventListener('keydown', onKey);
  }
  function close() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('demo-open');
    // Volver al paso 1 para la proxima apertura. El iframe montado se queda
    // en el DOM: remontarlo en cada visita cuesta otra descarga.
    const f = modal.querySelector('form[data-lead-form]');
    const panelModal = modal.querySelector('.lead-cal');
    if (f && panelModal) { f.hidden = false; panelModal.hidden = true; }
    if (card) card.classList.remove('is-step2');
    document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function onKey(e) {
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  opens.forEach((b) => b.addEventListener('click', open));
  closes.forEach((b) => b.addEventListener('click', close));
})();

(function initVoiceTranscript() {
  const chat = document.getElementById('voice-chat');
  if (!chat) return;
  const statusEl = document.getElementById('voice-status');
  const topicEl = document.getElementById('voice-topic');

  // El asistente SIEMPRE se presenta como asistente de la clínica, nunca finge
  // ser humano. Cada escenario rota con un motivo distinto.
  const scenarios = [
    {
      topic: 'Prioritario',
      outcome: { action: 'Derivado a recepción', time: 'marcado como prioritario' },
      bubbles: [
        ['ai', 'Clínica dental, le atiende el asistente virtual. ¿En qué puedo ayudarle?'],
        ['patient', 'Me duele una muela desde anoche y se me ha hinchado un poco la cara.'],
        ['ai', 'Lo siento. Para avisar bien a recepción: ¿el dolor es constante? ¿Tiene fiebre o dificultad para abrir la boca?'],
        ['patient', 'Constante sí. Fiebre no, pero al morder me duele bastante.'],
        ['ai', 'Gracias. Lo marco como prioritario. Recepción le llamará cuanto antes para darle el primer hueco disponible hoy.'],
      ],
    },
    {
      topic: 'Primera visita',
      outcome: { action: 'Primera cita preparada', time: 'datos recogidos' },
      bubbles: [
        ['ai', 'Le atiende el asistente virtual de la clínica. ¿Es para una cita o tiene alguna molestia?'],
        ['patient', 'Sería primera visita. Quiero una revisión y limpieza si se puede.'],
        ['ai', 'Perfecto. ¿Me indica su nombre y si prefiere mañana o tarde? Así recepción le confirma un hueco concreto.'],
        ['patient', 'Marta Ruiz. Mejor por la tarde, a partir de las seis.'],
        ['ai', 'Anotado, Marta. Dejo registrada primera visita con preferencia de tarde y recepción le confirma la opción disponible.'],
      ],
    },
    {
      topic: 'Cambio de cita',
      outcome: { action: 'Cita reprogramada', time: 'hueco anterior liberado' },
      bubbles: [
        ['ai', 'Soy el asistente virtual de la clínica. ¿En qué le ayudo?'],
        ['patient', 'Tengo cita mañana a las 10:00 y no voy a poder ir.'],
        ['ai', 'De acuerdo. ¿Quiere cambiarla o prefiere que la cancelemos?'],
        ['patient', 'Cambiarla. Si puede ser esta semana por la tarde.'],
        ['ai', 'Perfecto. Aviso para liberar el hueco de mañana y dejo su preferencia de tarde. Recepción le confirma el nuevo horario.'],
      ],
    },
    {
      topic: 'Presupuesto ortodoncia',
      outcome: { action: 'Valoración agendada', time: 'sin compromiso' },
      bubbles: [
        ['ai', 'Le atiende el asistente virtual de la clínica. ¿En qué puedo ayudarle?'],
        ['patient', 'Quería saber el precio de la ortodoncia invisible.'],
        ['ai', 'Depende del caso y de la duración del tratamiento. Lo habitual es verlo en una valoración inicial. ¿Quiere que le busquen cita?'],
        ['patient', 'Sí, pero antes me gustaría saber si se puede financiar.'],
        ['ai', 'Sí, lo anoto para que le expliquen opciones de financiación. Recepción le llama y le propone horario para la valoración.'],
      ],
    },
    {
      topic: 'Paciente dormido',
      outcome: { action: 'Paciente reactivado', time: 'revisión solicitada' },
      bubbles: [
        ['ai', 'Hola, le escribimos de la clínica. Tiene pendiente la revisión anual. ¿Quiere que le pasemos opciones?'],
        ['patient', 'Sí, la verdad es que se me pasó.'],
        ['ai', 'No hay problema. ¿Le viene mejor por la mañana o por la tarde?'],
        ['patient', 'Por la mañana, pero que no sea lunes.'],
        ['ai', 'Anotado: mañana, evitando lunes. Recepción le confirmará el hueco que mejor encaje.'],
      ],
    },
  ];

  let token = 0;
  let running = false;
  const timers = [];
  function wait(ms) {
    return new Promise((resolve) => { timers.push(setTimeout(resolve, ms)); });
  }
  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }
  function scrollDown() { chat.scrollTop = chat.scrollHeight; }

  function makeBubble(kind, time) {
    const b = document.createElement('div');
    b.className = `bubble ${kind}`;
    const body = document.createElement('span');
    body.className = 'b-text';
    const meta = document.createElement('span');
    meta.className = 'b-meta';
    meta.textContent = time || '';
    b.appendChild(body);
    b.appendChild(meta);
    return { b, body };
  }
  function typingEl(kind) {
    const t = document.createElement('div');
    t.className = `bubble ${kind} typing`;
    t.innerHTML = '<span></span><span></span><span></span>';
    return t;
  }
  function fillStatic(sc) {
    chat.innerHTML = '';
    if (topicEl) topicEl.textContent = sc.topic;
    sc.bubbles.forEach(([kind, text]) => {
      const { b, body } = makeBubble(kind);
      body.textContent = text;
      chat.appendChild(b);
    });
    if (statusEl) statusEl.textContent = 'derivación preparada';
  }

  async function streamText(node, text, my) {
    for (let i = 0; i < text.length; i++) {
      if (my !== token) return;
      node.textContent = text.slice(0, i + 1);
      scrollDown();
      await wait(text[i] === ' ' ? 6 : 10);
    }
  }
  async function playScenario(sc, my) {
    chat.innerHTML = '';
    if (topicEl) topicEl.textContent = sc.topic;
    for (let i = 0; i < sc.bubbles.length; i++) {
      if (my !== token) return;
      const [kind, text] = sc.bubbles[i];
      if (statusEl) statusEl.textContent = kind === 'ai' ? 'el asistente responde…' : 'paciente al habla…';
      const typing = typingEl(kind);
      chat.appendChild(typing);
      scrollDown();
      await wait(kind === 'patient' ? 240 : 320);
      if (my !== token) { typing.remove(); return; }
      typing.remove();
      const { b, body } = makeBubble(kind);
      chat.appendChild(b);
      scrollDown();
      await streamText(body, text, my);
      await wait(160);
    }
    if (my !== token) return;
    if (statusEl) statusEl.textContent = 'derivación preparada';
    scrollDown();
    await wait(1600);
  }
  async function runLoop() {
    const my = token;
    let i = 0;
    while (running && my === token) {
      await playScenario(scenarios[i % scenarios.length], my);
      i += 1;
    }
  }
  function start() {
    if (running || vozLive) return;
    running = true;
    token += 1;
    runLoop();
  }
  function stop() {
    running = false;
    token += 1;
    clearTimers();
  }
  vozPararGuion = stop;     // la llamada real corta el guion desde initVoiceCall
  vozArrancarGuion = start; // y lo retoma al colgar

  if (reduceMotion) {
    fillStatic(scenarios[0]);
    return;
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? start() : stop()));
    }, { threshold: 0.25 });
    io.observe(chat);
  } else {
    start();
  }
})();

(function initMobileNav() {
  const nav = document.querySelector('.site-nav');
  const toggle = nav ? nav.querySelector('.nav-toggle') : null;
  if (!nav || !toggle) return;
  const menu = nav.querySelector('.nav-links');
  const cta = nav.querySelector('.nav-cta');

  // Con el menú abierto la página no se desliza (también en iOS, que ignora
  // overflow:hidden): el body se fija en su sitio y al cerrar vuelve igual.
  let scrollGuardado = 0, bloqueada = false;
  const bloquear = (si) => {
    if (si === bloqueada) return;
    bloqueada = si;
    const b = document.body;
    if (si) {
      scrollGuardado = window.scrollY;
      Object.assign(b.style, { position: 'fixed', top: `-${scrollGuardado}px`, left: '0', right: '0', width: '100%' });
    } else {
      Object.assign(b.style, { position: '', top: '', left: '', right: '', width: '' });
      window.scrollTo(0, scrollGuardado);
    }
  };
  const setOpen = (open) => {
    if (open !== nav.classList.contains('menu-open')) bloquear(open);
    nav.classList.toggle('menu-open', open);
    document.documentElement.classList.toggle('mobile-menu-open', open);
    document.querySelector('main')?.toggleAttribute('inert', open);
    document.querySelector('.site-footer')?.toggleAttribute('inert', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  };

  toggle.addEventListener('click', (event) => {
    event.stopPropagation();
    setOpen(!nav.classList.contains('menu-open'));
  });

  // Cerrar el menú al navegar a una sección o al abrir la demo desde el CTA.
  if (menu) {
    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });
  }
  if (cta) cta.addEventListener('click', () => setOpen(false));

  window.matchMedia('(max-width: 1040px)').addEventListener('change', () => setOpen(false));

  // Cerrar con Escape o al tocar fuera del nav.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('menu-open')) { setOpen(false); toggle.focus(); }
    if (event.key === 'Tab' && nav.classList.contains('menu-open')) {
      const items = [...nav.querySelectorAll('a, button')].filter(el => el.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  document.addEventListener('click', (event) => {
    if (nav.classList.contains('menu-open') && !nav.contains(event.target)) setOpen(false);
  });
})();

// ── Chat de demo REAL en el móvil (progressive enhancement) ──────────────────
// Si el backend responde en /demo/estado, la barra de escritura del móvil se
// vuelve real: el visitante habla con el MISMO bot que atiende las llamadas
// (agenda local de verdad; el asistente nunca dice un nombre de clínica).
// Si no hay backend (landing estática sin API), no aparece nada y la
// animación guionizada queda exactamente como siempre.
(function initDemoChat() {
  const form = document.getElementById('demo-chat-form');
  const input = document.getElementById('demo-chat-input');
  const boton = document.getElementById('demo-chat-send');
  const fakeBar = document.getElementById('demo-chat-inputbar-fake');
  const chat = document.getElementById('story-phone-chat');
  const status = document.getElementById('story-status');
  const pill = document.getElementById('demo-probar');
  if (!form || !input || !boton || !chat) return;

  const API_BASE = DEMO_API_BASE;

  // Identificador de sesión (el backend limita mensajes por sesión).
  let sessionId = '';
  try {
    sessionId = sessionStorage.getItem('ditbo-demo-session') || '';
    if (!sessionId) {
      sessionId = crypto.randomUUID
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('ditbo-demo-session', sessionId);
    }
  } catch (err) {
    sessionId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function hora() {
    return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }
  function burbuja(kind, texto) {
    chat.appendChild(makeWaBubble(kind, texto, hora()));
    chat.scrollTop = chat.scrollHeight;
  }
  function chip(titulo, detalle, enlace) {
    const el = document.createElement('div');
    // Con enlace (CTA), el modificador pone el link en su propia linea DENTRO
    // del recuadro; los chips del guion (sin enlace) no cambian.
    el.className = enlace ? 'wa-system wa-system-cta' : 'wa-system';
    const b = document.createElement('b');
    b.textContent = titulo;
    el.appendChild(b);
    const s = document.createElement('span');
    if (enlace) {
      const a = document.createElement('a');
      a.href = enlace.href;
      a.textContent = enlace.texto;
      s.appendChild(a);
    } else {
      s.textContent = detalle;
    }
    el.appendChild(s);
    chat.appendChild(el);
    chat.scrollTop = chat.scrollHeight;
  }

  let typingEl = null;
  function mostrarTyping() {
    quitarTyping();
    typingEl = document.createElement('div');
    typingEl.className = 'bubble ai typing';
    typingEl.innerHTML = '<span></span><span></span><span></span>';
    chat.appendChild(typingEl);
    chat.scrollTop = chat.scrollHeight;
  }
  function quitarTyping() {
    if (typingEl) { typingEl.remove(); typingEl = null; }
  }

  // Primer foco o envío: se corta la animación guionizada, desaparecen las
  // tarjetas de alrededor (modo foco) y empieza la conversación real.
  function activarDemo() {
    if (demoLive) return;
    demoLive = true;
    if (pill) pill.hidden = true;
    chat.classList.remove('con-cta'); // el chat real usa todo el alto
    const seccion = document.getElementById('flujo');
    if (seccion) seccion.classList.add('demo-live');
    if (chat._bubbleTimers) {
      chat._bubbleTimers.forEach((t) => clearTimeout(t));
      chat._bubbleTimers = [];
    }
    chat.innerHTML = '';
    chat.setAttribute('aria-live', 'polite');
    if (status) status.textContent = 'en línea · demo real';
    chip('Demo real', 'Te responde la IA de la recepción. Escribe como paciente.');
    chip('Entorno de pruebas', 'No escriba datos personales reales.');
    burbuja('ai', 'Hola, le atiende el asistente de la clínica. ¿En qué puedo ayudarle?');
  }
  input.addEventListener('focus', activarDemo);

  // Pill "Escribir yo al asistente": lo enseña startChat cuando el móvil entra
  // en pantalla y el backend está disponible; el guion sigue de fondo.
  if (pill) {
    demoMostrarCTA = function () {
      if (demoLive) return;
      pill.hidden = false;
      chat.classList.add('con-cta'); // hueco para que el pill no tape la burbuja
    };
    pill.addEventListener('click', () => {
      activarDemo();
      input.focus();
    });
  }

  function nuevaSesionId() {
    const id = crypto.randomUUID
      ? crypto.randomUUID()
      : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try { sessionStorage.setItem('ditbo-demo-session', id); } catch (err) { /* privado */ }
    return id;
  }

  // Reinicia la demo con una sesión nueva (tras cerrar por cita reservada o al
  // agotar la 1.ª: nueva sesión, chat limpio, entrada reactivada).
  function reiniciarDemo() {
    sessionId = nuevaSesionId();
    esperando = false;
    chat.innerHTML = '';
    input.disabled = false;
    boton.disabled = false;
    input.placeholder = 'Escribe como paciente…';
    chip('Demo real', 'Empieza de nuevo: escribe como paciente.');
    chip('Entorno de pruebas', 'No escriba datos personales reales.');
    burbuja('ai', 'Hola, le atiende el asistente de la clínica. ¿En qué puedo ayudarle?');
    if (status) status.textContent = 'en línea · demo real';
    if (!matchMedia('(hover: none)').matches) input.focus();
  }

  function terminarDemo(reinicio) {
    input.disabled = true;
    boton.disabled = true;
    input.placeholder = 'Demo completada';
    chip('Fin de la demo', '', { href: '#contacto', texto: 'Pide una demo completa para tu clínica →' });
    if (!reinicio) return;
    // Le queda un intento a esta IP: enlace de reinicio en el mismo chip
    // (hereda el estilo .wa-system-cta span: su propia línea, alineado).
    const chipEl = chat.lastElementChild;
    const s = document.createElement('span');
    const a = document.createElement('a');
    a.href = '#';
    a.id = 'demo-reiniciar';
    a.textContent = 'Probar la demo otra vez ↺';
    a.addEventListener('click', (e) => { e.preventDefault(); reiniciarDemo(); });
    s.appendChild(a);
    chipEl.appendChild(s);
    chat.scrollTop = chat.scrollHeight;
  }

  // Cierre con éxito: la cita quedó reservada y el asistente se despidió.
  // Bloquea la entrada (no más «asdad») y muestra el chip aqua de éxito con la
  // opción de empezar de nuevo sin recargar.
  function cerrarConExito() {
    esperando = true;
    input.disabled = true;
    boton.disabled = true;
    input.placeholder = 'Conversación finalizada';
    if (status) status.textContent = 'cita reservada · finalizada';
    const el = document.createElement('div');
    el.className = 'wa-system done';
    const b = document.createElement('b');
    b.textContent = 'Cita reservada'; // el check lo dibuja .wa-system::before
    const s = document.createElement('span');
    s.textContent = 'Conversación finalizada.';
    const a = document.createElement('a');
    a.href = '#';
    a.className = 'demo-restart';
    a.textContent = 'Empezar de nuevo ↺';
    a.addEventListener('click', (e) => { e.preventDefault(); reiniciarDemo(); });
    el.appendChild(b);
    el.appendChild(s);
    el.appendChild(a);
    chat.appendChild(el);
    chat.scrollTop = chat.scrollHeight;
  }

  let esperando = false;

  function finalizarEnvio() {
    esperando = false;
    if (!input.disabled) {
      boton.disabled = false;
      if (!matchMedia('(hover: none)').matches) input.focus();
    }
    if (status && !input.disabled) status.textContent = 'en línea · demo real';
  }

  // Envía un turno al backend. En 429 NUNCA se descarta el mensaje del
  // usuario: primer 429 -> reintento silencioso a los 4 s (el typing sigue);
  // segundo 429 -> se devuelve el texto al input para reenviar con un clic.
  function mandar(texto, intento) {
    fetch(conClave(`${API_BASE}/demo/chat`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId, mensaje: texto }),
    })
      .then((res) => {
        if (res.status === 429) {
          if (intento === 0) {
            setTimeout(() => mandar(texto, 1), 4000);
            return null;
          }
          quitarTyping();
          input.value = texto;
          burbuja('ai', 'Un segundo, que estoy atendiendo a varias personas. Vuelva a enviarlo, por favor.');
          finalizarEnvio();
          return null;
        }
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((data) => {
        if (!data) return; // 429 ya gestionado
        quitarTyping();
        burbuja('ai', data.respuesta || 'Disculpe, ¿puede repetírmelo?');
        if (data.ok === false && data.motivo === 'limite') terminarDemo(data.reinicio !== false);
        else if (data.fin) { cerrarConExito(); return; } // cita reservada: cerrar
        finalizarEnvio();
      })
      .catch(() => {
        quitarTyping();
        burbuja('ai', 'Ahora mismo no puedo responder. Pruebe de nuevo en un momento.');
        finalizarEnvio();
      });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const texto = input.value.trim();
    if (!texto || esperando || input.disabled) return;
    activarDemo();
    input.value = '';
    burbuja('patient', texto);
    esperando = true;
    boton.disabled = true;
    mostrarTyping();
    if (status) status.textContent = 'escribiendo...';
    mandar(texto, 0);
  });

  // Ping al backend: solo si contesta que está disponible se enseña la barra.
  // La promesa se comparte con startChat (selector ver/probar del móvil).
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 2500);
  demoEstadoPromise = fetch(`${API_BASE}/demo/estado`, { signal: ctrl.signal })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      clearTimeout(timeout);
      if (!data || !data.disponible) return false;
      form.hidden = false;
      if (fakeBar) fakeBar.hidden = true;
      return true;
    })
    .catch(() => { clearTimeout(timeout); return false; });
})();

// ── Llamada de voz REAL desde la web (Vapi) ───────────────────────────────────
// Mismo patrón que el chat: si el backend devuelve config (/demo/voz-config,
// solo cuando VAPI_PUBLIC_KEY y VAPI_WEB_ASSISTANT_ID existen), aparece el
// botón "Probar una llamada". El SDK de Vapi se carga bajo demanda al pulsar
// (import dinámico desde CDN: cero peso si nadie llama). La transcripción real
// sustituye al guion, que queda parado (vozLive).
(function initVoiceCall() {
  const cta = document.getElementById('voice-cta');
  const btn = document.getElementById('voice-call-btn');
  const chatEl = document.getElementById('voice-chat');
  const statusEl = document.getElementById('voice-status');
  const topicEl = document.getElementById('voice-topic');
  if (!cta || !btn || !chatEl) return;

  const setStatus = (t) => { if (statusEl) statusEl.textContent = t; };
  // La portada (hero.js) tiene su propio botón y subtítulos: se entera de todo
  // por este evento, sin acoplarse a los nodos de la sección Voz.
  const avisar = (detalle) => window.dispatchEvent(new CustomEvent('ditbo:voz', { detail: detalle }));

  fetch(conClave(`${DEMO_API_BASE}/demo/voz-config`))
    .then((res) => (res.ok ? res.json() : null))
    .then((cfg) => {
      if (!cfg || !cfg.disponible) {
        console.log('[voz] demo de voz no disponible (sin claves en el backend)');
        return;
      }
      console.log('[voz] demo de voz disponible; las claves se piden por llamada');
      // V2: el guion sigue corriendo de fondo; solo aparece el CTA flotante.
      // con-cta reserva hueco abajo para que el botón no tape la última burbuja.
      cta.hidden = false;
      chatEl.classList.add('con-cta');
      window.ditboVoz = { disponible: true };
      avisar({ tipo: 'disponible' });
      // El aviso de entorno de pruebas de la voz es la nota persistente bajo el
      // CTA (.voice-note en el HTML): no se pinta en el transcript porque el
      // guion lo borraría al repintar.

      let vapi = null;
      let ignorarErrorVoz = false; // ver empezarLlamada: reintento sin override de voz
      let publicKeyActual = null; // la key llega por-llamada desde /demo/voz-start
      let enLlamada = false;
      let ocupado = false;
      let reservaVoz = false; // se reservó una cita en esta llamada (señal de fin)

      // Badge aqua de éxito en el transcript de voz (hermano del chip del móvil),
      // con enlace «Empezar de nuevo» para lanzar otra llamada desde cero.
      function badgeReservada() {
        const el = document.createElement('div');
        el.className = 'call-done';
        el.innerHTML = '<b>Cita reservada ✓</b><span>Conversación finalizada.</span>';
        const a = document.createElement('a');
        a.href = '#';
        a.className = 'voice-restart';
        a.textContent = 'Empezar de nuevo ↺';
        a.addEventListener('click', (e) => { e.preventDefault(); reiniciarVoz(); });
        el.appendChild(a);
        chatEl.appendChild(el);
        chatEl.scrollTop = chatEl.scrollHeight;
      }

      // Deja la sección lista para una llamada nueva sin recargar (hermano de
      // reiniciarDemo del chat móvil): limpia el transcript, botón en estado
      // inicial y reanuda el guion de ambiente (estado idle de la sección).
      function reiniciarVoz() {
        chatEl.innerHTML = '';
        burbujaAbierta = null;
        reservaVoz = false;
        if (topicEl) topicEl.textContent = 'Llamadas en vivo';
        setBoton('Hablar con el asistente', 'llamada real · máx. 2 min 15 s', false);
        setStatus('demo real · pulsa para hablar');
        if (vozArrancarGuion) vozArrancarGuion();
      }

      // Título/subtítulo del botón flotante (Hablar ↔ Colgar).
      const btnTitle = document.getElementById('voice-btn-title');
      const btnSub = document.getElementById('voice-btn-sub');
      function setBoton(titulo, sub, colgando) {
        if (btnTitle) btnTitle.textContent = titulo;
        if (btnSub) btnSub.textContent = sub;
        btn.classList.toggle('colgando', !!colgando);
        avisar({ tipo: 'boton', titulo, sub, colgando: !!colgando, ocupado: btn.disabled });
      }

      // Transcript de la llamada REAL: mismas burbujas que el guion (variante
      // .live). Los transcripts finales llegan TROCEADOS por el transcriptor
      // («…en que puede» / «ayudarle?»): se fusionan en la burbuja abierta y
      // solo se abre burbuja nueva al cambiar de rol.
      let burbujaAbierta = null; // {rol, body}
      function lineaLlamada(rol, texto) {
        avisar({ tipo: 'linea', rol, texto });
        if (burbujaAbierta && burbujaAbierta.rol === rol) {
          // Sin repetir la palabra en la que se solapan dos trozos.
          const limpia = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          const A = burbujaAbierta.body.textContent.trim().split(/\s+/), B = texto.trim().split(/\s+/);
          let k = Math.min(6, A.length, B.length);
          while (k > 0 && A.slice(-k).map(limpia).join(' ') !== B.slice(0, k).map(limpia).join(' ')) k--;
          burbujaAbierta.body.textContent = (k ? [...A.slice(0, -k), ...B] : [...A, ...B]).join(' ').replace(/(\p{L}{3,})[\s.,…]+\1(?=[\s.,…?!]|$)/giu, '$1');
          chatEl.scrollTop = chatEl.scrollHeight;
          return;
        }
        const b = document.createElement('div');
        b.className = `bubble ${rol === 'paciente' ? 'patient' : 'ai'} live`;
        const body = document.createElement('span');
        body.className = 'b-text';
        body.textContent = texto;
        b.appendChild(body);
        chatEl.appendChild(b);
        chatEl.scrollTop = chatEl.scrollHeight;
        burbujaAbierta = { rol, body };
      }

      // Diagnóstico de audio al conectar: fuerza la reproducción de los
      // <audio> del SDK si el navegador los dejó en pausa, y loguea el estado
      // y el micrófono por defecto. Todo con prefijo [voz][audio].
      function diagnosticarAudio() {
        setTimeout(() => {
          const audios = Array.from(document.querySelectorAll('audio'));
          console.log('[voz][audio] elementos <audio> del SDK:', audios.length);
          audios.forEach((el, i) => {
            console.log(`[voz][audio] #${i} paused=${el.paused} readyState=${el.readyState} srcObject=${!!el.srcObject} muted=${el.muted} volume=${el.volume} sinkId='${el.sinkId || ''}'`);
            // Salida FORZADA: desmutear, volumen al máximo y salida por
            // defecto del sistema. Era el eslabón sin loguear ni asegurar.
            el.muted = false;
            el.volume = 1;
            if (typeof el.setSinkId === 'function') {
              el.setSinkId('').then(
                () => console.log(`[voz][audio] #${i} setSinkId('') OK (salida por defecto)`),
                (err) => console.error(`[voz][audio] #${i} setSinkId falló:`, err && err.name),
              );
            }
            if (el.paused) {
              el.play().then(
                () => console.log(`[voz][audio] #${i} play() OK (estaba pausado)`),
                (err) => console.error(`[voz][audio] #${i} play() rechazado:`, err && err.name),
              );
            }
          });
        }, 800);
        // Segundo cinturón vía Daily: salida al dispositivo por defecto.
        esperarDaily().then((daily) => {
          if (!daily || typeof daily.setOutputDeviceAsync !== 'function') return;
          daily.setOutputDeviceAsync({ outputDeviceId: 'default' }).then(
            () => console.log('[voz][audio] Daily setOutputDeviceAsync(default) OK'),
            (err) => console.error('[voz][audio] Daily setOutputDeviceAsync falló:', err),
          );
        });
        navigator.mediaDevices.enumerateDevices().then((devs) => {
          const mics = devs.filter((d) => d.kind === 'audioinput');
          console.log('[voz][audio] micrófonos detectados:', mics.length);
          mics.slice(0, 3).forEach((m) => console.log(
            '[voz][audio] mic:', m.label || '(sin label)', (m.deviceId || '').slice(0, 8) + '…'));
        }).catch((e) => console.error('[voz][audio] enumerateDevices falló:', e));
      }

        // El objeto Daily interno tarda ~100-300 ms en existir tras start().
      function esperarDaily(intentos = 10) {
        return new Promise((resolver) => {
          const tick = (n) => {
            const daily = vapi && typeof vapi.getDailyCallObject === 'function'
              ? vapi.getDailyCallObject() : null;
            if (daily || n <= 0) return resolver(daily);
            setTimeout(() => tick(n - 1), 250);
          };
          tick(intentos);
        });
      }

      // ── Selector de micrófono (persistido en localStorage) ────────────────
      const micSelect = document.getElementById('voice-mic');
      const micLabel = document.getElementById('voice-mic-label');
      const MIC_KEY = 'ditbo-voz-mic';

      function aplicarMicro(deviceId, etiqueta) {
        esperarDaily().then((daily) => {
          if (!daily || typeof daily.setInputDevicesAsync !== 'function') {
            console.log('[voz][audio] Daily no disponible: micro no forzado (se usa el default)');
            return;
          }
          daily.setInputDevicesAsync({ audioDeviceId: deviceId }).then(
            () => {
              console.log('[voz][audio] micro aplicado:', etiqueta || deviceId);
              logMicroReal(daily);
            },
            (err) => console.error('[voz][audio] no se pudo aplicar el micro:', err),
          );
        });
      }

      // Micro REALMENTE en uso según Daily (para cazar «captura la webcam»).
      function logMicroReal(daily) {
        if (!daily || typeof daily.getInputDevices !== 'function') return;
        daily.getInputDevices().then((d) => {
          const mic = d && d.mic;
          console.log('[voz][audio] micro EN USO:', (mic && mic.label) || '(desconocido)');
        }).catch(() => {});
      }

      function preferenciaGuardada(mics) {
        // Guardada como {id, label}: el id puede rotar (Chrome los regenera
        // al limpiar datos), la etiqueta es estable -> fallback por label.
        let guardado = null;
        try { guardado = JSON.parse(localStorage.getItem(MIC_KEY) || 'null'); } catch (e) { /* nada */ }
        if (!guardado) return null;
        if (!mics) return guardado.id ? { deviceId: guardado.id, label: guardado.label } : null;
        return mics.find((m) => m.deviceId === guardado.id)
          || mics.find((m) => m.label === guardado.label) || null;
      }

      // Al conectar: el micro preferido se fuerza YA (sin esperar a enumerar
      // dispositivos) — antes se aplicaba ~1 s tarde y el primer turno del
      // paciente entraba por el micro por defecto.
      function aplicarPreferenciaYa() {
        const pref = preferenciaGuardada(null);
        if (pref) aplicarMicro(pref.deviceId, pref.label);
        else esperarDaily().then((daily) => logMicroReal(daily));
      }

      function poblarMicros() {
        if (!micSelect) return;
        navigator.mediaDevices.enumerateDevices().then((devs) => {
          const mics = devs.filter((d) => d.kind === 'audioinput' && d.deviceId);
          if (!mics.length) return;
          const preferido = preferenciaGuardada(mics);
          micSelect.innerHTML = '';
          mics.forEach((m) => {
            const opt = document.createElement('option');
            opt.value = m.deviceId;
            opt.textContent = m.label || `Micrófono ${micSelect.length + 1}`;
            if (preferido && m.deviceId === preferido.deviceId) opt.selected = true;
            micSelect.appendChild(opt);
          });
          if (micLabel) micLabel.hidden = false;
        }).catch((e) => console.error('[voz][audio] enumerateDevices (select):', e));
      }

      if (micSelect) {
        micSelect.addEventListener('change', () => {
          const opcion = micSelect.options[micSelect.selectedIndex];
          try {
            localStorage.setItem(MIC_KEY, JSON.stringify({
              id: micSelect.value,
              label: opcion ? opcion.textContent : '',
            }));
          } catch (e) { /* privado */ }
          if (enLlamada) aplicarMicro(micSelect.value, opcion && opcion.textContent);
          else console.log('[voz][audio] micro preferido guardado:', opcion && opcion.textContent);
        });
      }

      // El build +esm de jsdelivr entrega la clase ANIDADA (interop CJS rota:
      // mod.default es un objeto). Probamos esm.sh primero y resolvemos el
      // constructor por la cadena de posibles ubicaciones.
      async function cargarSDK() {
        // Versión FIJADA (2.5.2). Nota: el warning "daily-js 0.85.0 nearing
        // end of support" viene de la dependencia que fija el propio Vapi
        // (^0.85.0 incluso en su última versión); es inofensivo y desaparecerá
        // cuando Vapi actualice su SDK.
        const fuentes = [
          'https://esm.sh/@vapi-ai/web@2.5.2',
          'https://cdn.jsdelivr.net/npm/@vapi-ai/web@2.5.2/+esm',
        ];
        let ultimoError = null;
        for (const url of fuentes) {
          try {
            console.log('[voz] cargando SDK desde', url);
            const mod = await import(url);
            const Vapi = (mod.default && mod.default.default) || mod.default || mod.Vapi || mod;
            if (typeof Vapi !== 'function') {
              throw new Error('SDK sin constructor (default=' + typeof mod.default + ')');
            }
            console.log('[voz] SDK cargado, constructor:', Vapi.name || '(anonimo)');
            return Vapi;
          } catch (err) {
            console.error('[voz] fallo cargando SDK de', url, err);
            ultimoError = err;
          }
        }
        throw ultimoError || new Error('SDK de Vapi no disponible');
      }

      async function conectar(publicKey) {
        if (vapi) return vapi;
        const Vapi = await cargarSDK();
        vapi = new Vapi(publicKey);

        vapi.on('call-start', () => {
          if (window.ditboPixel) window.ditboPixel('DemoVoz', { content_name: 'Llamada a Cristina' });
          contarEvento('evento/llamada-a-cristina', 'Llamada a Cristina');
          console.log('[voz] call-start: llamada conectada');
          aplicarPreferenciaYa(); // el micro bueno ANTES del primer turno
          diagnosticarAudio();
          poblarMicros();
          enLlamada = true;
          ocupado = false;
          btn.disabled = false;
          setBoton('Colgar', 'en llamada · pulsa para terminar', true);
          vozLive = true;
          reservaVoz = false; // nueva llamada: empieza sin reserva
          if (vozPararGuion) vozPararGuion();
          chatEl.innerHTML = '';
          burbujaAbierta = null;
          if (topicEl) topicEl.textContent = 'Llamada real';
          setStatus('en llamada — hable con el asistente');
        });
        // reanudarGuion=false: se deja el estado fijo (p. ej. cita reservada) en
        // lugar de volver al guion de ambiente.
        function reposo(mensaje, reanudarGuion = true) {
          enLlamada = false;
          ocupado = false;
          btn.disabled = false;
          burbujaAbierta = null;
          setBoton('Hablar con el asistente', 'llamada real · máx. 2 min 15 s', false);
          setStatus(mensaje);
          vozLive = false;
          if (reanudarGuion) {
            setTimeout(() => { if (!enLlamada && vozArrancarGuion) vozArrancarGuion(); }, 2600);
          }
        }
        vapi.on('call-end', () => {
          console.log('[voz] call-end');
          if (reservaVoz) {
            // Cerró con cita: badge de éxito y el estado se queda fijo (no vuelve
            // el guion). Una nueva llamada limpia el transcript = «empezar de nuevo».
            badgeReservada();
            reposo('cita reservada · conversación finalizada', false);
          } else {
            reposo('llamada finalizada — puede volver a llamar');
          }
        });
        vapi.on('error', (err) => {
          if (ignorarErrorVoz) { console.warn('[voz] override rechazado, reintentando:', err); return; }
          console.error('[voz] error real del SDK:', err);
          reposo('no se pudo conectar la llamada');
        });
        vapi.on('message', (m) => {
          if (!m) return;
          if (m.type === 'transcript' && m.transcriptType === 'final' && m.transcript) {
            lineaLlamada(m.role === 'user' ? 'paciente' : 'asistente', m.transcript);
            return;
          }
          // Señal de fin: se llamó a reservar_cita durante la llamada. El default
          // clientMessages de Vapi ya incluye tool-calls; miramos varios formatos.
          const calls = m.toolCalls || m.toolCallList
            || (m.functionCall ? [m.functionCall] : null);
          if (calls && calls.some((c) => ((c.function && c.function.name) || c.name) === 'reservar_cita')) {
            reservaVoz = true;
            console.log('[voz] reservar_cita detectada -> fin de conversación al colgar');
          }
        });
        // Nivel de audio del asistente, 1 log/seg: >0 = el audio remoto llega
        // y se decodifica (si aun así no suena, es el altavoz del sistema);
        // siempre 0 = la media WebRTC no llega (red/antivirus).
        let ultimoNivelLog = 0;
        vapi.on('volume-level', (nivel) => {
          avisar({ tipo: 'nivel', nivel });
          const ahora = Date.now();
          if (ahora - ultimoNivelLog > 1000) {
            ultimoNivelLog = ahora;
            console.log('[voz][audio] nivel asistente:', Number(nivel || 0).toFixed(3));
          }
        });
        vapi.on('speech-start', () => console.log('[voz][audio] speech-start (asistente hablando)'));
        vapi.on('speech-end', () => console.log('[voz][audio] speech-end'));
        return vapi;
      }

      // Aviso amable cuando se agotan las llamadas por IP (con enlace al form).
      function avisoLimite(texto) {
        const el = document.createElement('div');
        el.className = 'call-note';
        const s = document.createElement('span');
        s.textContent = texto || 'Has alcanzado el límite de pruebas de voz del demo.';
        const a = document.createElement('a');
        a.href = '#contacto';
        a.textContent = 'Solicita una demo completa →';
        el.appendChild(s);
        el.appendChild(a);
        chatEl.appendChild(el);
        chatEl.scrollTop = chatEl.scrollHeight;
      }

      async function empezarLlamada() {
        if (ocupado || enLlamada) return;
        ocupado = true;
        btn.disabled = true;
        setBoton('Conectando…', 'un momento', false);
        setStatus('conectando…');
        // Gate por IP EN EL BACKEND: la key/assistant solo llegan si autoriza.
        let auth;
        try {
          auth = await fetch(conClave(`${DEMO_API_BASE}/demo/voz-start`), { method: 'POST' }).then((r) => r.json());
        } catch (err) {
          auth = null;
        }
        if (!auth || !auth.ok) {
          ocupado = false;
          btn.disabled = false;
          setBoton('Hablar con el asistente', 'llamada real · máx. 2 min 15 s', false);
          if (auth && auth.motivo === 'limite') {
            avisoLimite(auth.mensaje);
            setStatus('límite de pruebas alcanzado');
          } else {
            setStatus('la voz no está disponible ahora mismo');
          }
          return;
        }
        publicKeyActual = auth.publicKey;
        try {
          const v = await conectar(publicKeyActual);
          console.log('[voz] start llamado, assistant:', (auth.assistantId || '').slice(0, 8) + '…');
          // Override POR-LLAMADA (no toca el asistente desplegado en Vapi): quitamos
          // el ambiente de oficina porque, al sumarse con el primer golpe de voz a
          // nivel pleno, saturaba (nivel 1.000) y se oía como un trabón al arrancar
          // el saludo de Cristina. Probar en local antes de desplegar.
          // · la voz es la de Cristina tal cual está configurada en Vapi.
          // · el saludo no se corta: el eco del altavoz entrando por el micro
          //   interrumpía a Cristina y al retomar repetía la palabra
          //   («artificial… artificial»).
          // Override POR-LLAMADA (no toca el asistente publicado en Vapi):
          // · backgroundSound off (el ruido de oficina saturaba al arrancar).
          // · Misma voz de Cristina (ElevenLabs, mismos ajustes que en Vapi),
          //   pero el texto solo se trocea al final de frase. Con el troceo por
          //   defecto Vapi cortaba en «…inteligencia artificial» y ElevenLabs
          //   generaba cada trozo aparte: pausa rara y a veces la palabra
          //   repetida («artificial… artificial»).
          // Si Vapi rechazara la voz, se reintenta con la configuración de siempre.
          const base = { backgroundSound: 'off', firstMessageInterruptionsEnabled: false };
          const overrides = {
            ...base,
            voice: {
              provider: '11labs',
              voiceId: 'dNjJKg63Fr5AXwIdkATa',
              // Misma voz (voiceId), en el modelo más estable de ElevenLabs y
              // sin «style» (lo que más trabones provoca). Sin caché: Vapi
              // guardaba el audio del saludo ya trabado y lo repetía siempre.
              // Multilingual v2: el modelo más estable y natural en español. Con Turbo v2.5 la voz
              // se trababa en palabras largas del saludo («asistente», «artificial»).
              model: 'eleven_multilingual_v2',
              // Más humana: algo menos de estabilidad y un toque de «style» dan entonación
              // natural; Multilingual v2 aguanta esto sin trabarse (Turbo no).
              stability: 0.55,
              similarityBoost: 0.8,
              style: 0.15,
              useSpeakerBoost: true,
              optimizeStreamingLatency: 0,
              cachingEnabled: false,
              chunkPlan: { enabled: true, minCharacters: 60, punctuationBoundaries: ['.', '?', '!', '。'] },
            },
          };
          // La librería de Vapi no lanza si rechaza el override: devuelve null
          // y emite «error». Ese primer error se ignora y se reintenta sin voz.
          let llamada = null;
          ignorarErrorVoz = true;
          try { llamada = await v.start(auth.assistantId, overrides); } catch (errVoz) { llamada = null; }
          ignorarErrorVoz = false;
          if (!llamada) {
            console.warn('[voz] Vapi no aceptó el ajuste de voz; se usa la configuración publicada');
            await v.start(auth.assistantId, base);
          }
          // el estado real lo fija el evento call-start
        } catch (err) {
          console.error('[voz] error real al iniciar:', err);
          ocupado = false;
          btn.disabled = false;
          setBoton('Hablar con el asistente', 'llamada real · máx. 2 min 15 s', false);
          // Solo culpar al micrófono si de verdad es getUserMedia; si no, el
          // mensaje genérico con la pista de mirar la consola.
          const esMicro = err && (err.name === 'NotAllowedError' || err.name === 'NotFoundError');
          setStatus(esMicro ? 'micrófono bloqueado: permita el acceso y reintente'
                            : 'no se pudo conectar la llamada (detalle en consola)');
        }
      }

      // Cebar el micro ANTES de conectar: en el pointerdown (se dispara antes
      // del click) pedimos el micro para que el permiso y el arranque del
      // dispositivo salgan de la ruta crítica de v.start(). Así conecta antes y
      // el micro ya está caliente cuando llega la primera frase del paciente.
      let micCebado = false;
      function cebarMicro() {
        if (micCebado || !navigator.mediaDevices) return;
        micCebado = true;
        const pref = preferenciaGuardada(null);
        const constraints = pref && pref.deviceId
          ? { audio: { deviceId: { ideal: pref.deviceId } } }
          : { audio: true };
        navigator.mediaDevices.getUserMedia(constraints).then(
          (stream) => {
            console.log('[voz][audio] micro cebado (permiso y arranque listos)');
            // Se suelta enseguida; Daily abrirá el suyo, pero el dispositivo ya
            // quedó inicializado y el permiso concedido (sin diálogo en el clic).
            setTimeout(() => stream.getTracks().forEach((t) => t.stop()), 250);
          },
          (err) => { micCebado = false; console.log('[voz][audio] cebado de micro pospuesto:', err && err.name); },
        );
      }
      btn.addEventListener('pointerdown', cebarMicro);

      btn.addEventListener('click', () => {
        if (enLlamada) { if (vapi) vapi.stop(); return; }
        empezarLlamada();
      });

      // Precarga INMEDIATA del módulo del SDK (~1 MB): al pulsar solo queda
      // autorizar (voz-start), construir Vapi con la key y conectar. No se
      // construye Vapi aquí porque la key llega por-llamada tras el gate.
      // El SDK se carga desde conectar() al iniciar la llamada, no al visitar la web.
    })
    .catch(() => {});
})();

(function initReveal() {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  const els = Array.from(document.querySelectorAll(
    '.section-copy, .os-window, .panel-marco, .audit-grid, .trust-faq, .voice-copy, .voice-skill-board, .voice-chat-example, .discovery-board, .story-phone-pin, .mail-app, .pricing-shell, .cta-copy, .lead-form'
  ));
  document.documentElement.classList.add('reveal-ready');
  els.forEach((el) => el.classList.add('reveal-item'));
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -10% 0px' });
  els.forEach((el) => observer.observe(el));
})();

/* Las animaciones decorativas dejan de consumir composición cuando su capítulo
   está lejos. La marquesina se excluye: su continuidad es parte funcional del
   bloque de integraciones. */
(function initMotionBudget() {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  const sections = ['#inicio', '#proceso', '#flujo', '#voz']
    .map((selector) => document.querySelector(selector)).filter(Boolean);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
  }, { rootMargin: '160px 0px' });
  sections.forEach((section) => observer.observe(section));
})();

/* Robot 3D original de Spline, autoalojado. Se descarga solo cuando la sección
   está cerca: el hero y el contenido inicial no pagan ni el runtime ni WebGL.
   En táctil se conserva el robot, pero sin seguimiento global del puntero. */
/* === El robot de Spline ==================================================
   Escena y runtime propios (nada de unpkg): /features/landing/spline/.
   Carga en dos tiempos para que no compita nunca con el hero:
     1. El robot de CSS esta pintado desde el primer momento (no hay hueco).
     2. A ~1400 px de la seccion y con el hilo libre se prepara el RUNTIME.
     3. A ~400 px se monta el visor y se pide la ESCENA.
     4. Cuando el visor emite load-complete/rendered se funde el relevo.
   Antes de acercarse a Voz no se pide un solo byte de Spline.

   En tactil no se descarta por user-agent: se comprueban capacidades reales
   (WebGL, memoria, nucleos, tipo de red) y, si pasan, se monta igual PERO con
   un vigilante de fluidez encima: si los primeros segundos de render no
   sostienen el ritmo, se desmonta el visor y vuelve el robot de CSS. Es la
   unica forma honesta de saber si el telefono puede: probarlo y medirlo. */
(function initVoiceSpline() {
  const fig = document.getElementById('voice-3d');
  if (!fig) return;
  const escena = fig.getAttribute('data-scene');
  if (!escena) return;
  if (reduceMotion) return;

  const red = navigator.connection || {};
  if (red.saveData === true || /(^|-)(2g|slow-2g)$/.test(red.effectiveType || '')) return;

  // WebGL de verdad, no "existe la propiedad": se pide el contexto y se suelta.
  function soportaWebGL() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      const perdido = gl.getExtension('WEBGL_lose_context');
      if (perdido) perdido.loseContext();
      return true;
    } catch (e) { return false; }
  }
  if (!soportaWebGL()) return;

  const nucleos = navigator.hardwareConcurrency || 0;
  const memoria = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null;
  const modesto = (nucleos && nucleos < 4) || (memoria !== null && memoria < 3);
  if (modesto) return;

  /* En tactil el liston sube y ademas se vigila el resultado. No es esnobismo
     de gama: bajar 3,7 MB y encender WebGL en un telefono corto es justo lo
     que producia el lag que habia que quitar. Nada de user-agent: nucleos,
     memoria y tipo de red, que es lo que de verdad determina si aguanta. */
  const vigilar = touchDevice || mobileViewport;
  if (vigilar) {
    /* Antes se exigían 6 núcleos, 4 GB declarados y effectiveType === 4g.
       Safari no publica deviceMemory y algunas conexiones rápidas no exponen
       effectiveType, de modo que móviles capaces ni siquiera lo intentaban.
       El filtro inicial ya descarta ahorro de datos y redes 2g; aquí basta con
       cuatro núcleos y 3 GB cuando el dato existe. El vigilante de FPS sigue
       teniendo la última palabra tras montar la escena. */
    const buenaRed = !/(^|-)(2g|slow-2g)$/.test(red.effectiveType || '');
    const suficiente = (!nucleos || nucleos >= 4) && (memoria === null || memoria >= 3);
    if (!buenaRed || !suficiente) return;
  }

  let runtimePedido = false;
  let visorMontado = false;
  let visor = null;
  let vistaVisor = null;

  function prepararRuntime() {
    if (window.customElements && customElements.get('spline-viewer')) return Promise.resolve();
    if (window.__splineRuntime) return window.__splineRuntime;
    window.__splineRuntime = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = '/features/landing/spline/spline-viewer.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return window.__splineRuntime;
  }

  function enReposo(fn, margen) {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: margen || 2000 });
    else window.setTimeout(fn, 200);
  }

  function pedirRuntime() {
    if (runtimePedido) return;
    runtimePedido = true;
    enReposo(() => { prepararRuntime().catch(() => { runtimePedido = false; }); }, 2500);
  }

  /* Vuelta atras: se quita el visor, se recupera el robot de CSS y no se
     reintenta. Pasa si WebGL falla, si la escena no carga o si el vigilante
     ve que el telefono no sostiene el render. */
  function rendirse() {
    fig.classList.remove('is-live', 'is-spline-mounted');
    if (vistaVisor) { vistaVisor.disconnect(); vistaVisor = null; }
    /* Quitar el nodo no basta: el runtime sigue dibujando en su bucle y
       retiene el contexto WebGL, y la web seguía a ~10 fps sin robot. Se para,
       se libera y se suelta el contexto antes de sacarlo del DOM. */
    try {
      const app = visor && visor._spline;
      if (app && typeof app.stop === 'function') app.stop();
      if (app && typeof app.dispose === 'function') app.dispose();
    } catch (e) { /* el runtime ya estaba roto: basta con sacarlo */ }
    if (visor && visor.parentNode) visor.parentNode.removeChild(visor);
    visor = null;
  }

  /* Mide los primeros ~2,6 s de render ya con la escena viva. Si la mediana de
     frame pasa de 30 ms (por debajo de ~33 fps) o hay parones largos, el robot
     real no compensa: fuera. */
  function vigilarFluidez() {
    const muestras = [];
    let previo = performance.now();
    let parado = false;
    const fin = previo + 2600;
    function tic(ahora) {
      if (parado) return;
      muestras.push(ahora - previo);
      previo = ahora;
      if (ahora < fin) { requestAnimationFrame(tic); return; }
      parado = true;
      /* Pestaña oculta o sin frames: no hay medida, no se decide nada. */
      if (document.hidden || muestras.length < 3) return;
      /* Menos de 20 frames en 2,6 s son menos de ~8 fps: antes este caso, el
         peor, se daba por inconcluso y el robot se quedaba hundiendo la web. */
      if (muestras.length < 20) { rendirse(); return; }
      const ordenadas = muestras.slice(8).sort((a, b) => a - b);
      const mediana = ordenadas[Math.floor(ordenadas.length / 2)];
      const parones = ordenadas.filter((d) => d > 120).length;
      /* En escritorio el robot se queda salvo que vaya de verdad mal (lo de
         arriba, <8 fps); un tirón suelto no basta para quitarlo. */
      if (vigilar && (mediana > 30 || parones > 3)) rendirse();
      else if (!vigilar && mediana > 66) rendirse();
    }
    requestAnimationFrame(tic);
  }

  function montarVisor() {
    if (visorMontado) return;
    visorMontado = true;
    pedirRuntime();
    prepararRuntime().then(() => {
      /* Si la intro ya montó el visor (preloader.js), se adopta tal cual:
         escena descargada, preparada y parada, lista para play(). */
      const adoptado = window.__splineVisor && window.__splineVisor.parentNode === fig;
      visor = adoptado ? window.__splineVisor : document.createElement('spline-viewer');
      if (!adoptado) {
      visor.setAttribute('url', escena);
      // eager: con "auto" el runtime se niega a cargar la escena mientras el
      // elemento esta fuera del viewport, y la intro se reproduciria al llegar.
      visor.setAttribute('loading', 'eager');
      visor.setAttribute('loading-anim-type', 'none');
      // events-target=global: el runtime escucha el puntero a nivel de VENTANA,
      // asi la cabeza sigue al raton por toda la pagina y no solo encima del
      // canvas. En tactil no hay puntero que seguir, asi que no se pone.
      if (window.matchMedia('(pointer: fine)').matches) {
        visor.setAttribute('events-target', 'global');
      }
      }
      fig.classList.add('is-spline-mounted');

      // La marca de agua se TAPA, no se borra: el runtime guarda this._logo y
      // le toca el style justo antes de 'load-complete'. Si se elimina el nodo
      // revienta ahi, nunca emite el evento y el canvas se queda invisible.
      let marcaTapada = false;
      function taparMarca() {
        const raiz = visor && visor.shadowRoot;
        if (!raiz || marcaTapada) return;
        try {
          const estilo = document.createElement('style');
          estilo.textContent = '#logo,a[href*="spline" i],[class*="logo" i]{display:none!important;opacity:0!important;pointer-events:none!important}';
          raiz.appendChild(estilo);
          marcaTapada = true;
        } catch (e) { /* shadow DOM cerrado */ }
      }

      let revelado = false;
      function revelar() {
        if (revelado || !visor) return;
        revelado = true;
        taparMarca();
        try {
          const lienzo = visor.shadowRoot && visor.shadowRoot.querySelector('canvas');
          if (lienzo) lienzo.style.visibility = 'visible';
        } catch (e) { /* ignore */ }
        /* El evento puede adelantarse al primer frame realmente pintado del
           canvas. Dos frames y un breve colchón mantienen el robot local por
           debajo hasta que el holograma ya existe, evitando el hueco negro. */
        requestAnimationFrame(() => requestAnimationFrame(() => {
          window.setTimeout(() => {
            if (!visor) return;
            fig.classList.add('is-live');
            sincronizarRender();
          }, 180);
        }));
      }
      visor.addEventListener('load-complete', revelar);
      visor.addEventListener('rendered', revelar);
      if (!adoptado) fig.appendChild(visor);
      // Adoptado y ya cargado: sus eventos pasaron antes de escucharlos.
      else if (window.__splineCargado) window.setTimeout(revelar, 0);

      /* Fuera de pantalla el robot NO dibuja. El runtime renderiza en bucle
         aunque la sección esté lejos (y con events-target=global redibuja con
         cada movimiento del ratón): montado durante la portada la hundía a
         2-8 fps. Se pausa con stop() y se reanuda con play() del propio
         runtime en cuanto Voz vuelve a estar cerca. */
      let enVista = false;
      let vigilado = false;
      function sincronizarRender() {
        const app = visor && visor._spline;
        if (!app || typeof app.stop !== 'function' || typeof app.play !== 'function') return;
        if (enVista) {
          if (app.isStopped) app.play();
          /* El vigilante mide la primera vez que el robot está en pantalla y
             dibujando, en cualquier dispositivo: un portátil sin GPU dedicada
             tampoco sostiene la escena y antes no tenía red de seguridad. */
          if (!vigilado && fig.classList.contains('is-live')) { vigilado = true; vigilarFluidez(); }
        }
        else if (!app.isStopped) app.stop();
      }
      if ('IntersectionObserver' in window) {
        vistaVisor = new IntersectionObserver((entradas) => {
          enVista = entradas.some((e) => e.isIntersecting);
          window.__splineEnVista = enVista;
          sincronizarRender();
        }, { rootMargin: '450px 0px' }); // ya en marcha antes de verse
        vistaVisor.observe(fig);
      } else {
        enVista = true;
      }
      // Al terminar la carga el runtime arranca su bucle en un setTimeout(0):
      // se re-aplica el estado justo después para que no quede corriendo.
      visor.addEventListener('load-complete', () => window.setTimeout(sincronizarRender, 120));
      visor.addEventListener('rendered', () => window.setTimeout(sincronizarRender, 120));

      // Red de seguridad: si los eventos no llegan pero el canvas lleva 5 s
      // presente, ya ha pintado. Y si a los ~24 s no hay nada, se rinde.
      let vueltas = 0;
      let lienzoDesde = 0;
      const reloj = window.setInterval(() => {
        taparMarca();
        const lienzo = visor && visor.shadowRoot && visor.shadowRoot.querySelector('canvas');
        if (!revelado && lienzo) {
          if (!lienzoDesde) lienzoDesde = Date.now();
          else if (Date.now() - lienzoDesde > 5000) revelar();
        }
        vueltas += 1;
        if ((revelado && marcaTapada) || vueltas > 160) {
          window.clearInterval(reloj);
          if (!revelado) rendirse();
        }
      }, 150);
    }).catch(() => { visorMontado = false; rendirse(); });
  }

  if (!('IntersectionObserver' in window)) { montarVisor(); return; }
  // La intro ya lo montó: se adopta ahora (pausa/reanudación por visibilidad).
  if (window.__splineVisor) { montarVisor(); return; }
  // Etapa 1: runtime.
  const cerca = new IntersectionObserver((entradas) => {
    if (!entradas.some((e) => e.isIntersecting)) return;
    cerca.disconnect();
    pedirRuntime();
  }, { rootMargin: vigilar ? '2400px 0px' : '1800px 0px' });
  cerca.observe(fig);
  // Etapa 2: escena.
  const encima = new IntersectionObserver((entradas) => {
    if (!entradas.some((e) => e.isIntersecting)) return;
    encima.disconnect();
    /* La escena ya está cerca: montarla directamente evita que el callback
       idle quede bloqueado por scroll y aparezca tarde al entrar en Voz. */
    montarVisor();
    // En tactil se espera a tenerla casi encima: si no llegas a Voz, no se
    // descarga la escena.
  }, { rootMargin: vigilar ? '1800px 0px' : '2500px 0px' });
  encima.observe(fig);

  /* Antes se montaba la escena a los 2,5 s pasara lo que pasara: preparar
     3,7 MB de escena (texturas, shaders) mientras se veía la portada la
     dejaba a pocos fps. Ahora, tras el arranque, solo se adelanta el runtime
     (JS, sin WebGL); la escena se monta al acercarse a Voz (observador
     «encima», 1000 px antes de llegar). */
  window.setTimeout(pedirRuntime, 2500);

  /* Para que el robot esté listo al llegar a Voz sin esperar la descarga:
     tras la intro, con el hilo libre, se baja la escena (1,3 MB) a la caché
     HTTP. Solo red, sin WebGL: no toca la fluidez de la portada. El visor la
     pide luego con la misma URL y la sirve la caché. */
  // Solo escritorio: en móvil no se gastan datos si no se llega a Voz.
  if (!vigilar) window.setTimeout(() => enReposo(() => {
    try {
      fetch(escena, { priority: 'low', credentials: 'same-origin' }).catch(() => {});
    } catch (e) { /* navegador sin fetch con priority: da igual */ }
  }, 4000), 3000);
})();

/* Anclas que caen donde deben.
   Las secciones de debajo del pliegue usan content-visibility: su alto es una
   estimación hasta que se pintan, así que el primer salto puede quedarse
   corto o largo. Tras navegar se repite el encaje cuando el layout ya es
   real: scrollIntoView respeta scroll-margin-top y scroll-padding-top. */
(function initAnclasExactas() {
  /* Dónde queda cada sección: si cabe en la pantalla (bajo la barra del
     menú), centrada en vertical; si es más alta, su principio justo debajo
     de la barra. Siempre dentro de los límites de la página. */
  const relleno = () => {
    const nav = document.querySelector('.site-nav');
    const r = nav && nav.getBoundingClientRect();
    return Math.max(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, r && r.bottom > 0 ? r.bottom + 8 : 0);
  };
  const destinoY = (el) => {
    const r = el.getBoundingClientRect(), arriba = relleno(), libre = window.innerHeight - arriba;
    const y = r.top + window.scrollY - arriba - (r.height < libre ? (libre - r.height) / 2 : 0);
    return Math.max(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
  };
  function encajar() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const destino = document.getElementById(id);
    if (!destino) return;
    requestAnimationFrame(() => window.scrollTo(0, destinoY(destino)));
    setTimeout(() => window.scrollTo(0, destinoY(destino)), 120);
    setTimeout(() => window.scrollTo(0, destinoY(destino)), 420);
  }
  window.addEventListener('hashchange', encajar);
  /* Los enlaces internos no teletransportan: la página baja (o sube) rápido
     y suave pasando por toda la web. El destino se recalcula en cada
     fotograma (las secciones con content-visibility cambian de alto al
     pintarse), y al llegar se encaja exacto. */
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let viaje = 0;
  const recorrer = (el, id) => {
    cancelAnimationFrame(viaje);
    const y0 = window.scrollY, dist0 = Math.abs(destinoY(el) - y0);
    // Lento a propósito: se ve pasar la web entera, como si se arrastrara.
    const dur = Math.min(3400, Math.max(900, 600 + dist0 * 0.5));
    const t0 = performance.now();
    const paso = (ahora) => {
      const t = Math.min(1, (ahora - t0) / dur);
      window.scrollTo(0, y0 + (destinoY(el) - y0) * suave(t));
      if (t < 1) viaje = requestAnimationFrame(paso);
      else { history.pushState(null, '', '#' + id); setTimeout(() => window.scrollTo(0, destinoY(el)), 120); setTimeout(() => window.scrollTo(0, destinoY(el)), 480); }
    };
    viaje = requestAnimationFrame(paso);
  };
  // Si la persona toca la rueda o la pantalla, manda ella: se para el viaje.
  ['wheel', 'touchstart', 'keydown'].forEach((t) => window.addEventListener(t, () => cancelAnimationFrame(viaje), { passive: true }));
  document.addEventListener('click', (evento) => {
    const enlace = evento.target.closest('a[href^="#"]');
    if (!enlace || enlace.hasAttribute('data-demo-open') || evento.defaultPrevented) return;
    const id = decodeURIComponent(enlace.getAttribute('href').slice(1));
    const el = id && document.getElementById(id);
    if (!el) return;
    if (reduceMotion) { setTimeout(encajar, 0); return; }
    evento.preventDefault();
    recorrer(el, id);
  });
  if (location.hash) setTimeout(encajar, 60);
})();

(function initPricingCarousel() {
  const rail = document.querySelector('.pricing-section .planes');
  const nav = document.querySelector('.pricing-mobile-nav');
  if (!rail || !nav) return;
  const cards = [...rail.querySelectorAll('.plan')];
  const dots = [...nav.querySelectorAll('.pricing-dots i')];
  const go = (delta) => {
    const current = cards.reduce((best, card, index) =>
      Math.abs(card.offsetLeft - rail.scrollLeft) < Math.abs(cards[best].offsetLeft - rail.scrollLeft) ? index : best, 0);
    cards[Math.max(0, Math.min(cards.length - 1, current + delta))].scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest', inline: 'start' });
  };
  nav.querySelector('[data-plan-prev]').addEventListener('click', () => go(-1));
  nav.querySelector('[data-plan-next]').addEventListener('click', () => go(1));
  let frame = 0;
  rail.addEventListener('scroll', () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      const active = cards.reduce((best, card, index) =>
        Math.abs(card.offsetLeft - rail.scrollLeft) < Math.abs(cards[best].offsetLeft - rail.scrollLeft) ? index : best, 0);
      dots.forEach((dot, index) => dot.classList.toggle('active', index === active));
      frame = 0;
    });
  }, { passive: true });
})();
