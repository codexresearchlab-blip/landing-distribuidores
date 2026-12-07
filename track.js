/* Registro de pasos de la visita: copia del bloque REATrack de la tienda
   (ecommerce-template/cart.js). Si allá cambia, cambiar aquí. Nunca manda lo
   que la persona escribe. ?notrack=1 lo apaga en este navegador. */
(function () {
  const PROD = 'https://hooks.codexresearchlab.com/funnel.php';
  const SES_KEY = 'rea-ses', VID_KEY = 'rea-vid', OFF_KEY = 'rea-notrack';
  const SES_MIN = 30;   // minutos sin actividad para dar la visita por terminada
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } };
  const host = location.hostname;
  const local = host === 'localhost' || host === '127.0.0.1';
  const qs = new URLSearchParams(location.search);

  if (qs.has('notrack')) {
    if (qs.get('notrack') === '0') { try { localStorage.removeItem(OFF_KEY); } catch (e) { /* idem */ } }
    else set(OFF_KEY, '1');
  }
  const endpoint = /(^|\.)codexresearchlab\.com$/.test(host) ? PROD : (local ? (get('rea-funnel-url') || '') : '');
  const off = !endpoint || get(OFF_KEY) === '1' || navigator.webdriver === true;

  const rnd = () => {
    const a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  };

  // De dónde viene: la etiqueta del anuncio si la trae; si no, el sitio que la mandó.
  function origin() {
    const fb = qs.get('fbclid'), gg = qs.get('gclid');
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { /* referrer raro */ }
    if (ref === host) ref = '';
    return {
      src: (qs.get('utm_source') || (fb ? 'meta' : gg ? 'google-ads' : '')).slice(0, 60),
      medium: (qs.get('utm_medium') || '').slice(0, 40),
      campaign: (qs.get('utm_campaign') || '').slice(0, 80),
      content: (qs.get('utm_content') || '').slice(0, 80),
      ref: ref.slice(0, 80),
      // Huella del clic: si llega otro distinto, es otra visita aunque no hayan pasado 30 min.
      k: [qs.get('utm_source'), qs.get('utm_campaign'), qs.get('utm_content'), (fb || gg || '').slice(-12)]
        .map((x) => x || '').join('|').replace(/^\|+$/, ''),
    };
  }

  let vid = get(VID_KEY);
  if (!/^[a-f0-9]{24}$/.test(vid || '')) { vid = rnd(); set(VID_KEY, vid); }

  function session() {
    let s = null;
    try { s = JSON.parse(get(SES_KEY)); } catch (e) { /* corrupto: se crea otra */ }
    const o = origin();
    const now = Date.now();
    const caduca = !s || !s.id || now - (s.t || 0) > SES_MIN * 60000;
    const otroClic = s && o.k && o.k !== s.k;
    if (caduca || otroClic) s = Object.assign({ id: rnd() }, o);
    s.t = now;
    set(SES_KEY, JSON.stringify(s));
    return s;
  }

  function step(name, d) {
    if (off) return;
    try {
      const s = session();
      const data = new URLSearchParams({
        step: name, sid: s.id, vid: vid, path: '/distribuidores/',   // la misma ruta que tenía en la tienda: el panel Embudo sigue la serie
        country: (window.REACountry && window.REACountry.code()) || '',
        lang: (document.documentElement.getAttribute('lang') || 'en').slice(0, 2),
        src: s.src || '', medium: s.medium || '', campaign: s.campaign || '', content: s.content || '', ref: s.ref || '',
      });
      if (d && d.slug) data.set('slug', d.slug);
      if (d && d.detail != null && d.detail !== '') data.set('detail', String(d.detail).slice(0, 120));
      if (d && typeof d.value === 'number' && isFinite(d.value)) data.set('value', d.value.toFixed(2));
      if (navigator.sendBeacon) navigator.sendBeacon(endpoint, data);
      else fetch(endpoint, { method: 'POST', body: data, keepalive: true, mode: 'no-cors' });
    } catch (e) { /* el registro nunca rompe la tienda */ }
  }

  window.REATrack = { step: step, off: off };
  step('page');

  // Irse a WhatsApp también es un paso: es por donde se sale quien no pide en el sitio.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com"]');
    if (a) step('wa_click');
  }, true);
})();
