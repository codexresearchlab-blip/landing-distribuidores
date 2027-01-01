/* Solicitud de distribuidor (/distribuidores/) — Codex Research.

   Siete preguntas, una por pantalla. Las seis primeras se contestan tocando un
   botón y sólo la última pide escribir: así nadie se queda trabado a medias.
   Cada pregunta trae una salida («Aún no lo sé», «Prefiero ver precios
   primero»); esas respuestas puntúan menos, pero dejan terminar.

   La nota (A/B/C) que se guarda la pone el servidor (distribuidores-lib.php) con
   las mismas respuestas. Si se cambia una opción, cambiarla en los dos lados.

   A Meta sólo se le avisa como «Lead» la solicitud con nota A o B (2027-01-01):
   la campaña optimiza a ese evento y así busca a quien puede comprar, no a quien
   sólo mira. Para decidirlo, notaLocal() repite la regla de dist_nota(); si la
   regla cambia en el servidor, cambiarla aquí. Toda solicitud, con la nota que
   sea, sale además como «SolicitudDistribuidor» (evento propio, no optimiza).

   Al embudo propio sale por cuál pregunta va la visita (REATrack.step('dist')),
   nunca lo que contestó ni lo que escribió.

   Pruebas en local: sin localStorage['rea-dist-url'] el envío se simula. */
(function () {
  const root = document.getElementById('distForm');
  if (!root) return;

  const PROD = 'https://hooks.codexresearchlab.com/distribuidor.php';
  const host = location.hostname;
  const local = host === 'localhost' || host === '127.0.0.1';
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const ENDPOINT = /(^|\.)codexresearchlab\.com$/.test(host) ? PROD : (local ? (lsGet('rea-dist-url') || '') : '');

  const PROVINCIAS = {
    CR: ['San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón'],
    PA: ['Panamá', 'Panamá Oeste', 'Colón', 'Chiriquí', 'Coclé', 'Herrera', 'Los Santos', 'Veraguas', 'Bocas del Toro', 'Otra'],
  };
  const PREFIJO = { CR: '+506 ', PA: '+507 ' };

  const PASOS = [
    { k: 'tipo', q: '¿Qué describe mejor tu negocio?', o: [
      ['tienda_online', 'Tienda en línea', 'Vendes por web o redes'],
      ['tienda_fisica', 'Tienda física o farmacia'],
      ['clinica', 'Clínica o centro'],
      ['revendedor', 'Revendedor independiente'],
      ['personal', 'Es para uso personal', '', true],
    ] },
    { k: 'pais', q: '¿Dónde operas?' },
    { k: 'vende', q: '¿Ya vendes compuestos de investigación?', o: [
      ['si', 'Sí, los vendo hoy'],
      ['relacionados', 'Vendo productos relacionados', 'Suplementos, insumos, estética'],
      ['no', 'Todavía no'],
    ] },
    { k: 'canales', q: '¿Por dónde vendes o piensas vender?', hint: 'Puedes marcar varias.', multi: true, o: [
      ['redes', 'Instagram o WhatsApp'],
      ['local', 'Local o punto de venta'],
      ['web', 'Página web propia'],
      ['directos', 'Clientes directos'],
      ['ninguno', 'Aún no lo defino', '', true],
    ] },
    { k: 'pedido', q: '¿De cuánto sería tu primer pedido?', hint: 'Un estimado en dólares. El pedido mínimo es de $1.000.', o: [
      ['lt1k', 'Menos de $1.000'],
      ['1k_3k', '$1.000 a $3.000'],
      ['3k_10k', '$3.000 a $10.000'],
      ['gt10k', 'Más de $10.000'],
      ['ver_precios', 'Prefiero ver precios primero', '', true],
    ] },
    { k: 'cuando', q: '¿Cuándo quieres empezar?', o: [
      ['mes', 'Este mes'],
      ['trimestre', 'En 1 a 3 meses'],
      ['explorando', 'Solo estoy explorando', '', true],
    ] },
    { k: 'contacto', q: '¿A dónde te escribimos?', hint: 'Te respondemos por correo en un máximo de 48 horas hábiles.' },
  ];
  const N = PASOS.length;

  // ---- Estado: sobrevive a una recarga, no a cerrar la pestaña.
  const KEY = 'cdx-dist';
  let st = { i: 0, a: {}, f: {} };
  try {
    const g = JSON.parse(sessionStorage.getItem(KEY));
    if (g && typeof g.i === 'number' && g.a && g.f) st = g;
  } catch (e) { /* estado roto o modo privado: se empieza de cero */ }
  if (st.i < 0 || st.i >= N) st.i = 0;
  const guarda = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* idem */ } };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vistos = {};
  function paso(detalle) {
    if (vistos[detalle]) return;
    vistos[detalle] = 1;
    if (window.REATrack) window.REATrack.step('dist', { detail: detalle });
  }

  const boton = (k, v, t, sub, aparte, on) =>
    `<button type="button" class="dq-opt${aparte ? ' is-aside' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${on ? 'true' : 'false'}"><span>${esc(t)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;

  function cabecera(i) {
    return `<div class="dq-top">
        ${i > 0 ? '<button type="button" class="dq-back" data-back>← Atrás</button>' : '<span></span>'}
        <span>${i + 1} de ${N}</span>
      </div>
      <div class="dq-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="${i + 1}" aria-label="Avance de la solicitud"><i style="width:${Math.round(((i + 1) / N) * 100)}%"></i></div>`;
  }

  function pinta(enfoca) {
    const i = st.i, p = PASOS[i], a = st.a;
    let h = cabecera(i) + `<h2 class="dq-q" tabindex="-1">${esc(p.q)}</h2>` + (p.hint ? `<p class="dq-hint">${esc(p.hint)}</p>` : '');

    if (p.k === 'pais') {
      h += '<div class="dq-opts">'
        + boton('pais', 'CR', 'Costa Rica', '', false, a.pais === 'CR')
        + boton('pais', 'PA', 'Panamá', '', false, a.pais === 'PA')
        + boton('pais', 'otro', 'Otro país', '', true, a.pais === 'otro') + '</div>';
      if (PROVINCIAS[a.pais]) {
        h += '<p class="dq-sub">¿En qué provincia?</p><div class="dq-chips">'
          + PROVINCIAS[a.pais].map((v) => boton('provincia', esc(v), v, '', false, a.provincia === v)).join('') + '</div>';
      } else if (a.pais === 'otro') {
        h += `<label class="dq-field"><span>¿Cuál?</span><input type="text" id="dqPais" maxlength="60" autocomplete="country-name" value="${esc(a.pais_otro)}"></label>
          <button type="button" class="btn btn-primary dq-next" data-next>Continuar</button>`;
      }
    } else if (p.k === 'contacto') {
      const f = st.f;
      const campo = (id, rot, tipo, extra, opc) =>
        `<label class="dq-field"><span>${rot}${opc ? ' <em>(opcional)</em>' : ''}</span><input id="dq_${id}" name="${id}" type="${tipo}" value="${esc(f[id])}" ${extra}${opc ? '' : ' required'}><div class="dq-err" id="dqe_${id}" hidden></div></label>`;
      h += `<form id="dqForm" novalidate>
          ${campo('nombre', 'Nombre y apellido', 'text', 'maxlength="80" autocomplete="name"')}
          ${campo('empresa', 'Negocio o empresa', 'text', 'maxlength="100" autocomplete="organization"', true)}
          ${campo('email', 'Correo', 'email', 'maxlength="120" autocomplete="email" inputmode="email" spellcheck="false" autocapitalize="off"')}
          ${campo('whatsapp', 'WhatsApp', 'tel', 'maxlength="30" autocomplete="tel" inputmode="tel"')}
          ${campo('enlace', 'Instagram o página web', 'text', 'maxlength="160" autocapitalize="off" spellcheck="false"', true)}
          <div class="dq-trap" aria-hidden="true"><label>No llenar <input type="text" name="sitio" tabindex="-1" autocomplete="off"></label></div>
          <div id="dqFail" class="dq-fail" role="alert" hidden></div>
          <button type="submit" class="btn btn-primary dq-next" id="dqSend">Enviar solicitud</button>
          <p class="dq-consent">Al enviar aceptas que te contactemos por correo y WhatsApp sobre esta solicitud. <a href="https://codexresearchlab.com/privacy/">Privacidad</a>.</p>
        </form>`;
    } else {
      const sel = p.multi ? (a[p.k] || []) : [a[p.k]];
      h += '<div class="dq-opts">' + p.o.map((o) => boton(p.k, o[0], o[1], o[2], o[3], sel.indexOf(o[0]) !== -1)).join('') + '</div>';
      if (p.multi) h += `<button type="button" class="btn btn-primary dq-next" data-next${sel.length ? '' : ' disabled'}>Continuar</button>`;
    }

    root.innerHTML = h;
    paso((i + 1) + '-' + p.k);
    if (p.k === 'contacto') {
      const w = root.querySelector('#dq_whatsapp');
      if (w && !w.value && PREFIJO[a.pais]) w.value = PREFIJO[a.pais];
    }
    if (enfoca) {
      const q = root.querySelector('.dq-q');
      if (q) q.focus({ preventScroll: true });
      const r = root.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + r.top - 90, behavior: 'smooth' });
    }
  }

  function ir(i) { st.i = Math.max(0, Math.min(N - 1, i)); guarda(); pinta(true); }

  function salida() {
    paso('salida-personal');
    root.innerHTML = `<div class="dq-done">
        <h2 class="dq-q" tabindex="-1">Este programa es para negocios</h2>
        <p>Para compras individuales de material de investigación, el catálogo de la tienda tiene los precios y las existencias al día.</p>
        <a class="btn btn-primary" href="https://codexresearchlab.com/es/catalog/?rg=lp">Ver el catálogo</a>
        <p><button type="button" class="dq-back" data-reinicia>← Tengo un negocio, volver</button></p>
      </div>`;
    root.querySelector('.dq-q').focus({ preventScroll: true });
  }

  // La misma cuenta que dist_nota() en distribuidores-lib.php: ya vende, primer
  // pedido de $1.000 o más, empieza en 3 meses o menos. Tres = A, dos = B.
  function notaLocal(a) {
    if (a.pais === 'otro') return 'C';
    const n = (['si', 'relacionados'].indexOf(a.vende) !== -1 ? 1 : 0)
      + (['1k_3k', '3k_10k', 'gt10k'].indexOf(a.pedido) !== -1 ? 1 : 0)
      + (['mes', 'trimestre'].indexOf(a.cuando) !== -1 ? 1 : 0);
    return n === 3 ? 'A' : (n === 2 ? 'B' : 'C');
  }

  function listo(email) {
    paso('enviado');
    try { sessionStorage.removeItem(KEY); } catch (e) { /* idem */ }
    if (typeof window.fbq === 'function') {
      const nota = notaLocal(st.a);
      window.fbq('trackCustom', 'SolicitudDistribuidor', { nota: nota });
      if (nota !== 'C') window.fbq('track', 'Lead', { content_name: 'distribuidor' });
    }
    root.innerHTML = `<div class="dq-done">
        <h2 class="dq-q" tabindex="-1">Solicitud recibida</h2>
        <p>Te escribimos a <b>${esc(email)}</b> en un máximo de 48 horas hábiles. Revisa también la carpeta de correo no deseado.</p>
        <p>Mientras tanto puedes ver cómo se comprueba un lote en <a href="https://codexresearchlab.com/es/verify/?rg=lp" style="text-decoration:underline">la página de verificación</a>.</p>
      </div>`;
    root.querySelector('.dq-q').focus({ preventScroll: true });
  }

  // ---- Toques
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-back')) return ir(st.i - 1);
    if (t.hasAttribute('data-reinicia')) { delete st.a.tipo; return ir(0); }
    const p = PASOS[st.i], a = st.a;

    if (t.hasAttribute('data-next')) {
      if (p.k === 'pais') {
        const v = (root.querySelector('#dqPais').value || '').trim();
        if (v.length < 2) { root.querySelector('#dqPais').focus(); return; }
        a.pais_otro = v.slice(0, 60);
      }
      return ir(st.i + 1);
    }
    const k = t.dataset.k, v = t.dataset.v;
    if (!k) return;

    if (k === 'pais') {
      if (a.pais !== v) { a.pais = v; delete a.provincia; if (v !== 'otro') delete a.pais_otro; }
      guarda(); pinta(false);
      const sig = root.querySelector('#dqPais') || root.querySelector('.dq-chips .dq-opt');
      if (sig) sig.focus({ preventScroll: true });
      return;
    }
    if (k === 'provincia') { a.provincia = v; return ir(st.i + 1); }
    if (p.multi) {
      let s = a[k] || [];
      if (v === 'ninguno') s = s.indexOf(v) !== -1 ? [] : [v];
      else { s = s.filter((x) => x !== 'ninguno'); s = s.indexOf(v) !== -1 ? s.filter((x) => x !== v) : s.concat(v); }
      a[k] = s; guarda();
      root.querySelectorAll('.dq-opt').forEach((b) => b.setAttribute('aria-pressed', s.indexOf(b.dataset.v) !== -1 ? 'true' : 'false'));
      root.querySelector('[data-next]').disabled = !s.length;
      return;
    }
    a[k] = v; guarda();
    if (k === 'tipo' && v === 'personal') return salida();
    ir(st.i + 1);
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'dqPais') { e.preventDefault(); root.querySelector('[data-next]').click(); }
  });

  // Lo escrito se guarda mientras se escribe: una recarga no lo borra.
  root.addEventListener('input', (e) => {
    const n = e.target.name;
    if (n && n !== 'sitio' && e.target.form && e.target.form.id === 'dqForm') { st.f[n] = e.target.value; guarda(); }
  });

  function revisa(f) {
    const mal = {};
    if ((f.nombre || '').trim().length < 3) mal.nombre = 'Escribe tu nombre y apellido.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((f.email || '').trim())) mal.email = 'Revisa el correo: debe tener la forma nombre@dominio.com.';
    if ((f.whatsapp || '').replace(/\D/g, '').length < 8) mal.whatsapp = 'Escribe el número completo, con el código del país.';
    return mal;
  }

  root.addEventListener('submit', (e) => {
    if (e.target.id !== 'dqForm') return;
    e.preventDefault();
    const form = e.target, f = st.f, a = st.a;
    ['nombre', 'empresa', 'email', 'whatsapp', 'enlace'].forEach((n) => { f[n] = (form.elements[n].value || '').trim(); });
    const mal = revisa(f);
    let primero = null;
    ['nombre', 'email', 'whatsapp'].forEach((n) => {
      const inp = form.elements[n], er = root.querySelector('#dqe_' + n);
      if (mal[n]) {
        inp.setAttribute('aria-invalid', 'true'); inp.setAttribute('aria-describedby', 'dqe_' + n);
        er.textContent = mal[n]; er.hidden = false;
        if (!primero) primero = inp;
      } else { inp.removeAttribute('aria-invalid'); er.hidden = true; }
    });
    if (primero) { primero.focus(); return; }

    const btn = root.querySelector('#dqSend'), fail = root.querySelector('#dqFail');
    fail.hidden = true;
    btn.disabled = true; btn.textContent = 'Enviando…';
    const falla = (txt) => {
      fail.innerHTML = txt; fail.hidden = false;
      btn.disabled = false; btn.textContent = 'Enviar solicitud';
    };

    let ses = {};
    try { ses = JSON.parse(lsGet('rea-ses')) || {}; } catch (er) { /* sin sesión */ }
    const body = new URLSearchParams({
      tipo: a.tipo || '', pais: a.pais || '', pais_otro: a.pais_otro || '', provincia: a.provincia || '',
      vende: a.vende || '', canales: (a.canales || []).join(','), pedido: a.pedido || '', cuando: a.cuando || '',
      nombre: f.nombre, empresa: f.empresa, email: f.email, whatsapp: f.whatsapp, enlace: f.enlace,
      sitio: form.elements.sitio.value || '',
      src: ses.src || '', campaign: ses.campaign || '',
    });

    if (!ENDPOINT) {
      // Vista previa en local: no hay servidor al que enviar.
      if (local) { console.info('[distribuidores] envío simulado', Object.fromEntries(body)); return setTimeout(() => listo(f.email), 500); }
      return falla('No se pudo enviar desde esta dirección.');
    }
    fetch(ENDPOINT, { method: 'POST', body: body })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ s: r.status, j: j })))
      .then(({ s, j }) => {
        if (j && j.ok) return listo(f.email);
        if (s === 429) return falla('Recibimos varios intentos seguidos desde tu conexión. Espera unos minutos y vuelve a enviar.');
        if (s === 422 && j.campo && form.elements[j.campo]) {
          form.elements[j.campo].focus();
          return falla('Revisa este dato y vuelve a enviar: ' + esc({ nombre: 'nombre', email: 'correo', whatsapp: 'WhatsApp' }[j.campo] || j.campo) + '.');
        }
        if (s === 422) { st.i = 0; guarda(); return falla('Falta una respuesta de las preguntas anteriores. <button type="button" class="dq-back" data-back>Revisarlas</button>'); }
        falla('No se pudo enviar. Vuelve a intentarlo o escríbenos a <a href="mailto:sales@codexresearchlab.com" style="text-decoration:underline">sales@codexresearchlab.com</a>.');
      })
      .catch(() => falla('No hay conexión con el servidor. Vuelve a intentarlo o escríbenos a <a href="mailto:sales@codexresearchlab.com" style="text-decoration:underline">sales@codexresearchlab.com</a>.'));
  });

  // Si volvió con respuestas guardadas pero sin las anteriores, se empieza donde falta.
  for (let j = 0; j < st.i; j++) {
    const k = PASOS[j].k, v = st.a[k];
    if (!v || (Array.isArray(v) && !v.length) || (k === 'pais' && v !== 'otro' && !st.a.provincia)) { st.i = j; break; }
  }
  if (st.a.tipo === 'personal') { delete st.a.tipo; st.i = 0; }
  pinta(false);

  // Videos de los viales: ~660 KB cada uno. No se piden hasta que entran en
  // pantalla y se pausan al salir. Con «reducir movimiento» queda el póster.
  // Arrancan uno tras otro (350 ms): los tres a la vez daban un tirón al
  // desplazar, porque el navegador abre tres decodificadores en el mismo cuadro.
  const vids = Array.from(document.querySelectorAll('.dist-shots video'));
  const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (vids.length && !quieto) {
    const aLaVista = new Set();
    const espera = new Map();
    const toca = (v) => {
      const pr = v.play();
      if (pr && pr.catch) pr.catch(() => { /* ahorro de datos o batería: se queda el póster */ });
    };
    const arranca = (v) => {
      if (v.src) { if (v.paused) toca(v); return; }
      if (espera.has(v)) return;
      espera.set(v, setTimeout(() => {
        espera.delete(v);
        if (!aLaVista.has(v)) return;
        v.src = v.dataset.src;
        toca(v);
      }, vids.indexOf(v) * 350));
    };
    if ('IntersectionObserver' in window) {
      const vio = new IntersectionObserver((es) => {
        es.forEach((e) => {
          const v = e.target;
          if (e.isIntersecting) { aLaVista.add(v); arranca(v); }
          else { aLaVista.delete(v); if (!v.paused) v.pause(); }
        });
      }, { threshold: 0.25 });
      vids.forEach((v) => vio.observe(v));
    }
    // Si el navegador frena la reproducción automática (modo de bajo consumo en
    // iPhone, ahorro de datos), el primer toque o desplazamiento la arranca.
    const empuja = () => {
      vids.forEach((v) => {
        const r = v.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        // Con observador, manda él: así el que se va de pantalla siempre se pausa.
        if ('IntersectionObserver' in window && !aLaVista.has(v)) return;
        aLaVista.add(v);
        arranca(v);
      });
    };
    ['touchstart', 'pointerdown', 'scroll'].forEach((ev) => window.addEventListener(ev, empuja, { passive: true }));
  }

  // Botón fijo (móvil): visible sólo mientras el formulario está fuera de la pantalla.
  const bar = document.getElementById('distBar');
  if (bar && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      bar.hidden = es[0].isIntersecting;
      // La cabecera saca su botón (escritorio) con la misma señal.
      document.body.classList.toggle('form-fuera', !es[0].isIntersecting);
    }, { threshold: 0.05 }).observe(root);
  }

  // Cabecera: transparente arriba, con fondo en cuanto se baja.
  const top = document.getElementById('distTop');
  if (top) {
    const pega = () => top.classList.toggle('is-stuck', window.scrollY > 8);
    window.addEventListener('scroll', pega, { passive: true });
    pega();
  }
})();
