'use strict';
/* Demo: elegir día y hora en la propia página (próximos 5 días laborables,
   mañana y tarde) y el reloj de la llamada del móvil. El hueco elegido viaja
   con el formulario (campo «preferencia») y se confirma por WhatsApp. */
(function initSlots() {
  const dias = document.getElementById('slots-dias');
  const horas = document.getElementById('slots-horas');
  const campo = document.getElementById('lead-preferencia');
  if (!dias || !horas || !campo) return;
  const HORAS = ['10:00', '10:30', '11:30', '12:00', '12:30', '13:00', '16:00', '16:30', '17:00', '17:30'];
  const NOMBRE = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const lista = [];
  const d = new Date(); d.setHours(0, 0, 0, 0);
  while (lista.length < 5) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) lista.push(new Date(d)); }
  let dia = 0, hora = '';
  const pintar = () => {
    dias.innerHTML = lista.map((f, i) => `<button type="button" class="${i === dia ? 'on' : ''}" data-dia="${i}" aria-pressed="${i === dia}">${NOMBRE[f.getDay()]} ${f.getDate()}</button>`).join('');
    horas.innerHTML = HORAS.map((h) => `<button type="button" class="${h === hora ? 'on' : ''}" data-hora="${h}" aria-pressed="${h === hora}">${h}</button>`).join('');
    const f = lista[dia];
    campo.value = hora ? `${NOMBRE[f.getDay()]} ${f.getDate()}/${f.getMonth() + 1} a las ${hora}` : '';
  };
  dias.addEventListener('click', (e) => { const b = e.target.closest('[data-dia]'); if (b) { dia = +b.dataset.dia; pintar(); } });
  horas.addEventListener('click', (e) => { const b = e.target.closest('[data-hora]'); if (b) { hora = hora === b.dataset.hora ? '' : b.dataset.hora; pintar(); } });
  pintar();
})();

(function initRelojLlamada() {
  const r = document.getElementById('tlf-reloj');
  if (!r || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let s = 154, t = 0, visible = false;
  const tic = () => { s += 1; r.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !t) t = window.setInterval(tic, 1000);
    if (!visible && t) { window.clearInterval(t); t = 0; }
  }).observe(r);
})();
