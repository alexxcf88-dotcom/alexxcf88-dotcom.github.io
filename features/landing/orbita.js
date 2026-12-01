'use strict';
/* «Qué hace por tu clínica»: Cristina en el centro y sus cinco tareas
   girando a su alrededor en una órbita con profundidad (las de detrás, más
   pequeñas y tenues). Al pulsar una, viene al frente, la pantalla de
   Cristina cambia a su icono y abajo se cuenta el caso en tres pasos.
   Si nadie toca, cambia sola cada pocos segundos. */
(function initOrbita() {
  const caja = document.getElementById('orbita');
  const nodosEl = document.getElementById('orbita-nodos');
  const pant = document.getElementById('orbita-pant');
  const det = document.getElementById('orbita-detalle');
  if (!caja || !nodosEl || !pant || !det) return;
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
  const TAREAS = [
    { id: 'llamadas', titulo: 'Llamadas sin coger', icono: S('<path d="M14 9h7l3 8-4 3a20 20 0 0 0 8 8l3-4 8 3v7a3 3 0 0 1-3 3A28 28 0 0 1 11 12a3 3 0 0 1 3-3z"/><path class="mtv-ac" d="M34 8c3 2 5 5 5 9M31 13c1.5 1 2.5 2.6 2.5 4.5"/>'),
      resumen: 'Cuando nadie puede coger el teléfono, ditbo atiende, entiende qué quiere el paciente y le da cita o deja el caso apuntado.',
      pasos: ['Llaman a las 14:10. La clínica está cerrada para comer y nadie puede coger.', 'ditbo coge, se presenta como asistente con IA y pregunta: quiere una revisión esta semana.', 'Le ofrece dos huecos libres, reserva el que elige y recepción lo ve en el panel al volver.'] },
    { id: 'whatsapp', titulo: 'WhatsApp', icono: S('<path d="M10 36l2.5-7A14 14 0 1 1 18 34z"/><path d="M18 19c1 4 4 7 8 8l2.5-2.5 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 15 19a2 2 0 0 1 2-2h3l1.5 4z" class="mtv-f"/>'),
      resumen: 'Contesta los WhatsApp de los pacientes y da cita sin que recepción tenga que escribir. Se activa con la cuenta de WhatsApp Business de la clínica.',
      pasos: ['«Hola, ¿tenéis hueco para una limpieza? Mejor por la tarde.»', 'ditbo entiende que quiere una limpieza y que prefiere la tarde.', 'Le propone dos huecos de tarde y deja la cita lista cuando elige.'] },
    { id: 'confirmar', titulo: 'Citas sin confirmar', icono: S('<rect x="9" y="11" width="30" height="27" rx="3"/><path d="M9 19h30M17 8v6M31 8v6"/><path class="mtv-ac" d="M17 29l5 4 9-9"/>'),
      resumen: 'El día antes recuerda cada cita y pide confirmación. Si el paciente no puede venir, la cambia y el hueco queda libre a tiempo.',
      pasos: ['Mañana a las 10:15 hay una cita sin confirmar. Ese paciente ya faltó una vez.', 'ditbo la marca como cita con riesgo de que no venga.', 'Le manda un recordatorio y le pregunta si viene, si quiere cambiarla o si prefiere hablar con recepción.'] },
    { id: 'vuelven', titulo: 'Pacientes que no vuelven', icono: S('<path d="M21 12a12 12 0 1 1-9 4"/><path class="mtv-ac" d="M10 9v8h8"/><circle cx="24" cy="24" r="3" class="mtv-f"/>'),
      resumen: 'Encuentra a los pacientes que llevan meses sin venir y les escribe para que pidan su revisión.',
      pasos: ['Una paciente no viene desde hace 8 meses y tiene la revisión pendiente.', 'ditbo prepara un mensaje personal recordándole la revisión.', 'Se lo envía y, si contesta que sí, le ofrece huecos de esta semana.'] },
    { id: 'huecos', titulo: 'Huecos libres', etiqueta: 'En desarrollo', icono: S('<rect x="9" y="11" width="30" height="27" rx="3"/><path d="M9 19h30"/><rect x="15" y="24" width="6" height="5" rx="1" class="mtv-f"/><rect x="27" y="24" width="6" height="5" rx="1.5" class="mtv-f-or"/>'),
      resumen: 'Si alguien anula, ofrece ese hueco a los pacientes en lista de espera para que no quede vacío. Está en desarrollo.',
      pasos: ['Un paciente anula su cita de mañana a las 18:30.', 'ditbo mira quién está en lista de espera y prefiere esa hora.', 'Les escribe ofreciendo el hueco y lo reserva para el primero que dice que sí.'] },
  ];
  const N = TAREAS.length;
  nodosEl.innerHTML = TAREAS.map((t, i) => `<button type="button" class="orbita-nodo" role="tab" data-i="${i}" aria-selected="false"><span class="orbita-ic">${t.icono}</span><span class="orbita-tt">${t.titulo}</span>${t.etiqueta ? `<span class="orbita-tag">${t.etiqueta}</span>` : ''}</button>`).join('');
  const nodos = Array.from(nodosEl.children);

  let activo = -1, giro = 0, objetivo = null, ultimo = 0, bucle = 0, visible = false, quieto = false, toque = 0;
  const FRENTE = Math.PI / 2; // abajo-delante
  const elegir = (i, manual) => {
    if (i === activo) return;
    activo = i;
    if (manual) toque = performance.now();
    const t = TAREAS[i];
    nodos.forEach((n, k) => { n.classList.toggle('on', k === i); n.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    pant.classList.add('cambia');
    window.setTimeout(() => { pant.innerHTML = t.icono; pant.classList.remove('cambia'); }, 200);
    det.innerHTML = `<div class="od-cab"><span class="od-ic">${t.icono}</span><div><h3>${t.titulo}${t.etiqueta ? ` <em>${t.etiqueta}</em>` : ''}</h3><p>${t.resumen}</p></div></div>
      <ol class="od-pasos">${t.pasos.map((p, k) => `<li style="--d:${k * 0.12}s"><b>${['Lo que pasa', 'Lo que entiende ditbo', 'Lo que hace'][k]}</b><span>${p}</span></li>`).join('')}</ol>`;
    // Lleva la tarea al frente por el camino más corto.
    const base = (i / N) * Math.PI * 2;
    let dest = FRENTE - base;
    while (dest - giro > Math.PI) dest -= Math.PI * 2;
    while (giro - dest > Math.PI) dest += Math.PI * 2;
    objetivo = dest;
  };

  // El tamaño de la órbita solo cambia al redimensionar: medirlo en cada
  // fotograma forzaba un cálculo de maquetación por vuelta del bucle.
  let rx = 0, ry = 0;
  const medir = () => { const r = caja.getBoundingClientRect(); rx = r.width * 0.42; ry = Math.min(r.height * 0.36, rx * 0.42); };
  const colocar = () => {
    if (!rx) medir();
    nodos.forEach((n, i) => {
      const a = (i / N) * Math.PI * 2 + giro;
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      const prof = (Math.sin(a) + 1) / 2; // 0 detrás · 1 delante
      const esc = 0.72 + prof * 0.36;
      n.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${esc.toFixed(3)})`;
      n.style.opacity = (0.45 + prof * 0.55).toFixed(3);
      // z-index y desenfoque solo cambian al cruzar el umbral: un radio de
      // desenfoque distinto en cada fotograma obligaba a redibujar el nodo.
      const z = prof > 0.45 ? '4' : '1';
      if (n.style.zIndex !== z) n.style.zIndex = z;
      const f = prof < 0.35 ? 'blur(.6px)' : '';
      if (n.style.filter !== f) n.style.filter = f;
    });
  };

  const paso = (ahora) => {
    bucle = 0;
    if (!visible) return;
    const dt = Math.min(0.05, ultimo ? (ahora - ultimo) / 1000 : 0.016); ultimo = ahora;
    if (objetivo !== null) {
      giro += (objetivo - giro) * Math.min(1, dt * 4.5);
      if (Math.abs(objetivo - giro) < 0.002) { giro = objetivo; objetivo = null; }
    } else if (!quieto && !reducido) giro += dt * 0.12; // vuelta lenta continua
    colocar();
    // Cambio automático si nadie toca en 7 s.
    if (performance.now() - toque > 7000 && objetivo === null && !quieto) { toque = performance.now(); elegir((activo + 1) % N, false); }
    bucle = requestAnimationFrame(paso);
  };
  const arrancar = () => { if (!bucle && visible) { ultimo = 0; bucle = requestAnimationFrame(paso); } };

  nodosEl.addEventListener('click', (e) => { const b = e.target.closest('.orbita-nodo'); if (b) elegir(+b.dataset.i, true); });
  caja.addEventListener('mouseenter', () => { quieto = true; });
  caja.addEventListener('mouseleave', () => { quieto = false; toque = performance.now(); });
  nodosEl.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = (activo + (e.key === 'ArrowRight' ? 1 : N - 1)) % N; elegir(i, true); nodos[i].focus();
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); }, { rootMargin: '100px 0px' }).observe(caja);
  else { visible = true; arrancar(); }
  window.addEventListener('resize', () => { medir(); colocar(); }, { passive: true });
  toque = performance.now();
  elegir(0, false);
  giro = objetivo; objetivo = null;
  colocar();
})();
