/* =========================================================================
   ChequeaConmigo · main.js
   Un solo archivo para todas las páginas. Cada página declara
   <body data-page="landing | app | panel-familiar | panel-moderador">
   y aquí se inicializan solo los módulos que le corresponden.
   Sin módulos ES ni fetch: funciona también al abrir los archivos con doble clic.

   Índice
   1. Utilidades (DOM, almacenamiento, validaciones, anuncios)
   2. Voz: lectura en voz alta (speechSynthesis) y dictado
   3. Motor de verificación simulado (semáforo)
   4. Diálogos accesibles
   5. Landing (menú, scroll, login, tienda, simulador, alertas, FAQ)
   6. App móvil del Adulto Mayor
   7. Panel del Familiar de confianza
   8. Panel del Moderador
   9. Arranque
   ========================================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     1. UTILIDADES
     --------------------------------------------------------------------- */
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.prototype.slice.call((ctx || document).querySelectorAll(sel));

  const menosMovimiento = () =>
    !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /** localStorage con try/catch: si está bloqueado, la página sigue funcionando. */
  const store = {
    get(clave, porDefecto) {
      try {
        const valor = window.localStorage.getItem(clave);
        return valor ? JSON.parse(valor) : porDefecto;
      } catch (e) {
        return porDefecto;
      }
    },
    set(clave, valor) {
      try {
        window.localStorage.setItem(clave, JSON.stringify(valor));
        return true;
      } catch (e) {
        return false;
      }
    }
  };

  /** Sesión simulada de Familiar / Moderador (sessionStorage). */
  const sesion = {
    get() {
      try { return JSON.parse(window.sessionStorage.getItem('cc_session')); } catch (e) { return null; }
    },
    set(datos) {
      try { window.sessionStorage.setItem('cc_session', JSON.stringify(datos)); } catch (e) { /* sin almacenamiento */ }
    },
    clear() {
      try { window.sessionStorage.removeItem('cc_session'); } catch (e) { /* sin almacenamiento */ }
    }
  };

  /** Crea un elemento con atributos e hijos (siempre con textContent: sin riesgo de inyección). */
  function crear(tag, attrs, hijos) {
    const el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') el.textContent = v;
        else if (k === 'class') el.className = v;
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    (hijos || []).forEach((h) => {
      if (h === null || h === undefined) return;
      el.append(h.nodeType ? h : document.createTextNode(String(h)));
    });
    return el;
  }

  /** Glifo de Material Symbols, siempre oculto a lectores de pantalla (va con texto al lado). */
  function icono(nombre, clase) {
    return crear('span', {
      class: 'material-symbols-outlined' + (clase ? ' ' + clase : ''),
      'aria-hidden': 'true',
      text: nombre
    });
  }

  /** Anuncia un mensaje en una región role="status" (vacía y vuelve a escribir para que se repita). */
  function anunciar(el, mensaje) {
    if (!el) return;
    el.textContent = '';
    window.setTimeout(() => { el.textContent = mensaje || ''; }, 60);
  }

  /** Marca un campo como válido / inválido con aria-invalid y un mensaje de texto. */
  function marcarCampo(input, errorEl, mensaje) {
    if (input) input.setAttribute('aria-invalid', mensaje ? 'true' : 'false');
    if (errorEl) {
      errorEl.replaceChildren();
      if (mensaje) errorEl.append(icono('error'), crear('span', { text: mensaje }));
    }
    return !mensaje;
  }

  const normalizar = (texto) =>
    String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function limpiarTelefono(valor) {
    let d = String(valor || '').replace(/\D/g, '');
    if (d.length === 11 && d.indexOf('51') === 0) d = d.slice(2);
    return d;
  }

  const validarTelefono = (valor) => /^9\d{8}$/.test(limpiarTelefono(valor));
  const validarCorreo = (valor) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(valor || '').trim());
  const validarCorreoOTelefono = (valor) => validarCorreo(valor) || validarTelefono(valor);

  const formatearTelefono = (d) => { const n = limpiarTelefono(d); return n.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3'); };
  const formatearNumero = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const iniciales = (nombre) => String(nombre || '').trim().split(/\s+/).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('');
  const primerNombre = (nombre) => String(nombre || '').trim().split(/\s+/)[0] || '';

  function fechaLarga(iso) {
    try {
      return new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return iso;
    }
  }

  function horaActual() {
    try {
      return new Date().toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  /** Avanza una barra de progreso lineal (sin parpadeos) y llama a fin() al terminar. */
  function animarProgreso(barra, relleno, duracion, fin) {
    const pasos = 15;
    let paso = 0;
    relleno.style.width = '0%';
    barra.setAttribute('aria-valuenow', '0');
    const id = window.setInterval(() => {
      paso += 1;
      const pct = Math.round((paso / pasos) * 100);
      relleno.style.width = pct + '%';
      barra.setAttribute('aria-valuenow', String(pct));
      if (paso >= pasos) {
        window.clearInterval(id);
        window.setTimeout(fin, 150);
      }
    }, duracion / pasos);
  }

  /** Si la fuente de íconos no carga (sin internet) se ocultan los glifos y queda el texto. */
  function initIconos() {
    const raiz = document.documentElement;
    if (!document.fonts || typeof document.fonts.load !== 'function') return;
    document.fonts.load('24px "Material Symbols Outlined"')
      .then((caras) => { if (!caras.length) raiz.classList.add('no-icon-font'); })
      .catch(() => raiz.classList.add('no-icon-font'));
  }

  /* ---------------------------------------------------------------------
     2. VOZ: LECTURA EN VOZ ALTA Y DICTADO
     --------------------------------------------------------------------- */
  const Voz = {
    soportada: 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function',
    _alDetener: null,

    elegirVoz() {
      if (!this.soportada) return null;
      const voces = window.speechSynthesis.getVoices() || [];
      return voces.find((v) => /^es[-_]PE/i.test(v.lang)) ||
        voces.find((v) => /^es[-_](419|US|MX|CO|AR|CL)/i.test(v.lang)) ||
        voces.find((v) => /^es/i.test(v.lang)) || null;
    },

    hablar(texto, opciones) {
      const op = opciones || {};
      if (!this.soportada) {
        anunciar(op.estado, 'Tu navegador no puede leer en voz alta. Puedes leer el texto en pantalla.');
        return false;
      }
      try {
        this.detener();
        const frase = new window.SpeechSynthesisUtterance(texto);
        frase.lang = 'es-PE';
        frase.rate = 0.9;
        const voz = this.elegirVoz();
        if (voz) { frase.voice = voz; frase.lang = voz.lang; }
        this._alDetener = op.alTerminar || null;
        const terminar = () => {
          if (this._alDetener) { const f = this._alDetener; this._alDetener = null; f(); }
        };
        frase.onend = terminar;
        frase.onerror = terminar;
        window.speechSynthesis.speak(frase);
        if (op.estado) anunciar(op.estado, 'Leyendo en voz alta…');
        return true;
      } catch (e) {
        anunciar(op.estado, 'No pudimos leer en voz alta. Puedes leer el texto en pantalla.');
        return false;
      }
    },

    detener() {
      if (this.soportada) {
        try { window.speechSynthesis.cancel(); } catch (e) { /* nada que detener */ }
      }
      if (this._alDetener) { const f = this._alDetener; this._alDetener = null; f(); }
    }
  };

  if (Voz.soportada && typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => Voz.elegirVoz());
  }

  /** Botón "Escuchar": lee el texto o, si ya está leyendo, se detiene. */
  function alternarLectura(boton, etiqueta, texto, estado) {
    if (boton.dataset.leyendo === 'true') {
      Voz.detener();
      anunciar(estado, 'Lectura detenida.');
      return;
    }
    if (!boton.dataset.textoOriginal) boton.dataset.textoOriginal = etiqueta.textContent;
    const restaurar = () => {
      boton.dataset.leyendo = 'false';
      etiqueta.textContent = boton.dataset.textoOriginal;
    };
    if (Voz.hablar(texto, { estado: estado, alTerminar: restaurar })) {
      boton.dataset.leyendo = 'true';
      etiqueta.textContent = 'Detener lectura';
    }
  }

  /**
   * Dictado por voz. Usa el reconocimiento real del navegador cuando existe y la
   * página está en un contexto seguro (https / localhost); si no, simula una
   * transcripción de ejemplo para que la demostración funcione siempre.
   */
  function iniciarDictado(cfg) {
    const boton = cfg.boton;
    if (!boton) return;
    const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;
    let activo = false;
    let rec = null;
    let timer = null;
    let vigia = null;
    let transcrito = '';

    function setActivo(valor) {
      activo = valor;
      boton.setAttribute('aria-pressed', String(valor));
      if (cfg.etiqueta) cfg.etiqueta.textContent = valor ? cfg.textoEscuchando : cfg.textoOriginal;
    }

    function terminar() {
      if (!activo) return;
      window.clearInterval(timer);
      window.clearTimeout(vigia);
      timer = null;
      if (rec) { try { rec.stop(); } catch (e) { /* ya detenido */ } rec = null; }
      setActivo(false);
      anunciar(cfg.estado, transcrito ? 'Listo. Revisa el texto de tu duda.' : 'No escuchamos nada. Inténtalo otra vez.');
      if (cfg.alTerminar) cfg.alTerminar(transcrito);
    }

    function simular(aviso) {
      const palabras = cfg.simulado.split(' ');
      let i = 0;
      transcrito = '';
      anunciar(cfg.estado, aviso || 'Te escuchamos… (simulación de voz)');
      const rapido = menosMovimiento();
      timer = window.setInterval(() => {
        i = rapido ? palabras.length : i + 1;
        transcrito = palabras.slice(0, i).join(' ');
        cfg.destino.value = transcrito;
        if (i >= palabras.length) terminar();
      }, rapido ? 900 : 140);
    }

    boton.addEventListener('click', () => {
      if (activo) {
        if (timer) { transcrito = cfg.simulado; cfg.destino.value = transcrito; }
        terminar();
        return;
      }
      Voz.detener();
      setActivo(true);
      const puedeReal = Reconocimiento && window.isSecureContext && window.location.protocol !== 'file:';
      if (!puedeReal) { simular(); return; }
      try {
        rec = new Reconocimiento();
        rec.lang = 'es-PE';
        rec.interimResults = true;
        rec.continuous = false;
        rec.onresult = (ev) => {
          window.clearTimeout(vigia);
          transcrito = Array.prototype.map.call(ev.results, (r) => r[0].transcript).join(' ').trim();
          cfg.destino.value = transcrito;
        };
        rec.onerror = () => {
          if (!activo || timer) return;
          rec = null;
          simular('No pudimos usar el micrófono. Te mostramos un ejemplo de consulta por voz.');
        };
        rec.onend = () => { if (activo && !timer) terminar(); };
        rec.start();
        anunciar(cfg.estado, 'Te escuchamos. Habla con calma.');
        // Si en 7 s no llega voz (sin micrófono o sin permiso), seguimos con la simulación.
        vigia = window.setTimeout(() => {
          if (!activo || transcrito || timer) return;
          const r = rec;
          rec = null;
          if (r) { try { r.abort(); } catch (e) { /* ya detenido */ } }
          simular('No escuchamos tu voz. Te mostramos un ejemplo de consulta por voz.');
        }, 7000);
      } catch (e) {
        rec = null;
        simular();
      }
    });
  }

  /* ---------------------------------------------------------------------
     3. MOTOR DE VERIFICACIÓN SIMULADO (SEMÁFORO)
     Reglas sencillas y explicables: dominios que imitan entidades oficiales,
     pedidos de dinero o claves, urgencia, premios, "familiar en apuros" y
     cotejo con dominios oficiales (gob.pe). HU-017, HU-018, HU-019.
     --------------------------------------------------------------------- */
  const EJEMPLOS = {
    bono: '¡Felicidades! Eres beneficiario del Bono Familiar de S/ 760. Cóbralo HOY ingresando tus datos y la clave de tu tarjeta en bono-familiar-gob.pe.cobro-seguro.com',
    paquete: 'SERPOST: Tu paquete está retenido en aduanas. Paga S/ 2.00 en las próximas 24 horas o será devuelto: serpost-entregas.info/pago',
    gob: 'Gobierno del Perú: consulta si te corresponde un subsidio solo en la web oficial www.gob.pe/bonos con tu DNI. Nunca te pediremos claves ni pagos.'
  };

  const OFICIALES = ['gob.pe', 'serpost.com.pe', 'bn.com.pe', 'sedapal.com.pe'];
  const IMITA_ENTIDAD = /(gob|bono|serpost|banco|bcp|bbva|interbank|nacion|yape|sunat|reniec|essalud|minsa|sedapal)/;
  const TITULOS = { peligro: 'CUIDADO: ES UNA ESTAFA', dudoso: 'DUDOSO: MEJOR CONFIRMA', seguro: 'PARECE SEGURO' };
  const ICONO_NIVEL = { peligro: 'dangerous', dudoso: 'warning', seguro: 'verified' };

  const RE_ENLACE = /(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,})(?:\/\S*)?/gi;

  function extraerDominios(texto) {
    const re = new RegExp(RE_ENLACE.source, 'gi');
    const encontrados = [];
    let m = re.exec(texto);
    while (m) {
      encontrados.push(m[1].toLowerCase());
      m = re.exec(texto);
    }
    return encontrados;
  }

  const esOficial = (d) => OFICIALES.some((o) => d === o || d.slice(-(o.length + 1)) === '.' + o);

  function explicar(nivel, t, datos) {
    // Explicaciones cortas (2 líneas en escritorio, ≤ 160 caracteres) y sin tecnicismos. HU-007.
    if (nivel === 'peligro') {
      if (datos.familiar) return 'Tu familia no te pediría dinero así. Llama al número que ya conoces antes de hacer algo.';
      if (datos.banco) return 'Tu banco nunca pide claves ni códigos. Cuelga y llama tú al número de tu tarjeta.';
      if (/(paquete|envio|aduana|serpost)/.test(t)) return 'Ninguna empresa de envíos cobra S/ 2 por mensaje. Es una trampa para robar tu tarjeta.';
      if (/(bono|subsidio)/.test(t)) return 'El Estado nunca pide claves para un bono. El enlace es falso: no lo abras y bórralo.';
      return 'Te piden datos o dinero con trampas. No respondas y borra el mensaje.';
    }
    if (nivel === 'dudoso') return 'Hay señales raras. No compartas datos y confirma con tu familiar antes de responder.';
    if (datos.oficiales.length) return 'Es un aviso oficial de ' + datos.oficiales[0] + ' y no te pide dinero ni claves.';
    return 'No vemos señales de estafa. Si luego te piden dinero o claves, vuelve a consultarnos.';
  }

  /**
   * Analiza un texto y devuelve el veredicto semáforo.
   * @returns {{nivel:'peligro'|'dudoso'|'seguro', titulo:string, explicacion:string, motivos:string[], dominio:(string|null)}}
   */
  function analizarMensaje(texto) {
    const original = String(texto || '');
    // Las palabras clave se buscan en el texto SIN enlaces (p. ej. "gob.pe/bonos" no es una promesa de bono).
    const t = normalizar(original.replace(new RegExp(RE_ENLACE.source, 'gi'), ' '))
      .replace(/nunca (te )?(pediremos|solicitaremos|pedimos|pedira|pide)[^.!?]*/g, ' ');
    const dominios = extraerDominios(original);
    const falsos = dominios.filter((d) => !esOficial(d) && IMITA_ENTIDAD.test(d));
    const desconocidos = dominios.filter((d) => !esOficial(d) && !IMITA_ENTIDAD.test(d));
    const oficiales = dominios.filter(esOficial);

    const pideDatos = /(clave|contrasena|token|\bpin\b|cvv|codigo (que|de verificacion)|datos (de (tu|su) )?tarjeta|numero de (tu )?tarjeta|datos bancarios|(mis|tus|sus) datos|datos personales|deposit|transfer|yape|plin|\bpaga|\bpagar|s\/ ?\d|soles|dinero)/.test(t);
    const urgencia = /(urgente|urgencia|\bhoy\b|ahora mismo|de inmediato|inmediat|ultimo dia|ultimas horas|\d+ horas|se bloqueara|sera bloquead|suspendid|expira|caduca|devuelto)/.test(t);
    const premio = /(bono|premio|ganaste|gane |ganador|sorteo|felicidades|beneficiari|regalo|canasta)/.test(t);
    const familiar = /(abuelit|nieto|nieta|mama|papa|hijo|hija|\btio\b|sobrin).{0,80}(accidente|detenid|urgente|cambie de numero|numero nuevo|nuevo numero|ayuda)/.test(t);
    const banco = /(banco|bcp|interbank|bbva|scotiabank|tarjeta)/.test(t) && /(llam|movimiento|bloque)/.test(t);

    let puntos = 0;
    const motivos = [];
    if (falsos.length) {
      puntos += 3;
      motivos.push('El enlace se disfraza de entidad oficial, pero su dirección real es otra: ' + falsos[0] + '.');
    } else if (desconocidos.length) {
      puntos += 1;
      motivos.push('Incluye un enlace a una página que no es oficial: ' + desconocidos[0] + '.');
    }
    if (pideDatos) { puntos += 2; motivos.push('Te pide dinero, claves o datos personales. Las entidades serias nunca lo hacen por mensaje.'); }
    if (urgencia) { puntos += 1; motivos.push('Te apura para que actúes sin pensar (por ejemplo: “hoy”, “urgente”, “24 horas”).'); }
    if (premio) { puntos += 1; motivos.push('Promete un premio, bono o regalo que tú no pediste.'); }
    if (familiar) { puntos += 1; motivos.push('Alguien dice ser tu familiar y pide ayuda con prisa: es un engaño muy común.'); }
    if (banco) { puntos += 1; motivos.push('Dice ser tu banco. Los bancos nunca piden claves ni códigos por teléfono o mensaje.'); }
    if (oficiales.length && !falsos.length && !desconocidos.length) {
      puntos -= 2;
      motivos.push('El enlace pertenece a una web oficial (' + oficiales[0] + ').');
    }
    if (!motivos.length) motivos.push('No encontramos enlaces raros, pedidos de dinero ni mensajes de urgencia.');

    const nivel = puntos >= 3 ? 'peligro' : (puntos >= 1 ? 'dudoso' : 'seguro');
    return {
      nivel: nivel,
      titulo: TITULOS[nivel],
      explicacion: explicar(nivel, t, { familiar: familiar, banco: banco, oficiales: oficiales }),
      motivos: motivos,
      dominio: falsos[0] || desconocidos[0] || oficiales[0] || null
    };
  }

  /** Construye la Tarjeta de Semáforo (veredicto). HU-005, HU-007. */
  function crearTarjetaSemaforo(res, opciones) {
    const op = Object.assign({ nivelTitulo: 'h4', etiquetaIA: true, etiquetaTexto: 'Respondido con IA', conAudio: false, motivos: true, notaIA: true, estado: null }, opciones || {});
    const idTitulo = 'sem-' + Date.now();
    const tarjeta = crear('article', { class: 'semaforo semaforo--' + res.nivel, 'aria-labelledby': idTitulo });
    if (op.etiquetaIA) {
      tarjeta.append(crear('p', { class: 'semaforo__meta' }, [
        crear('span', { class: 'badge badge--info' }, [icono('smart_toy'), op.etiquetaTexto])
      ]));
    }
    tarjeta.append(
      crear('div', { class: 'semaforo__head' }, [
        icono(ICONO_NIVEL[res.nivel], 'semaforo__icon icon-fill'),
        crear(op.nivelTitulo, { class: 'semaforo__title', id: idTitulo, text: res.titulo })
      ]),
      crear('p', { class: 'semaforo__text', text: res.explicacion })
    );
    if (op.conAudio) {
      const etiqueta = crear('span', { text: 'Escuchar explicación en voz alta' });
      const boton = crear('button', { type: 'button', class: 'btn btn--primary' }, [icono('volume_up'), etiqueta]);
      boton.addEventListener('click', () => alternarLectura(boton, etiqueta, res.titulo + '. ' + res.explicacion, op.estado));
      tarjeta.append(crear('div', { class: 'btn-group' }, [boton]));
    }
    if (op.motivos && res.motivos.length) {
      tarjeta.append(crear('details', { class: 'reasons' }, [
        crear('summary', { text: '¿Por qué dice esto?' }),
        crear('ul', null, res.motivos.map((m) => crear('li', { text: m })))
      ]));
    }
    if (op.notaIA) {
      tarjeta.append(crear('p', { class: 'ai-note', text: 'La IA puede equivocarse. Si tienes dudas, consulta a tu familiar de confianza o a un moderador antes de actuar.' }));
    }
    return tarjeta;
  }

  /* ---------------------------------------------------------------------
     4. DIÁLOGOS ACCESIBLES (<dialog> nativo: foco atrapado y Escape)
     --------------------------------------------------------------------- */
  function abrirDialogo(dialogo, disparador) {
    if (!dialogo) return;
    dialogo._disparador = disparador || document.activeElement;
    dialogo.dispatchEvent(new Event('cc:abierto'));
    if (typeof dialogo.showModal === 'function') {
      if (!dialogo.open) dialogo.showModal();
    } else {
      dialogo.setAttribute('open', '');
    }
  }

  function cerrarDialogo(dialogo) {
    if (!dialogo) return;
    if (typeof dialogo.close === 'function') dialogo.close();
    else { dialogo.removeAttribute('open'); dialogo.dispatchEvent(new Event('close')); }
  }

  function prepararDialogos() {
    $$('dialog').forEach((dialogo) => {
      dialogo.addEventListener('click', (e) => { if (e.target === dialogo) cerrarDialogo(dialogo); });
      $$('[data-cerrar-dialogo]', dialogo).forEach((b) => b.addEventListener('click', () => cerrarDialogo(dialogo)));
      dialogo.addEventListener('close', () => {
        const t = dialogo._disparador;
        if (!t || !document.contains(t)) return;
        const visible = t.offsetParent !== null || t === document.activeElement;
        const destino = visible ? t : ($('#btn-menu') || document.body);
        if (destino && typeof destino.focus === 'function') destino.focus();
      });
    });
    $$('[data-abrir-dialogo]').forEach((b) => {
      b.addEventListener('click', () => abrirDialogo(document.getElementById(b.dataset.abrirDialogo), b));
    });
  }

  /* ---------------------------------------------------------------------
     5. LANDING
     --------------------------------------------------------------------- */
  function initMenu() {
    const boton = $('#btn-menu');
    const menu = $('#menu-principal');
    if (!boton || !menu) return;
    const glifo = $('.material-symbols-outlined', boton);
    const esMovil = window.matchMedia('(max-width: 1024px)');

    // El texto visible "Menú" se mantiene; el estado lo comunican aria-expanded y el ícono.
    function fijar(abierto) {
      menu.classList.toggle('is-open', abierto);
      boton.setAttribute('aria-expanded', String(abierto));
      glifo.textContent = abierto ? 'close' : 'menu';
    }

    boton.addEventListener('click', () => fijar(boton.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && boton.getAttribute('aria-expanded') === 'true' && !document.querySelector('dialog[open]')) {
        fijar(false);
        boton.focus();
      }
    });
    menu.addEventListener('click', (e) => {
      if (esMovil.matches && e.target.closest('a, button')) fijar(false);
    });
    const alCambiar = (e) => { if (!e.matches) fijar(false); };
    if (typeof esMovil.addEventListener === 'function') esMovil.addEventListener('change', alCambiar);
  }

  function initScrollSuave() {
    document.addEventListener('click', (e) => {
      const enlace = e.target.closest('a[href^="#"]');
      if (!enlace) return;
      const id = enlace.getAttribute('href').slice(1);
      const destino = id && document.getElementById(id);
      if (!destino) return;
      e.preventDefault();
      destino.scrollIntoView({ behavior: menosMovimiento() ? 'auto' : 'smooth', block: 'start' });
      if (!destino.hasAttribute('tabindex')) destino.setAttribute('tabindex', '-1');
      destino.focus({ preventScroll: true });
      if (window.history && window.history.pushState) window.history.pushState(null, '', '#' + id);
    });
  }

  function initNavActiva() {
    const enlaces = $$('.main-nav a[href^="#"]');
    if (!enlaces.length || !('IntersectionObserver' in window)) return;
    const porId = {};
    enlaces.forEach((a) => { porId[a.getAttribute('href').slice(1)] = a; });
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach((en) => {
        if (!en.isIntersecting) return;
        enlaces.forEach((a) => a.removeAttribute('aria-current'));
        const a = porId[en.target.id];
        if (a) a.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(porId).forEach((id) => { const s = document.getElementById(id); if (s) observador.observe(s); });
  }

  const DEMO = {
    familiar: { usuario: 'carlos.quispe@demo.pe', nombre: 'Carlos Quispe' },
    moderador: { usuario: 'ana.torres@demo.pe', nombre: 'Ana Torres' }
  };
  const CLAVE_DEMO = 'Demo2026';

  function initLogin() {
    const form = $('#form-login');
    if (!form) return;
    const usuario = $('#login-usuario');
    const clave = $('#login-clave');
    const estado = $('#login-status');
    const errUsuario = $('#login-usuario-error');
    const errClave = $('#login-clave-error');
    const errRol = $('#login-rol-error');
    const radios = $$('input[name="rol"]', form);
    const rolElegido = () => { const r = radios.find((x) => x.checked); return r ? r.value : ''; };

    function validarUsuario() {
      const v = usuario.value.trim();
      let m = '';
      if (!v) m = 'Escribe tu correo o tu número de celular.';
      else if (!validarCorreoOTelefono(v)) m = 'Revisa el dato: escribe un correo como nombre@correo.com o un celular de 9 dígitos que empiece con 9.';
      return marcarCampo(usuario, errUsuario, m);
    }
    function validarClave() {
      const v = clave.value;
      let m = '';
      if (!v) m = 'Escribe tu contraseña.';
      else if (v.length < 6) m = 'La contraseña debe tener al menos 6 caracteres.';
      return marcarCampo(clave, errClave, m);
    }
    function validarRol() {
      const ok = !!rolElegido();
      radios.forEach((r) => r.setAttribute('aria-invalid', String(!ok)));
      marcarCampo(null, errRol, ok ? '' : 'Elige si ingresas como familiar de confianza o como Moderador.');
      return ok;
    }

    // Validación en tiempo real: al salir del campo y, desde entonces, mientras se escribe.
    [[usuario, validarUsuario], [clave, validarClave]].forEach((par) => {
      const campo = par[0];
      const validar = par[1];
      campo.addEventListener('blur', () => { if (campo.value) { campo.dataset.tocado = 'true'; validar(); } });
      campo.addEventListener('input', () => { if (campo.dataset.tocado === 'true' || campo.getAttribute('aria-invalid') === 'true') validar(); });
    });
    radios.forEach((r) => r.addEventListener('change', () => { if (errRol.textContent) validarRol(); }));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const okRol = validarRol();
      const okUsuario = validarUsuario();
      const okClave = validarClave();
      if (!okRol || !okUsuario || !okClave) {
        const primero = !okRol ? radios[0] : (!okUsuario ? usuario : clave);
        primero.focus();
        anunciar(estado, 'Revisa los campos marcados en rojo.');
        return;
      }
      const rol = rolElegido();
      const valor = usuario.value.trim();
      const demo = Object.keys(DEMO).map((k) => DEMO[k]).find((d) => d.usuario === valor.toLowerCase());
      const nombre = demo ? demo.nombre : (validarCorreo(valor) ? valor.split('@')[0] : 'Usuario ' + formatearTelefono(valor));
      sesion.set({ rol: rol, usuario: valor, nombre: nombre });
      anunciar(estado, rol === 'familiar' ? 'Ingresando al Panel del Familiar de confianza…' : 'Ingresando al Panel del Moderador…');
      window.setTimeout(() => {
        window.location.href = rol === 'familiar' ? 'pages/panel-familiar.html' : 'pages/panel-moderador.html';
      }, 900);
    });

    $$('[data-demo]').forEach((b) => b.addEventListener('click', () => {
      const rol = b.dataset.demo;
      radios.forEach((r) => { r.checked = r.value === rol; });
      usuario.value = DEMO[rol].usuario;
      clave.value = CLAVE_DEMO;
      validarRol(); validarUsuario(); validarClave();
      $('button[type="submit"]', form).focus();
      anunciar(estado, 'Datos de demostración listos. Presiona Ingresar.');
    }));

    const verClave = $('#btn-ver-clave');
    verClave.addEventListener('click', () => {
      const mostrar = clave.type === 'password';
      clave.type = mostrar ? 'text' : 'password';
      verClave.setAttribute('aria-pressed', String(mostrar));
      $('.material-symbols-outlined', verClave).textContent = mostrar ? 'visibility_off' : 'visibility';
      $('span:last-child', verClave).textContent = mostrar ? 'Ocultar' : 'Mostrar';
    });

    // Los botones de los segmentos preseleccionan el rol.
    $$('[data-abrir-dialogo="dlg-login"][data-rol]').forEach((b) => b.addEventListener('click', () => {
      radios.forEach((r) => { r.checked = r.value === b.dataset.rol; });
    }));
  }

  function initTienda() {
    const dialogo = $('#dlg-store');
    if (!dialogo) return;
    const boton = $('#btn-instalar');
    const textoBoton = $('#btn-instalar-texto');
    const progreso = $('#install-progreso');
    const barra = $('#install-barra');
    const relleno = $('#install-relleno');
    const etiqueta = $('#install-label');
    const estado = $('#store-status');
    let timer = null;

    function reiniciar() {
      window.clearInterval(timer);
      timer = null;
      boton.removeAttribute('aria-disabled');
      textoBoton.textContent = 'Instalar gratis';
      progreso.hidden = true;
      relleno.style.width = '0%';
      barra.setAttribute('aria-valuenow', '0');
      etiqueta.textContent = 'Descargando… 0 %';
      estado.textContent = '';
    }

    dialogo.addEventListener('cc:abierto', reiniciar);

    boton.addEventListener('click', () => {
      if (timer || boton.getAttribute('aria-disabled') === 'true') return;
      boton.setAttribute('aria-disabled', 'true');
      textoBoton.textContent = 'Instalando…';
      progreso.hidden = false;
      anunciar(estado, 'Descarga iniciada.');
      let pct = 0;
      timer = window.setInterval(() => {
        pct = Math.min(100, pct + 5);
        relleno.style.width = pct + '%';
        barra.setAttribute('aria-valuenow', String(pct));
        etiqueta.textContent = pct < 100 ? 'Descargando… ' + pct + ' %' : 'Instalando…';
        if (pct >= 100) {
          window.clearInterval(timer);
          timer = null;
          // Como en un celular: al terminar la instalación se abre la app.
          textoBoton.textContent = 'Abriendo…';
          anunciar(estado, 'ChequeaConmigo se instaló. Abriendo la app…');
          window.setTimeout(() => { window.location.href = 'pages/app-adulto-mayor.html'; }, 900);
        }
      }, 120);
    });
  }

  function initSimulador() {
    const form = $('#form-verificador');
    if (!form) return;
    const area = $('#verif-texto');
    const error = $('#verif-error');
    const estado = $('#verif-status');
    const contenedor = $('#verif-resultado');

    function verificar() {
      const texto = area.value.trim();
      if (!texto) {
        marcarCampo(area, error, 'Escribe o pega el mensaje que quieres verificar.');
        area.focus();
        anunciar(estado, 'Falta el mensaje para verificar.');
        return;
      }
      marcarCampo(area, error, '');
      contenedor.setAttribute('aria-busy', 'true');
      contenedor.replaceChildren(crear('div', { class: 'result-placeholder' }, [
        icono('manage_search'),
        crear('p', { class: 'mb-0', text: 'Analizando el mensaje…' })
      ]));
      anunciar(estado, 'El Bot de IA está revisando tu consulta…');
      window.setTimeout(() => {
        const res = analizarMensaje(texto);
        const tarjeta = crearTarjetaSemaforo(res, { nivelTitulo: 'h4', conAudio: true, estado: estado, etiquetaTexto: 'Respondido por el Bot de IA' });
        contenedor.replaceChildren(tarjeta);
        contenedor.removeAttribute('aria-busy');
        anunciar(estado, 'Resultado: ' + res.titulo + '. ' + res.explicacion);
        tarjeta.scrollIntoView({ behavior: menosMovimiento() ? 'auto' : 'smooth', block: 'nearest' });
      }, menosMovimiento() ? 200 : 900);
    }

    $$('[data-ejemplo]', form).forEach((b) => b.addEventListener('click', () => {
      area.value = EJEMPLOS[b.dataset.ejemplo];
      verificar();
    }));
    form.addEventListener('submit', (e) => { e.preventDefault(); verificar(); });
    area.addEventListener('input', () => { if (area.getAttribute('aria-invalid') === 'true' && area.value.trim()) marcarCampo(area, error, ''); });

    const mic = $('#btn-voz-sim');
    iniciarDictado({
      boton: mic,
      etiqueta: $('.mic-web__label', mic),
      textoOriginal: 'Consultar por voz',
      textoEscuchando: 'Escuchando… toca para terminar',
      destino: area,
      estado: estado,
      simulado: 'Me llegó un mensaje que dice que gané un bono del Estado de 760 soles y me piden la clave de mi tarjeta para cobrarlo hoy'
    });
  }

  function crearAlertaPublicada(a) {
    const nivel = a.veredicto === 'VERDADERO' ? 'seguro' : (a.veredicto === 'ENGAÑOSO' ? 'dudoso' : 'peligro');
    const idDetalle = 'alerta-pub-' + a.id;
    const etiquetaExpandir = crear('span', { text: 'Ver explicación' });
    return crear('li', { 'data-tipo': a.tipo || 'estafa' }, [
      crear('article', { class: 'card alert-card alert-card--nueva' }, [
        crear('div', { class: 'alert-card__top' }, [
          crear('span', { class: 'badge badge--' + nivel }, [icono(ICONO_NIVEL[nivel]), a.veredicto]),
          crear('span', { class: 'badge badge--info' }, [icono('fiber_new'), 'Nuevo'])
        ]),
        crear('h3', { text: a.titulo }),
        crear('p', { text: a.conclusion }),
        crear('div', { class: 'alert-card__meta' }, [
          crear('span', { class: 'alert-card__seal' }, [icono('verified', 'icon-fill'), 'Verificado por moderadores']),
          crear('span', null, [icono('calendar_month'), crear('time', { datetime: a.fecha, text: fechaLarga(a.fecha) })]),
          crear('span', null, [icono('groups'), crear('span', null, [crear('strong', { 'data-familias': true, text: formatearNumero(a.familias || 1) }), ' familias protegidas'])])
        ]),
        crear('div', { class: 'alert-card__detail', id: idDetalle, hidden: true }, [crear('p', { text: a.explicacion })]),
        crear('div', { class: 'btn-group' }, [
          crear('button', { type: 'button', class: 'btn btn--secondary btn--sm', 'aria-expanded': 'false', 'aria-controls': idDetalle, 'data-expandir': true }, [icono('expand_more'), etiquetaExpandir]),
          crear('button', { type: 'button', class: 'btn btn--ghost btn--sm', 'data-util': true }, [icono('thumb_up'), crear('span', { text: 'Me sirvió' })])
        ])
      ])
    ]);
  }

  function initAlertas() {
    const lista = $('#lista-alertas');
    if (!lista) return;
    const estado = $('#alertas-status');

    store.get('cc_repo_alertas', []).forEach((a) => lista.prepend(crearAlertaPublicada(a)));

    lista.addEventListener('click', (e) => {
      const expandir = e.target.closest('[data-expandir]');
      if (expandir) {
        const detalle = document.getElementById(expandir.getAttribute('aria-controls'));
        const abierto = expandir.getAttribute('aria-expanded') === 'true';
        expandir.setAttribute('aria-expanded', String(!abierto));
        detalle.hidden = abierto;
        $('span:last-child', expandir).textContent = abierto ? 'Ver explicación' : 'Ocultar explicación';
        $('.material-symbols-outlined', expandir).textContent = abierto ? 'expand_more' : 'expand_less';
        return;
      }
      const util = e.target.closest('[data-util]');
      if (util && util.getAttribute('aria-disabled') !== 'true') {
        const contador = $('[data-familias]', util.closest('.alert-card'));
        const valor = parseInt(contador.textContent.replace(/\D/g, ''), 10) + 1;
        contador.textContent = formatearNumero(valor);
        util.setAttribute('aria-disabled', 'true');
        $('span:last-child', util).textContent = '¡Gracias!';
        anunciar(estado, 'Gracias. Ya son ' + formatearNumero(valor) + ' familias protegidas con esta alerta.');
      }
    });

    $$('[data-filtro-alertas]').forEach((b) => b.addEventListener('click', () => {
      const filtro = b.dataset.filtroAlertas;
      $$('[data-filtro-alertas]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      let visibles = 0;
      $$('#lista-alertas > li').forEach((li) => {
        li.hidden = filtro !== 'todas' && li.dataset.tipo !== filtro;
        if (!li.hidden) visibles += 1;
      });
      anunciar(estado, 'Mostrando ' + visibles + (visibles === 1 ? ' alerta.' : ' alertas.'));
    }));
  }

  function initFAQ() {
    $$('.faq-question').forEach((b) => b.addEventListener('click', () => {
      const abierto = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!abierto));
      document.getElementById(b.getAttribute('aria-controls')).hidden = abierto;
    }));
  }

  function initContadores() {
    const nums = $$('[data-contador]');
    if (!nums.length || menosMovimiento() || !('IntersectionObserver' in window)) return;
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach((en) => {
        if (!en.isIntersecting) return;
        observador.unobserve(en.target);
        const final = parseInt(en.target.dataset.contador, 10);
        const inicio = performance.now();
        const duracion = 1200;
        const paso = (ahora) => {
          const p = Math.min(1, (ahora - inicio) / duracion);
          en.target.textContent = formatearNumero(Math.round(final * (1 - Math.pow(1 - p, 3))));
          if (p < 1) window.requestAnimationFrame(paso);
        };
        window.requestAnimationFrame(paso);
      });
    }, { threshold: 0.6 });
    nums.forEach((n) => observador.observe(n));
  }

  function initLanding() {
    initMenu();
    initScrollSuave();
    initNavActiva();
    initLogin();
    initTienda();
    initSimulador();
    initAlertas();
    initFAQ();
    initContadores();
    initLecciones($('#aprender'), $('#aprender-web-status'));
    initEncuestaVista($('#aprender'));
  }

  /** "Comenzar encuesta": cambia la sección Aprender a una vista dedicada solo a la encuesta. */
  function initEncuestaVista(contexto) {
    if (!contexto) return;
    const temas = $('[data-encuesta-temas]', contexto);
    const vista = $('[data-encuesta-vista]', contexto);
    const abrir = $('[data-encuesta-abrir]', contexto);
    if (!temas || !vista || !abrir) return;
    const titulo = $('form h2, form h3', vista);

    function mostrarEncuesta(activa) {
      Voz.detener();
      temas.hidden = activa;
      vista.hidden = !activa;
      if (activa) {
        contexto.scrollIntoView({ behavior: menosMovimiento() ? 'auto' : 'smooth', block: 'start' });
        titulo.focus({ preventScroll: true });
      } else {
        abrir.focus();
      }
    }

    abrir.addEventListener('click', () => mostrarEncuesta(true));
    $$('[data-encuesta-volver]', vista).forEach((b) => b.addEventListener('click', () => mostrarEncuesta(false)));
  }

  /* ---------------------------------------------------------------------
     LECCIONES Y ENCUESTA (compartidos por la landing y la app)
     --------------------------------------------------------------------- */
  /** Tarjetas "Escuchar o leer": despliegan la lección y la leen en voz alta. */
  function initLecciones(contexto, estado) {
    if (!contexto) return;
    const botones = $$('[data-leccion]', contexto);
    function cerrar(b) {
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.getAttribute('aria-controls')).hidden = true;
      $('span:last-child', b).textContent = 'Escuchar o leer';
    }
    botones.forEach((b) => b.addEventListener('click', () => {
      if (b.getAttribute('aria-expanded') === 'true') { Voz.detener(); cerrar(b); return; }
      botones.filter((x) => x.getAttribute('aria-expanded') === 'true').forEach(cerrar);
      const detalle = document.getElementById(b.getAttribute('aria-controls'));
      detalle.hidden = false;
      b.setAttribute('aria-expanded', 'true');
      $('span:last-child', b).textContent = 'Ocultar y detener audio';
      const titulo = $('h2, h3', b.closest('.learn-card')).textContent;
      Voz.hablar(titulo + '. ' + $$('li', detalle).map((li) => li.textContent).join(' '), { estado: estado });
    }));
  }

  /** Encuesta corta de comprensión: valida, marca aciertos y explica cada respuesta. */
  function initCuestionarios() {
    $$('form[data-cuestionario]').forEach((form) => {
      const preguntas = $$('.quiz-q', form);
      const resultado = $('[data-resultado]', form);
      const reiniciar = $('[data-reiniciar]', form);

      function limpiar(q) {
        q.classList.remove('quiz-q--pendiente');
        $$('.option-card', q).forEach((o) => o.classList.remove('option-card--correcta', 'option-card--incorrecta'));
        $$('input', q).forEach((r) => r.removeAttribute('aria-invalid'));
        $('.quiz-feedback', q).replaceChildren();
      }

      preguntas.forEach((q) => $$('input', q).forEach((r) => r.addEventListener('change', () => {
        if (q.classList.contains('quiz-q--pendiente')) limpiar(q);
      })));

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        let aciertos = 0;
        let primeraPendiente = null;
        preguntas.forEach((q) => {
          limpiar(q);
          const elegida = $('input:checked', q);
          const fb = $('.quiz-feedback', q);
          if (!elegida) {
            q.classList.add('quiz-q--pendiente');
            $$('input', q).forEach((r) => r.setAttribute('aria-invalid', 'true'));
            fb.append(icono('error'), crear('span', { text: 'Elige una respuesta.' }));
            if (!primeraPendiente) primeraPendiente = $('input', q);
            return;
          }
          const correcta = elegida.value === q.dataset.correcta;
          if (correcta) aciertos += 1;
          elegida.closest('.option-card').classList.add(correcta ? 'option-card--correcta' : 'option-card--incorrecta');
          const ok = $('input[value="' + q.dataset.correcta + '"]', q).closest('.option-card');
          ok.classList.add('option-card--correcta');
          fb.classList.toggle('quiz-feedback--ok', correcta);
          fb.append(icono(correcta ? 'check_circle' : 'cancel'), crear('span', { text: (correcta ? '¡Correcto! ' : 'No es correcto. ') + q.dataset.explicacion }));
        });
        if (primeraPendiente) {
          primeraPendiente.focus();
          anunciar(resultado, 'Te falta responder alguna pregunta.');
          return;
        }
        reiniciar.hidden = false;
        const total = preguntas.length;
        anunciar(resultado, aciertos === total
          ? '¡Excelente! Acertaste ' + aciertos + ' de ' + total + '. Ya sabes reconocer estas estafas.'
          : 'Acertaste ' + aciertos + ' de ' + total + '. Revisa las explicaciones y vuelve a intentarlo.');
      });

      reiniciar.addEventListener('click', () => {
        form.reset();
        preguntas.forEach(limpiar);
        reiniciar.hidden = true;
        resultado.textContent = '';
        $('input', preguntas[0]).focus();
      });
    });
  }

  /* ---------------------------------------------------------------------
     NOTIFICACIONES ANALIZADAS EN EL CELULAR DE ERNA
     Fuente única de datos: la app las muestra en Reportes y el Panel del
     Familiar de confianza genera una Ficha Ejecutiva por cada no segura.
     --------------------------------------------------------------------- */
  const NOTIFICACIONES = [
    { id: 'n1', remitente: '+51 984 512 337', canal: 'WhatsApp', noAgregado: true, seguro: false, riesgo: 'financiero', fecha: 'Hoy, 10:24 a. m.',
      titulo: 'Pide dinero urgente por un “accidente”', amenaza: 'Familiar en apuros: pedido de dinero urgente por Yape.', dominio: 'wa-familia-ayuda.com',
      accion: 'Bloquear el número y llamar al nieto a su número de siempre.',
      mensaje: 'Hola abuelita, soy tu nieto, cambié de número. Tuve un accidente y necesito que me yapees S/ 300 urgente. Mira mi foto aquí: wa-familia-ayuda.com/nieto' },
    { id: 'n2', remitente: '+51 955 310 482', canal: 'SMS', noAgregado: true, seguro: false, riesgo: 'financiero', fecha: 'Hoy, 8:02 a. m.',
      titulo: 'Falso Bono Familiar de S/ 760', amenaza: 'Falso Bono Familiar: intento de robo de datos bancarios.', dominio: 'bono-familiar-gob.pe.cobro-seguro.com',
      nota: '“gob.pe” es un disfraz: la dirección real termina en cobro-seguro.com.', accion: 'Bloquear al remitente y avisar a Erna que no abra el enlace ni comparta su clave.',
      mensaje: EJEMPLOS.bono },
    { id: 'n3', remitente: 'Botica San José', canal: 'SMS', noAgregado: false, seguro: true, fecha: 'Ayer, 11:30 a. m.',
      titulo: 'Pedido listo para recoger', mensaje: 'Botica San José: su pedido de medicamentos está listo para recoger en tienda. Gracias por su preferencia.' },
    { id: 'n4', remitente: '+51 912 004 518', canal: 'WhatsApp', noAgregado: true, seguro: false, riesgo: 'medio', fecha: 'Ayer, 7:15 p. m.',
      titulo: 'Sorteo de una canasta navideña', amenaza: 'Sorteo sospechoso que pide datos personales.', accion: 'No responder ni enviar datos personales.',
      mensaje: '¡Hola! Fuiste elegida en el sorteo de una canasta navideña. Responde con tu nombre completo para reclamarla.' },
    { id: 'n5', remitente: '+51 937 228 901', canal: 'SMS', noAgregado: true, seguro: false, riesgo: 'financiero', fecha: 'Lun. 24 nov., 9:40 a. m.',
      titulo: 'Paquete retenido: pagar S/ 2', amenaza: 'Suplantación de empresa de envíos para robar datos de tarjeta.', dominio: 'serpost-entregas.info',
      accion: 'Bloquear al remitente. Serpost no cobra por mensaje.', mensaje: EJEMPLOS.paquete },
    { id: 'n6', remitente: 'Gobierno del Perú', canal: 'SMS', noAgregado: false, seguro: true, fecha: 'Lun. 24 nov., 8:15 a. m.',
      titulo: 'Comunicado oficial sobre subsidios', mensaje: EJEMPLOS.gob },
    { id: 'n7', remitente: '+51 976 445 120', canal: 'WhatsApp', noAgregado: true, seguro: false, riesgo: 'medio', fecha: 'Dom. 23 nov., 6:50 p. m.',
      titulo: 'Cadena: corte de agua en todo Lima', amenaza: 'Cadena falsa que pide reenviar a todos los contactos.', accion: 'No reenviar. Revisar solo los avisos oficiales de Sedapal.',
      mensaje: 'URGENTE: reenvía a todos tus contactos. Mañana cortan el agua en todo Lima por 48 horas.' }
  ];
  const RIESGO_TEXTO = { financiero: 'Riesgo financiero', medio: 'Riesgo medio / dudoso' };

  /* ---------------------------------------------------------------------
     6. APP MÓVIL DEL ADULTO MAYOR
     --------------------------------------------------------------------- */
  const HISTORIAL_INICIAL = [
    { id: 'h2', tipo: 'ia', nivel: 'peligro', titulo: 'Falso Bono Familiar de S/ 760', detalle: 'Respondido con IA', fecha: 'Ayer, 6:05 p. m.', mensaje: EJEMPLOS.bono },
    { id: 'h3', tipo: 'familiar', nivel: 'dudoso', titulo: 'Llamada del “banco” pidiendo un código', detalle: 'Enviado a Carlos', fecha: 'Ayer, 11:40 a. m.',
      mensaje: 'Me llamaron del banco diciendo que hay un movimiento raro y me pidieron el código que me llegó por mensaje.' },
    { id: 'h4', tipo: 'ia', nivel: 'seguro', titulo: 'Comunicado de gob.pe sobre subsidios', detalle: 'Respondido con IA', fecha: 'Lun. 24 nov.', mensaje: EJEMPLOS.gob },
    { id: 'h5', tipo: 'moderador', nivel: 'peligro', titulo: 'Video de un “médico” con una cura para la diabetes', fecha: 'Lun. 24 nov.',
      detalle: 'Un moderador respondió: es falso', respuesta: 'ES FALSO: el video fue manipulado y el producto no tiene registro sanitario. Consulta siempre con tu médico.',
      mensaje: 'Me enviaron un video de un doctor que vende una cura natural para la diabetes. ¿Es verdad?' },
    { id: 'h6', tipo: 'familiar', nivel: 'seguro', titulo: 'Mensaje de la botica sobre mi pedido', detalle: 'Carlos respondió: es seguro', fecha: 'Dom. 23 nov.',
      mensaje: 'Botica San José: su pedido de medicamentos está listo para recoger en tienda.' }
  ];

  const RAPIDAS = {
    bono: 'Me llegó un mensaje que dice que gané un bono y me piden mis datos para cobrarlo.',
    desconocido: 'Un número que no tengo guardado me escribió por WhatsApp diciendo que es mi nieto y que necesita dinero urgente.',
    dinero: 'Me llamaron diciendo que son del banco y me piden la clave de mi tarjeta.'
  };

  const ETIQUETA_TIPO = { ia: 'Con IA', familiar: 'Familiar de confianza', moderador: 'Moderador' };
  const TAB_DE = {
    'scr-inicio': 'scr-inicio', 'scr-consulta': 'scr-inicio', 'scr-analizando': 'scr-inicio', 'scr-resultado': 'scr-inicio',
    'scr-enviado': 'scr-inicio', 'scr-enviado-moderador': 'scr-inicio',
    'scr-reportes': 'scr-reportes', 'scr-hist-consultas': 'scr-reportes', 'scr-hist-notif': 'scr-reportes', 'scr-notificacion': 'scr-reportes',
    'scr-aprender': 'scr-aprender', 'scr-encuesta': 'scr-aprender', 'scr-perfil': 'scr-perfil', 'scr-config': 'scr-perfil'
  };
  const NIVEL_VEREDICTO = { FALSO: 'peligro', 'ENGAÑOSO': 'dudoso', VERDADERO: 'seguro' };

  function etiquetaNivel(item) {
    if (item.nivel === 'peligro') return 'PELIGROSA · ESTAFA';
    if (item.nivel === 'seguro') return 'SEGURA';
    return 'EN REVISIÓN';
  }

  function resumir(texto) {
    const t = String(texto || '').trim();
    return t.length > 48 ? t.slice(0, 47).trim() + '…' : (t || 'Consulta con captura');
  }

  /** Muestra el mensaje con los enlaces convertidos en texto no cliqueable. */
  function pintarMensajeSinEnlaces(el, texto) {
    el.replaceChildren();
    const re = /((?:https?:\/\/)?(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?)/gi;
    let ultimo = 0;
    let m = re.exec(texto);
    while (m) {
      el.append(texto.slice(ultimo, m.index));
      el.append(crear('span', { class: 'link-off' }, [m[0], crear('span', { class: 'sr-only', text: ' (enlace desactivado)' })]));
      ultimo = m.index + m[0].length;
      m = re.exec(texto);
    }
    el.append(texto.slice(ultimo));
  }

  function initApp() {
    const app = $('#app');
    if (!app) return;
    if (window.self !== window.top) document.documentElement.classList.add('en-iframe');

    const main = $('#app-main');
    const tabbar = $('#tabbar');
    const S = {
      ajustes: Object.assign({
        modoOscuro: false, tamano: 'normal', soloVoz: false, leerAuto: false, autoAnalizar: true,
        contactos: false, notificaciones: false, sesion: false, telefono: ''
      }, store.get('cc_app_settings', {})),
      familiar: Object.assign({ nombre: 'Carlos Quispe', telefono: '987654321' }, store.get('cc_app_familiar', {})),
      historial: (store.get('cc_historial_v3', null) || HISTORIAL_INICIAL.slice()).filter((i) => !!ETIQUETA_TIPO[i.tipo]),
      consulta: { adjunto: null, url: null, ultimoTexto: '' },
      resultado: null,
      notif: null,
      bloqueadas: store.get('cc_notif_bloqueadas', []),
      contextoBloqueo: 'resultado',
      filtro: 'todas'
    };

    const guardarAjustes = () => store.set('cc_app_settings', S.ajustes);
    const guardarHistorial = () => store.set('cc_historial_v3', S.historial.slice(0, 30));

    /* --- Ajustes visibles: modo oscuro, tamaño de letra y solo voz (HU-014) --- */
    function aplicarAjustes() {
      document.documentElement.setAttribute('data-font', S.ajustes.tamano);
      app.classList.toggle('dark-mode', !!S.ajustes.modoOscuro);
      document.body.classList.toggle('solo-voz', !!S.ajustes.soloVoz);
    }

    function pintarFamiliar() {
      $$('[data-familiar-nombre]').forEach((el) => { el.textContent = S.familiar.nombre; });
      $$('[data-familiar-nombre-corto]').forEach((el) => { el.textContent = primerNombre(S.familiar.nombre); });
      $$('[data-familiar-iniciales]').forEach((el) => { el.textContent = iniciales(S.familiar.nombre); });
      $$('[data-familiar-tel]').forEach((el) => { el.setAttribute('href', 'tel:+51' + limpiarTelefono(S.familiar.telefono)); });
    }

    /* --- Navegación entre pantallas --- */
    function mostrarPantalla(id, opciones) {
      const op = Object.assign({ enfocar: true }, opciones || {});
      const destino = document.getElementById(id);
      if (!destino) return;
      Voz.detener();
      $$('.screen', app).forEach((s) => { s.hidden = s !== destino; });
      tabbar.hidden = id === 'scr-login';
      $$('[data-tab]', tabbar).forEach((b) => {
        if (b.dataset.tab === TAB_DE[id]) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      main.scrollTop = 0;
      const titulo = $('h1', destino);
      document.title = (titulo ? titulo.textContent.trim() : 'App') + ' · ChequeaConmigo';
      if (id === 'scr-reportes') pintarResumenReportes();
      if (id === 'scr-hist-consultas') pintarHistorial();
      if (id === 'scr-hist-notif') pintarNotificaciones();
      if (id === 'scr-config') sincronizarConfig();
      if (op.enfocar && titulo) titulo.focus({ preventScroll: true });
    }

    app.addEventListener('click', (e) => {
      const ir = e.target.closest('[data-ir]');
      if (ir) { mostrarPantalla(ir.dataset.ir); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) mostrarPantalla(tab.dataset.tab);
    });

    /* --- 1. Inicio de sesión y permisos --- */
    const formLogin = $('#form-app-login');
    const tel = $('#app-telefono');
    const telError = $('#app-telefono-error');
    const permisos = $('#permisos-card');
    const swContactos = $('#sw-contactos');
    const swNotif = $('#sw-notificaciones');

    function validarTelLogin() {
      const v = tel.value.trim();
      const m = !v ? 'Escribe tu número de celular.' : (validarTelefono(v) ? '' : 'Revisa tu número: deben ser 9 dígitos y empezar con 9.');
      return marcarCampo(tel, telError, m);
    }

    formLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validarTelLogin()) { tel.focus(); return; }
      S.ajustes.telefono = limpiarTelefono(tel.value);
      swContactos.checked = !!S.ajustes.contactos;
      swNotif.checked = !!S.ajustes.notificaciones;
      permisos.hidden = false;
      $('#t-permisos').focus();
      anunciar($('#permisos-status'), 'Número verificado. Ahora activa los permisos para protegerte.');
    });
    tel.addEventListener('input', () => { if (tel.getAttribute('aria-invalid') === 'true') validarTelLogin(); });

    $('#btn-activar').addEventListener('click', () => {
      S.ajustes.contactos = swContactos.checked;
      S.ajustes.notificaciones = swNotif.checked;
      S.ajustes.sesion = true;
      guardarAjustes();
      mostrarPantalla('scr-inicio');
      const faltan = [];
      if (!S.ajustes.contactos) faltan.push('tus contactos');
      if (!S.ajustes.notificaciones) faltan.push('las notificaciones');
      anunciar($('#mic-status'), faltan.length
        ? 'Protección activada. Sin acceso a ' + faltan.join(' ni a ') + ' la protección será parcial. Puedes cambiarlo en Configuraciones.'
        : 'Protección activada. Ya estás protegida.');
    });

    /* --- 2. Inicio: micrófono protagonista y consultas rápidas (HU-001, HU-003) --- */
    const areaConsulta = $('#consulta-texto');
    const errorConsulta = $('#consulta-error');
    const estadoConsulta = $('#consulta-status');

    iniciarDictado({
      boton: $('#btn-mic'),
      etiqueta: $('#mic-label'),
      textoOriginal: 'Toca el micrófono y cuenta tu duda',
      textoEscuchando: 'Te escucho… toca otra vez para terminar',
      destino: areaConsulta,
      estado: $('#mic-status'),
      simulado: 'Me llegó un mensaje que dice que gané un bono del Estado y me piden la clave de mi tarjeta',
      alTerminar: (texto) => {
        if (!texto) return;
        marcarCampo(areaConsulta, errorConsulta, '');
        mostrarPantalla('scr-consulta');
        anunciar(estadoConsulta, 'Escuchamos tu duda. Ahora elige cómo quieres resolverla.');
      }
    });

    $$('[data-rapida]').forEach((b) => b.addEventListener('click', () => {
      areaConsulta.value = RAPIDAS[b.dataset.rapida];
      marcarCampo(areaConsulta, errorConsulta, '');
      mostrarPantalla('scr-consulta');
      anunciar(estadoConsulta, 'Completamos tu duda. Puedes cambiarla o elegir cómo resolverla.');
    }));

    /* --- 3. Nueva consulta: dictado, adjuntos y 3 opciones: IA, familiar de confianza o moderador (HU-009) --- */
    iniciarDictado({
      boton: $('#btn-dictar'),
      etiqueta: $('#btn-dictar-texto'),
      textoOriginal: 'Dictar mi duda',
      textoEscuchando: 'Escuchando… toca para terminar',
      destino: areaConsulta,
      estado: estadoConsulta,
      simulado: 'Me escribió un número desconocido pidiendo que le preste dinero por Yape'
    });

    const archivo = $('#consulta-archivo');
    const vista = $('#adjunto-preview');
    const imagen = $('#adjunto-img');
    const EJEMPLO_IMG = '../assets/images/captura-ejemplo-mensaje.png';

    function liberarUrl() { if (S.consulta.url) { URL.revokeObjectURL(S.consulta.url); S.consulta.url = null; } }

    archivo.addEventListener('change', () => {
      const f = archivo.files && archivo.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) {
        archivo.value = '';
        anunciar(estadoConsulta, 'Elige una imagen: una foto o una captura de pantalla.');
        return;
      }
      liberarUrl();
      S.consulta.url = URL.createObjectURL(f);
      imagen.src = S.consulta.url;
      imagen.alt = 'Vista previa de tu captura: ' + f.name;
      vista.hidden = false;
      S.consulta.adjunto = 'propio';
      marcarCampo(areaConsulta, errorConsulta, '');
      anunciar(estadoConsulta, 'Captura adjuntada.');
    });

    $('#btn-adjunto-ejemplo').addEventListener('click', () => {
      liberarUrl();
      imagen.src = EJEMPLO_IMG;
      imagen.alt = 'Captura de ejemplo: mensaje de WhatsApp que ofrece un falso Bono Familiar y pide la clave de la tarjeta.';
      vista.hidden = false;
      S.consulta.adjunto = 'ejemplo';
      marcarCampo(areaConsulta, errorConsulta, '');
      anunciar(estadoConsulta, 'Adjuntamos una captura de ejemplo con un mensaje sospechoso.');
    });

    $('#btn-quitar-adjunto').addEventListener('click', () => {
      liberarUrl();
      vista.hidden = true;
      archivo.value = '';
      S.consulta.adjunto = null;
      anunciar(estadoConsulta, 'Quitamos el adjunto.');
      $('#btn-adjunto-ejemplo').focus();
    });

    function textoDeConsulta() {
      let t = areaConsulta.value.trim();
      if (S.consulta.adjunto === 'ejemplo') t = (t ? t + ' ' : '') + EJEMPLOS.bono;
      return t;
    }

    function validarConsulta() {
      const ok = !!(areaConsulta.value.trim() || S.consulta.adjunto);
      marcarCampo(areaConsulta, errorConsulta, ok ? '' : 'Cuéntanos tu duda: escríbela, díctala o adjunta una captura.');
      if (!ok) areaConsulta.focus();
      return ok;
    }
    areaConsulta.addEventListener('input', () => { if (areaConsulta.getAttribute('aria-invalid') === 'true' && areaConsulta.value.trim()) marcarCampo(areaConsulta, errorConsulta, ''); });

    function agregarHistorial(item) {
      item.id = 'h' + Date.now();
      item.fecha = 'Hoy, ' + horaActual();
      S.historial.unshift(item);
      guardarHistorial();
    }

    /* --- 4. Analizando con IA → Resultado semáforo (HU-005/006/007/015/017) --- */
    const RESULTADO_IMAGEN = {
      nivel: 'dudoso', titulo: TITULOS.dudoso,
      explicacion: 'No pudimos leer bien tu captura. Por precaución, envíala a tu familiar de confianza o a un moderador.',
      motivos: ['La imagen no tenía texto claro para revisar.'], dominio: null
    };

    function pintarResultado(res) {
      S.resultado = res;
      $('#resultado-contenedor').replaceChildren(crearTarjetaSemaforo(res, { nivelTitulo: 'h2', motivos: false, notaIA: false }));
      $('#resultado-motivos').replaceChildren.apply($('#resultado-motivos'), res.motivos.map((m) => crear('li', { text: m })));
      $('#btn-bloquear').hidden = res.nivel === 'seguro';
      $('#btn-deshacer-bloqueo').hidden = true;
      $('#resultado-status').textContent = '';
      const btnEscuchar = $('#btn-escuchar');
      btnEscuchar.dataset.leyendo = 'false';
      $('#btn-escuchar-texto').textContent = 'Escuchar explicación en voz alta';
    }

    function resolverConIA(texto, origenContacto) {
      S.consulta.ultimoTexto = texto;
      mostrarPantalla('scr-analizando');
      animarProgreso($('#analisis-barra'), $('#analisis-relleno'), 1500, () => {
        const res = (!texto && S.consulta.adjunto === 'propio') ? RESULTADO_IMAGEN : analizarMensaje(texto);
        pintarResultado(res);
        if (origenContacto) {
          origenContacto.nivel = res.nivel;
          origenContacto.detalle = 'Analizado con IA';
          guardarHistorial();
        } else {
          agregarHistorial({ tipo: 'ia', nivel: res.nivel, titulo: resumir(texto), detalle: 'Respondido con IA', mensaje: texto });
        }
        mostrarPantalla('scr-resultado');
        if (S.ajustes.leerAuto) alternarLectura($('#btn-escuchar'), $('#btn-escuchar-texto'), res.titulo + '. ' + res.explicacion, $('#resultado-status'));
      });
    }

    function enviarFamiliar(texto) {
      const consultas = store.get('cc_consultas', []);
      consultas.push({ id: Date.now(), texto: texto, fecha: new Date().toISOString(), estado: 'pendiente' });
      store.set('cc_consultas', consultas);
      $('#enviado-preview').textContent = texto;
      agregarHistorial({ tipo: 'familiar', nivel: 'dudoso', titulo: resumir(texto), detalle: 'Enviado a ' + primerNombre(S.familiar.nombre), mensaje: texto });
      mostrarPantalla('scr-enviado');
    }

    /* La consulta llega a la cola del Panel del Moderador (cc_consultas_moderador). */
    function enviarModerador(texto) {
      const id = Date.now();
      const consultas = store.get('cc_consultas_moderador', []);
      consultas.push({ id: id, texto: texto, fecha: new Date().toISOString(), estado: 'pendiente' });
      store.set('cc_consultas_moderador', consultas);
      const item = { tipo: 'moderador', nivel: 'dudoso', titulo: resumir(texto), detalle: 'Enviado a los moderadores', mensaje: texto, consultaId: id };
      agregarHistorial(item);
      mostrarEnviadoModerador(item);
    }

    function mostrarEnviadoModerador(item) {
      const estado = $('#enviado-mod-estado');
      const respondida = !!item.respuesta;
      estado.className = 'badge ' + (respondida ? 'badge--' + item.nivel : 'badge--dudoso');
      estado.replaceChildren(icono(respondida ? 'task_alt' : 'schedule'), crear('span', { text: respondida ? 'Respondido por un moderador' : 'Enviado · Esperando revisión' }));
      $('#t-enviado-moderador').textContent = respondida ? 'Un moderador respondió tu consulta' : 'Consulta enviada a un moderador';
      $('#enviado-mod-ayuda').textContent = respondida ? 'Lee su respuesta debajo de tu consulta.' : 'Un moderador voluntario la revisará y te responderá aquí, en Reportes.';
      $('#enviado-mod-preview').textContent = item.mensaje;
      $('#enviado-mod-respuesta').hidden = !respondida;
      $('#enviado-mod-respuesta-texto').textContent = item.respuesta || '';
      mostrarPantalla('scr-enviado-moderador');
    }

    /* Trae las respuestas que los moderadores publicaron desde su panel. */
    function sincronizarRespuestasModerador() {
      const respuestas = store.get('cc_consultas_moderador', []);
      let cambios = false;
      S.historial.forEach((i) => {
        if (i.tipo !== 'moderador' || !i.consultaId || i.respuesta) return;
        const r = respuestas.find((c) => c.id === i.consultaId);
        if (!r || r.estado !== 'respondida') return;
        i.nivel = NIVEL_VEREDICTO[r.veredicto] || 'dudoso';
        i.respuesta = r.conclusion + (r.explicacion ? ' ' + r.explicacion : '');
        i.detalle = 'Un moderador respondió';
        cambios = true;
      });
      if (cambios) guardarHistorial();
    }

    $('#btn-resolver-ia').addEventListener('click', () => { if (validarConsulta()) resolverConIA(textoDeConsulta(), null); });
    $('#btn-resolver-familiar').addEventListener('click', () => {
      if (validarConsulta()) enviarFamiliar(textoDeConsulta() || 'Te envié una captura de pantalla para que la revises.');
    });
    $('#btn-resolver-moderador').addEventListener('click', () => {
      if (validarConsulta()) enviarModerador(textoDeConsulta() || 'Envié una captura de pantalla para que la revisen.');
    });

    $('#btn-escuchar').addEventListener('click', () => {
      if (!S.resultado) return;
      alternarLectura($('#btn-escuchar'), $('#btn-escuchar-texto'), S.resultado.titulo + '. ' + S.resultado.explicacion, $('#resultado-status'));
    });
    $('#btn-dudas-familiar').addEventListener('click', () => enviarFamiliar(S.consulta.ultimoTexto || 'Te envié una consulta para que la revises.'));

    const dlgBloquear = $('#dlg-bloquear');
    $('#btn-bloquear').addEventListener('click', (e) => { S.contextoBloqueo = 'resultado'; abrirDialogo(dlgBloquear, e.currentTarget); });
    $('#btn-contacto-bloquear').addEventListener('click', (e) => {
      if (e.currentTarget.getAttribute('aria-disabled') === 'true') return;
      S.contextoBloqueo = 'contacto';
      abrirDialogo(dlgBloquear, e.currentTarget);
    });

    $('#btn-confirmar-bloqueo').addEventListener('click', () => {
      if (S.contextoBloqueo === 'resultado') {
        const deshacer = $('#btn-deshacer-bloqueo');
        $('#btn-bloquear').hidden = true;
        deshacer.hidden = false;
        dlgBloquear._disparador = deshacer;
        cerrarDialogo(dlgBloquear);
        anunciar($('#resultado-status'), 'Listo: borramos el mensaje y bloqueamos al remitente.');
      } else {
        const btn = $('#btn-contacto-bloquear');
        btn.setAttribute('aria-disabled', 'true');
        $('span:last-child', btn).textContent = 'Número bloqueado';
        cerrarDialogo(dlgBloquear);
        if (S.notif && S.bloqueadas.indexOf(S.notif.id) < 0) { S.bloqueadas.push(S.notif.id); store.set('cc_notif_bloqueadas', S.bloqueadas); }
        anunciar($('#contacto-status'), 'Número bloqueado. Ya no podrá escribirte.');
      }
    });

    $('#btn-deshacer-bloqueo').addEventListener('click', () => {
      $('#btn-deshacer-bloqueo').hidden = true;
      const bloquear = $('#btn-bloquear');
      bloquear.hidden = false;
      bloquear.focus();
      anunciar($('#resultado-status'), 'Deshicimos el bloqueo. El remitente puede volver a escribirte.');
    });

    /* --- 6. Reportes: dos bloques → historial de consultas / de notificaciones (HU-011, HU-020) --- */
    function pintarResumenReportes() {
      sincronizarRespuestasModerador();
      const n = S.historial.length;
      const noSeguras = NOTIFICACIONES.filter((x) => !x.seguro).length;
      $('#bloque-consultas-total').textContent = n + (n === 1 ? ' consulta guardada' : ' consultas guardadas');
      $('#bloque-notif-total').textContent = NOTIFICACIONES.length + ' notificaciones · ' + noSeguras + ' no seguras';
    }

    function pintarHistorial() {
      sincronizarRespuestasModerador();
      const lista = $('#hist-lista');
      const items = S.historial.filter((i) => S.filtro === 'todas' || i.tipo === S.filtro);
      lista.replaceChildren.apply(lista, items.map((i) => crear('li', null, [
        crear('button', { type: 'button', class: 'hist-item hist-item--' + i.nivel, 'data-hist': i.id }, [
          crear('span', null, [crear('span', { class: 'badge badge--' + i.nivel }, [icono(ICONO_NIVEL[i.nivel]), etiquetaNivel(i)])]),
          crear('span', { class: 'hist-item__title', text: i.titulo }),
          crear('span', { class: 'hist-item__meta', text: ETIQUETA_TIPO[i.tipo] + ' · ' + i.detalle + ' · ' + i.fecha })
        ])
      ])));
      $('#hist-vacio').hidden = items.length > 0;
    }

    $$('[data-filtro-hist]').forEach((b) => b.addEventListener('click', () => {
      S.filtro = b.dataset.filtroHist;
      $$('[data-filtro-hist]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      pintarHistorial();
      const n = $$('#hist-lista > li').length;
      anunciar($('#hist-status'), 'Mostrando ' + n + (n === 1 ? ' consulta.' : ' consultas.'));
    }));

    /* Historial de notificaciones analizadas en el celular: solo segura / no segura.
       Los filtros por nivel de riesgo son exclusivos del Panel del Familiar de confianza. */
    function etiquetasNotificacion(n, conDetalle) {
      const lista = [crear('span', { class: 'badge badge--' + (n.seguro ? 'seguro' : 'peligro') }, [
        icono(n.seguro ? 'verified' : 'dangerous'), n.seguro ? 'Notificación segura' : 'Notificación no segura'])];
      if (conDetalle && n.noAgregado) lista.push(crear('span', { class: 'badge badge--neutral' }, [icono('person_off'), 'Número no agregado']));
      return lista;
    }

    function pintarNotificaciones() {
      const lista = $('#notif-lista');
      lista.replaceChildren.apply(lista, NOTIFICACIONES.map((n) => {
        const meta = [n.canal, n.fecha];
        if (!n.seguro) meta.push('Aviso enviado a ' + primerNombre(S.familiar.nombre));
        if (S.bloqueadas.indexOf(n.id) >= 0) meta.push('Número bloqueado');
        return crear('li', null, [
          crear('button', { type: 'button', class: 'hist-item hist-item--' + (n.seguro ? 'seguro' : 'peligro'), 'data-notif': n.id }, [
            crear('span', { class: 'badge-line' }, etiquetasNotificacion(n)),
            crear('span', { class: 'hist-item__title', text: n.remitente + ' · ' + n.titulo }),
            crear('span', { class: 'hist-item__meta', text: meta.join(' · ') })
          ])
        ]);
      }));
    }

    function abrirNotificacion(n) {
      S.notif = n;
      $('#t-notificacion').textContent = n.seguro ? 'Notificación segura' : 'Notificación no segura';
      $('#notif-remitente').textContent = n.remitente + ' · ' + n.canal + ' · ' + n.fecha;
      $('#notif-etiquetas').replaceChildren.apply($('#notif-etiquetas'), etiquetasNotificacion(n, true));
      pintarMensajeSinEnlaces($('#notif-mensaje'), n.mensaje);
      const btn = $('#btn-contacto-bloquear');
      btn.hidden = n.seguro;
      const bloqueado = S.bloqueadas.indexOf(n.id) >= 0;
      if (bloqueado) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
      $('span:last-child', btn).textContent = bloqueado ? 'Número bloqueado' : 'Bloquear número';
      $('#contacto-status').textContent = '';
      mostrarPantalla('scr-notificacion');
    }

    $('#notif-lista').addEventListener('click', (e) => {
      const b = e.target.closest('[data-notif]');
      const n = b && NOTIFICACIONES.find((x) => x.id === b.dataset.notif);
      if (n) abrirNotificacion(n);
    });

    $('#hist-lista').addEventListener('click', (e) => {
      const boton = e.target.closest('[data-hist]');
      if (!boton) return;
      const item = S.historial.find((i) => i.id === boton.dataset.hist);
      if (!item) return;
      if (item.tipo === 'familiar') {
        $('#enviado-preview').textContent = item.mensaje;
        mostrarPantalla('scr-enviado');
        return;
      }
      if (item.tipo === 'moderador') { mostrarEnviadoModerador(item); return; }
      S.consulta.ultimoTexto = item.mensaje;
      pintarResultado(analizarMensaje(item.mensaje));
      mostrarPantalla('scr-resultado');
    });

    $('#btn-contacto-ia').addEventListener('click', () => { if (S.notif) resolverConIA(S.notif.mensaje, null); });
    $('#btn-contacto-familiar').addEventListener('click', () => { if (S.notif) enviarFamiliar(S.notif.mensaje); });

    /* --- 7. Aprender: tarjetas con lectura en voz alta --- */
    const estadoAprender = $('#aprender-status');
    function cerrarLeccion(b) {
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.getAttribute('aria-controls')).hidden = true;
      $('span:last-child', b).textContent = 'Escuchar o leer';
    }
    $$('[data-leccion]').forEach((b) => b.addEventListener('click', () => {
      const abierto = b.getAttribute('aria-expanded') === 'true';
      if (abierto) { Voz.detener(); cerrarLeccion(b); return; }
      $$('[data-leccion][aria-expanded="true"]').forEach(cerrarLeccion);
      const detalle = document.getElementById(b.getAttribute('aria-controls'));
      detalle.hidden = false;
      b.setAttribute('aria-expanded', 'true');
      $('span:last-child', b).textContent = 'Ocultar y detener audio';
      const titulo = $('h2', b.closest('.learn-card')).textContent;
      const texto = titulo + '. ' + $$('li', detalle).map((li) => li.textContent).join(' ');
      Voz.hablar(texto, { estado: estadoAprender });
    }));

    /* --- 8. Mi perfil y configuraciones --- */
    $('#btn-cerrar-sesion').addEventListener('click', () => {
      S.ajustes.sesion = false;
      guardarAjustes();
      formLogin.reset();
      marcarCampo(tel, telError, '');
      permisos.hidden = true;
      mostrarPantalla('scr-login');
    });

    function sincronizarConfig() {
      $('#cfg-auto-analizar').checked = !!S.ajustes.autoAnalizar;
      $('#cfg-solo-voz').checked = !!S.ajustes.soloVoz;
      $('#cfg-leer-auto').checked = !!S.ajustes.leerAuto;
      $('#cfg-modo-oscuro').checked = !!S.ajustes.modoOscuro;
      $$('input[name="cfg-tamano"]').forEach((r) => { r.checked = r.value === S.ajustes.tamano; });
    }

    // Vista previa inmediata; "Guardar cambios" los conserva para la próxima vez.
    $('#cfg-modo-oscuro').addEventListener('change', (e) => { S.ajustes.modoOscuro = e.target.checked; aplicarAjustes(); });
    $('#cfg-solo-voz').addEventListener('change', (e) => { S.ajustes.soloVoz = e.target.checked; aplicarAjustes(); });
    $('#cfg-leer-auto').addEventListener('change', (e) => { S.ajustes.leerAuto = e.target.checked; });
    $('#cfg-auto-analizar').addEventListener('change', (e) => { S.ajustes.autoAnalizar = e.target.checked; });
    $$('input[name="cfg-tamano"]').forEach((r) => r.addEventListener('change', () => {
      if (r.checked) { S.ajustes.tamano = r.value; aplicarAjustes(); }
    }));

    $('#btn-guardar-config').addEventListener('click', () => {
      const ok = guardarAjustes();
      anunciar($('#config-status'), ok ? '✓ Cambios guardados.' : 'Aplicamos los cambios, pero este navegador no permite guardarlos.');
    });

    const formFamiliar = $('#form-cfg-familiar');
    const cfgNombre = $('#cfg-familiar-nombre');
    const cfgTel = $('#cfg-familiar-telefono');
    formFamiliar.addEventListener('submit', (e) => {
      e.preventDefault();
      const nombre = cfgNombre.value.trim();
      const okNombre = marcarCampo(cfgNombre, $('#cfg-familiar-nombre-error'), nombre.length >= 3 ? '' : 'Escribe el nombre completo de tu familiar.');
      const okTel = marcarCampo(cfgTel, $('#cfg-familiar-telefono-error'), validarTelefono(cfgTel.value) ? '' : 'Revisa el celular: 9 dígitos que empiezan con 9.');
      if (!okNombre || !okTel) { (okNombre ? cfgTel : cfgNombre).focus(); return; }
      S.familiar = { nombre: nombre, telefono: limpiarTelefono(cfgTel.value) };
      store.set('cc_app_familiar', S.familiar);
      pintarFamiliar();
      formFamiliar.reset();
      anunciar($('#cfg-familiar-status'), 'Listo: ' + nombre + ' ahora es tu familiar de confianza.');
    });

    /* --- Arranque de la app --- */
    aplicarAjustes();
    pintarFamiliar();
    mostrarPantalla(S.ajustes.sesion ? 'scr-inicio' : 'scr-login', { enfocar: false });
    app.classList.remove('app-cargando');
  }

  /* ---------------------------------------------------------------------
     7. PANEL DEL FAMILIAR DE CONFIANZA
     --------------------------------------------------------------------- */
  function mostrarUsuarioSesion(porDefecto) {
    const s = sesion.get();
    const el = $('#panel-usuario');
    if (el) el.textContent = (s && s.nombre) || porDefecto;
  }

  function initCerrarSesion() {
    $$('[data-cerrar-sesion]').forEach((b) => b.addEventListener('click', () => {
      sesion.clear();
      window.location.href = '../index.html';
    }));
  }

  function initPanelFamiliar() {
    mostrarUsuarioSesion('Carlos Quispe');

    // Fichas Ejecutivas de Incidencia generadas por notificaciones no seguras (HU-025, 026, 029)
    const listaFichas = $('#lista-fichas');
    const validadas = store.get('cc_fichas_validadas', []);
    let filtroRiesgo = 'financiero';

    function crearFicha(n) {
      const ok = validadas.indexOf(n.id) >= 0;
      const idTitulo = 'ficha-' + n.id;
      const datos = [
        crear('dt', { text: 'Remitente' }),
        crear('dd', null, [n.remitente + ' (' + n.canal + ') ', n.noAgregado ? crear('span', { class: 'badge badge--dudoso', text: 'No agregado' }) : null]),
        crear('dt', { text: 'Tipo de amenaza' }), crear('dd', { text: n.amenaza })
      ];
      if (n.dominio) {
        datos.push(crear('dt', { text: 'Dominio real' }), crear('dd', null, [
          crear('span', { class: 'link-off', text: n.dominio }),
          crear('p', { class: 'field__hint dominio-nota', text: 'Enlace desactivado (no cliqueable). ' + (n.nota || '') })
        ]));
      }
      datos.push(crear('dt', { text: 'Acción sugerida' }), crear('dd', { text: n.accion }));
      return crear('li', null, [crear('article', { class: 'ficha' + (n.riesgo === 'medio' ? ' ficha--medio' : '') + (ok ? ' ficha--ok' : ''), 'aria-labelledby': idTitulo }, [
        crear('div', { class: 'ficha__head' }, [
          crear('h3', { id: idTitulo, text: 'Ficha Ejecutiva de Incidencia · ' + n.titulo }),
          crear('span', { class: 'badge ' + (ok ? 'badge--seguro' : 'badge--dudoso') }, [icono(ok ? 'verified_user' : 'pending'), ok ? '✓ Protegido con Éxito' : 'Pendiente de validación'])
        ]),
        crear('p', { class: 'muted', text: 'Notificación no segura detectada en el celular de Erna · ' + n.fecha + ' · ' + RIESGO_TEXTO[n.riesgo] + '.' }),
        crear('dl', { class: 'ficha-datos' }, datos),
        crear('div', { class: 'btn-group' }, [
          crear('button', { type: 'button', class: 'btn btn--lg ' + (ok ? 'btn--success' : 'btn--danger'), 'data-validar': n.id, 'aria-disabled': ok ? 'true' : null }, [
            icono(ok ? 'check_circle' : 'gpp_good'), ok ? '✓ Validación enviada con éxito' : 'Validar Bloqueo y Advertir']),
          crear('a', { class: 'btn btn--secondary btn--lg', href: 'tel:+51912345678' }, [icono('call'), 'Llamar a Erna ahora'])
        ])
      ])]);
    }

    function pintarFichas() {
      const fichas = NOTIFICACIONES.filter((n) => !n.seguro && n.riesgo === filtroRiesgo);
      listaFichas.replaceChildren.apply(listaFichas, fichas.map(crearFicha));
      $('#kpi-alertas').textContent = String(NOTIFICACIONES.filter((n) => !n.seguro && n.riesgo === 'financiero' && validadas.indexOf(n.id) < 0).length);
    }

    $$('[data-filtro-riesgo]').forEach((b) => b.addEventListener('click', () => {
      filtroRiesgo = b.dataset.filtroRiesgo;
      $$('[data-filtro-riesgo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      pintarFichas();
      const n = $$('#lista-fichas > li').length;
      anunciar($('#familiar-status'), 'Mostrando ' + n + (n === 1 ? ' ficha de ' : ' fichas de ') + RIESGO_TEXTO[filtroRiesgo].toLowerCase() + '.');
    }));

    listaFichas.addEventListener('click', (e) => {
      const b = e.target.closest('[data-validar]');
      if (!b || b.getAttribute('aria-disabled') === 'true') return;
      validadas.push(b.dataset.validar);
      store.set('cc_fichas_validadas', validadas);
      pintarFichas();
      const nuevo = $('[data-validar="' + b.dataset.validar + '"]');
      if (nuevo) nuevo.focus();
      anunciar($('#familiar-status'), 'Bloqueo validado. Erna recibió una advertencia en su celular y el remitente quedó bloqueado.');
    });
    pintarFichas();
    $('#main').classList.remove('js-cargando');

    // Consultas enviadas desde la app (HU-022)
    let demo = { id: 'demo', texto: 'Me llamaron del banco diciendo que hay un movimiento raro y me pidieron el código que me llegó por mensaje.', fecha: '2026-11-27T11:40:00', estado: 'pendiente' };
    const lista = $('#lista-consultas');
    const estadoConsultas = $('#consultas-status');
    const ESTADOS = {
      pendiente: ['badge--dudoso', 'schedule', 'Esperando tu respuesta'],
      segura: ['badge--seguro', 'verified', 'Respondiste: es seguro'],
      estafa: ['badge--peligro', 'dangerous', 'Respondiste: es estafa']
    };

    function pintarConsultas() {
      const guardadas = store.get('cc_consultas', []).slice().reverse();
      const todas = guardadas.concat([demo]);
      lista.replaceChildren.apply(lista, todas.map((c) => {
        const conf = ESTADOS[c.estado] || ESTADOS.pendiente;
        const hijos = [
          crear('div', { class: 'item-row__top' }, [
            crear('strong', { text: 'Consulta de Erna' }),
            crear('span', { class: 'badge ' + conf[0] }, [icono(conf[1]), conf[2]])
          ]),
          crear('p', { text: '“' + c.texto + '”' }),
          crear('p', { class: 'field__hint' }, [crear('time', { datetime: c.fecha, text: fechaLarga(c.fecha) })])
        ];
        if (c.estado === 'pendiente') {
          hijos.push(crear('div', { class: 'btn-group' }, [
            crear('button', { type: 'button', class: 'btn btn--secondary', 'data-responder': 'segura', 'data-id': String(c.id) }, [icono('verified'), 'Responder: es seguro']),
            crear('button', { type: 'button', class: 'btn btn--danger', 'data-responder': 'estafa', 'data-id': String(c.id) }, [icono('dangerous'), 'Responder: es estafa'])
          ]));
        }
        return crear('li', { class: 'item-row' }, hijos);
      }));
      $('#kpi-consultas').textContent = String(todas.filter((c) => c.estado === 'pendiente').length);
    }

    lista.addEventListener('click', (e) => {
      const b = e.target.closest('[data-responder]');
      if (!b) return;
      const nuevo = b.dataset.responder;
      if (b.dataset.id === 'demo') demo = Object.assign({}, demo, { estado: nuevo });
      else {
        const guardadas = store.get('cc_consultas', []);
        guardadas.forEach((c) => { if (String(c.id) === b.dataset.id) c.estado = nuevo; });
        store.set('cc_consultas', guardadas);
      }
      pintarConsultas();
      const titulo = $('#consultas-title');
      titulo.setAttribute('tabindex', '-1');
      titulo.focus();
      anunciar(estadoConsultas, nuevo === 'segura' ? 'Respuesta enviada a Erna: el mensaje es seguro.' : 'Respuesta enviada a Erna: es una estafa, que no responda.');
    });
    pintarConsultas();

    // Alerta espejo condicional
    $('#sw-espejo-medio').addEventListener('change', (e) => anunciar($('#espejo-status'), e.target.checked
      ? 'Ahora también recibirás avisos de mensajes dudosos.'
      : 'Solo recibirás alertas de riesgo financiero grave.'));

    // Contacto de rescate (HU-021)
    const form = $('#form-rescate');
    const nombre = $('#rescate-nombre');
    const telefono = $('#rescate-telefono');
    const relacion = $('#rescate-relacion');
    const listaRescate = $('#lista-rescate');

    const validadores = {
      nombre: () => marcarCampo(nombre, $('#rescate-nombre-error'), nombre.value.trim().length >= 3 ? '' : 'Escribe el nombre completo.'),
      telefono: () => {
        const v = telefono.value.trim();
        return marcarCampo(telefono, $('#rescate-telefono-error'), !v ? 'Escribe el número de celular.' : (validarTelefono(v) ? '' : 'Debe tener 9 dígitos y empezar con 9. Ejemplo: 987 654 321.'));
      },
      relacion: () => marcarCampo(relacion, $('#rescate-relacion-error'), relacion.value ? '' : 'Elige la relación con Erna.')
    };
    [[nombre, 'nombre'], [telefono, 'telefono']].forEach((par) => {
      par[0].addEventListener('blur', () => { if (par[0].value) { par[0].dataset.tocado = 'true'; validadores[par[1]](); } });
      par[0].addEventListener('input', () => { if (par[0].dataset.tocado === 'true' || par[0].getAttribute('aria-invalid') === 'true') validadores[par[1]](); });
    });
    relacion.addEventListener('change', validadores.relacion);

    function agregarRescate(c) {
      listaRescate.append(crear('li', { class: 'item-row' }, [
        crear('div', { class: 'item-row__top' }, [crear('strong', { text: c.nombre }), crear('span', { class: 'badge badge--seguro', text: 'Vinculado' })]),
        crear('p', { class: 'mb-0', text: formatearTelefono(c.telefono) + ' · ' + c.relacion })
      ]));
    }
    store.get('cc_rescate', []).forEach(agregarRescate);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const okN = validadores.nombre();
      const okT = validadores.telefono();
      const okR = validadores.relacion();
      if (!okN || !okT || !okR) {
        (!okN ? nombre : (!okT ? telefono : relacion)).focus();
        anunciar($('#rescate-status'), 'Revisa los campos marcados en rojo.');
        return;
      }
      const nuevo = { nombre: nombre.value.trim(), telefono: limpiarTelefono(telefono.value), relacion: relacion.value };
      const guardados = store.get('cc_rescate', []);
      guardados.push(nuevo);
      store.set('cc_rescate', guardados);
      agregarRescate(nuevo);
      form.reset();
      [nombre, telefono].forEach((c) => { delete c.dataset.tocado; c.removeAttribute('aria-invalid'); });
      anunciar($('#rescate-status'), 'Listo: ' + nuevo.nombre + ' ahora es contacto de rescate de Erna.');
    });
  }

  /* ---------------------------------------------------------------------
     8. PANEL DEL MODERADOR
     --------------------------------------------------------------------- */
  const TAREAS = {
    t1: { titulo: 'Cadena: “corte de agua” en Lima', tipoAlerta: 'bulo', imagen: false, salud: false },
    t2: { titulo: 'Imagen de “bono” con el logo del Estado', tipoAlerta: 'estafa', imagen: true, salud: false },
    t3: { titulo: 'Video de un “médico” que vende una cura para la diabetes', tipoAlerta: 'bulo', imagen: true, salud: true },
    t4: { titulo: 'Audio de un “nieto detenido” que pide dinero', tipoAlerta: 'estafa', imagen: false, salud: false },
    t5: { titulo: 'SMS de paquete retenido por S/ 2', tipoAlerta: 'estafa', imagen: false, salud: false },
    t6: { titulo: 'Presentador de TV que anuncia una “inversión segura”', tipoAlerta: 'estafa', imagen: true, salud: false }
  };

  const FOTOGRAMAS = {
    1: '00:02 · Rostro estable. No hay señales raras en este fotograma.',
    2: '00:07 · Los labios no coinciden con la voz: posible video manipulado.',
    3: '00:12 · Aparece un producto sin registro sanitario visible.',
    4: '00:18 · Pantalla final con un número para “comprar ya”: táctica de urgencia.'
  };

  const JERGAS = [
    { re: /\bphishing\b/gi, termino: 'phishing', sencillo: 'engaño para robar tus datos' },
    { re: /\bmalware\b/gi, termino: 'malware', sencillo: 'programa dañino' },
    { re: /\bdeep\s?fakes?\b/gi, termino: 'deepfake', sencillo: 'video o audio falso hecho por computadora' },
    { re: /\burls?\b/gi, termino: 'URL', sencillo: 'dirección de la página' }
  ];

  /** Devuelve las jergas técnicas presentes en el texto. HU-042. */
  function detectarJergas(texto) {
    return JERGAS.filter((j) => { j.re.lastIndex = 0; return j.re.test(texto); });
  }

  /* Consulta de ejemplo que llega desde la app aunque aún no se haya enviado ninguna. */
  const CONSULTA_MOD_DEMO = {
    id: 'demo', estado: 'pendiente', fecha: '2026-11-28T09:15:00',
    texto: 'Me escribieron que gané un sorteo de una tienda y que debo pagar S/ 15 por el envío del premio. ¿Es real?'
  };

  function initPanelModerador() {
    mostrarUsuarioSesion('Ana Torres');
    const estadoCola = $('#cola-status');
    const estadoReserva = $('#reserva-status');
    const resueltas = {};
    let reserva = null;
    let timer = null;

    // Consultas que el adulto mayor envió desde la app con "Consultar a un moderador"
    const consultasApp = store.get('cc_consultas_moderador', []).filter((c) => c.estado === 'pendiente').reverse().concat([CONSULTA_MOD_DEMO]);
    consultasApp.slice().reverse().forEach((c) => {
      const id = 'c' + c.id;
      TAREAS[id] = { titulo: 'Consulta de Erna: ' + resumir(c.texto), tipoAlerta: 'consulta', imagen: false, salud: false, consulta: c };
      $('#lista-tareas').prepend(crear('li', { 'data-min': '5' }, [
        crear('article', { class: 'task-card task-card--consulta', id: 'tarea-' + id }, [
          crear('span', { class: 'task-card__icon' }, [icono('elderly')]),
          crear('div', null, [
            crear('h3', { text: 'Consulta de Erna desde la app' }),
            crear('p', { text: '“' + c.texto + '”' }),
            crear('div', { class: 'task-card__tags' }, [
              crear('span', { class: 'badge badge--info', text: '5 min' }),
              crear('span', { class: 'badge badge--dudoso', text: 'Consulta del adulto mayor' })
            ])
          ]),
          crear('button', { type: 'button', class: 'btn btn--primary', 'data-aceptar': id, text: 'Aceptar Caso' })
        ])
      ]));
    });

    // Filtros por duración (HU-037)
    $$('[data-filtro-min]').forEach((b) => b.addEventListener('click', () => {
      const f = b.dataset.filtroMin;
      $$('[data-filtro-min]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      let visibles = 0;
      $$('#lista-tareas > li').forEach((li) => {
        li.hidden = f !== 'todos' && li.dataset.min !== f;
        if (!li.hidden) visibles += 1;
      });
      $('#tareas-vacio').hidden = visibles > 0;
      anunciar(estadoCola, 'Mostrando ' + visibles + (visibles === 1 ? ' micro-tarea' : ' micro-tareas') + (f === 'todos' ? '.' : ' de ' + f + ' minutos.'));
    }));

    // Reserva temporal con temporizador de 20 minutos (HU-038)
    function formatear(ms) {
      const total = Math.ceil(ms / 1000);
      const m = Math.floor(total / 60);
      const s = total % 60;
      return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    const AVISOS = { 600: 'Quedan 10 minutos para este caso.', 300: 'Quedan 5 minutos para este caso.', 60: 'Queda 1 minuto para este caso.' };

    function tic() {
      const restante = Math.max(0, reserva.fin - Date.now());
      const seg = Math.ceil(restante / 1000);
      const reloj = $('#reserva-timer');
      reloj.textContent = formatear(restante);
      reloj.classList.toggle('timer--low', seg <= 300);
      if (AVISOS[seg] && reserva.ultimoAviso !== seg) { reserva.ultimoAviso = seg; anunciar(estadoReserva, AVISOS[seg]); }
      if (restante <= 0) liberar('Se acabó el tiempo. El caso volvió a la cola.');
    }

    function botonDe(id) { return $('[data-aceptar="' + id + '"]'); }

    function reservar(id) {
      reserva = { id: id, fin: Date.now() + 20 * 60 * 1000, ultimoAviso: null };
      const t = TAREAS[id];
      $('#tarea-' + id).classList.add('task-card--reservada');
      const b = botonDe(id);
      b.textContent = 'Reservado por ti';
      b.setAttribute('aria-disabled', 'true');
      $('#reserva-vacia').hidden = true;
      $('#reserva-activa').hidden = false;
      $('#reserva-titulo').textContent = t.titulo;
      $('#tools-vacio').hidden = true;
      $('#tools-activas').hidden = false;
      $('.frames').hidden = !t.imagen;
      $('#frame-resultado').textContent = t.imagen ? 'Elige un fotograma para revisarlo.' : 'Este caso no tiene imágenes: revisa el texto o el audio.';
      $$('.frame-btn').forEach((f) => f.setAttribute('aria-pressed', 'false'));
      $('#busqueda-resultado').replaceChildren();
      pintarSugerencias(t);
      $('#ver-caso').value = t.titulo;
      tic();
      timer = window.setInterval(tic, 1000);
      anunciar(estadoReserva, 'Caso reservado por 20 minutos: ' + t.titulo + '.');
    }

    function liberar(mensaje) {
      if (!reserva) return;
      window.clearInterval(timer);
      timer = null;
      const id = reserva.id;
      reserva = null;
      $('#tarea-' + id).classList.remove('task-card--reservada');
      const b = botonDe(id);
      if (!resueltas[id]) { b.textContent = 'Aceptar Caso'; b.removeAttribute('aria-disabled'); }
      $('#reserva-activa').hidden = true;
      $('#reserva-vacia').hidden = false;
      $('#tools-activas').hidden = true;
      $('#tools-vacio').hidden = false;
      $('#ver-caso').value = 'Acepta un caso de la cola';
      if (mensaje) anunciar(estadoReserva, mensaje);
    }

    $('#lista-tareas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-aceptar]');
      if (!b) return;
      const id = b.dataset.aceptar;
      if (resueltas[id]) { anunciar(estadoCola, 'Este caso ya fue resuelto.'); return; }
      if (reserva && reserva.id === id) { anunciar(estadoCola, 'Este caso ya está reservado para ti.'); return; }
      if (reserva) { anunciar(estadoCola, 'Ya tienes un caso reservado. Termínalo o libéralo antes de aceptar otro.'); return; }
      reservar(id);
    });
    $('#btn-liberar').addEventListener('click', () => { liberar('Liberaste el caso. Volvió a la cola.'); $('#reserva-title').setAttribute('tabindex', '-1'); $('#reserva-title').focus(); });

    // Herramientas multimodales (HU-033, HU-034, HU-036)
    $$('.frame-btn').forEach((b) => b.addEventListener('click', () => {
      $$('.frame-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('#frame-resultado').textContent = FOTOGRAMAS[b.dataset.frame];
    }));

    $('#btn-busqueda').addEventListener('click', () => {
      if (!reserva) return;
      const caja = $('#busqueda-resultado');
      caja.replaceChildren(crear('p', { class: 'mb-0', text: 'Buscando la imagen original…' }));
      window.setTimeout(() => {
        const t = TAREAS[reserva ? reserva.id : 't1'];
        const texto = t.imagen
          ? 'Encontramos la imagen original: se publicó en 2019 en un medio de otro país y no tiene relación con este caso. Fue reutilizada para engañar.'
          : 'Este caso no tiene imágenes. Su texto coincide con una cadena que ya fue desmentida antes.';
        caja.replaceChildren(crear('div', { class: 'callout' }, [icono('image_search'), crear('p', { text: texto })]));
      }, 900);
    });

    function pintarSugerencias(t) {
      const caja = $('#sugerencias-salud');
      if (t.salud) {
        caja.replaceChildren(crear('div', { class: 'callout callout--warning' }, [icono('medical_information'), crear('div', null, [
          crear('p', null, [crear('strong', { text: 'Minsa: ' }), 'no existen “curas milagrosas” para la diabetes; el tratamiento lo indica un médico.']),
          crear('p', null, [crear('strong', { text: 'Digemid: ' }), 'verifica el registro sanitario del producto en el buscador oficial antes de mencionarlo.'])
        ])]));
      } else {
        caja.replaceChildren(crear('p', { class: 'muted mb-0', text: 'Este caso no trata temas de salud: no requiere fuentes del Minsa ni de la Digemid.' }));
      }
    }

    // Editor pedagógico con detector de jergas en vivo (HU-041, HU-042)
    const form = $('#form-veredicto');
    const conclusion = $('#ver-conclusion');
    const explicacion = $('#ver-explicacion');
    const contador = $('#ver-contador');
    const alerta = $('#jerga-alerta');
    const listaJergas = $('#jerga-lista');
    const estadoEditor = $('#editor-status');
    let ultimasJergas = '';

    function actualizarContador() {
      const n = explicacion.value.length;
      contador.textContent = n + ' / 160 caracteres';
      contador.classList.toggle('char-count--over', n > 160);
    }

    function revisarJergas() {
      const encontradas = detectarJergas(conclusion.value + ' ' + explicacion.value);
      const firma = encontradas.map((j) => j.termino).join(',');
      if (firma === ultimasJergas) return encontradas;
      ultimasJergas = firma;
      listaJergas.replaceChildren.apply(listaJergas, encontradas.map((j) => crear('li', null, [
        crear('button', { type: 'button', class: 'btn btn--secondary', 'data-jerga': j.termino }, [
          icono('auto_fix_high'), 'Cambiar «' + j.termino + '» por «' + j.sencillo + '»'
        ])
      ])));
      alerta.hidden = encontradas.length === 0;
      return encontradas;
    }

    [conclusion, explicacion].forEach((campo) => campo.addEventListener('input', () => {
      actualizarContador();
      revisarJergas();
      if (campo.getAttribute('aria-invalid') === 'true') {
        if (campo === conclusion && conclusion.value.trim()) marcarCampo(conclusion, $('#ver-conclusion-error'), '');
        if (campo === explicacion && explicacion.value.trim() && explicacion.value.length <= 160) marcarCampo(explicacion, $('#ver-explicacion-error'), '');
      }
    }));

    listaJergas.addEventListener('click', (e) => {
      const b = e.target.closest('[data-jerga]');
      if (!b) return;
      const j = JERGAS.find((x) => x.termino === b.dataset.jerga);
      [conclusion, explicacion].forEach((campo) => { j.re.lastIndex = 0; campo.value = campo.value.replace(j.re, j.sencillo); });
      actualizarContador();
      revisarJergas();
      explicacion.focus();
      anunciar(estadoEditor, 'Cambiamos «' + j.termino + '» por «' + j.sencillo + '».');
    });

    $('#ver-veredicto').addEventListener('change', (e) => {
      const ejemplo = { FALSO: 'ES FALSO: ', 'ENGAÑOSO': 'ES ENGAÑOSO: ', VERDADERO: 'ES VERDADERO: ' }[e.target.value];
      conclusion.placeholder = ejemplo + '…';
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!reserva) {
        anunciar(estadoEditor, 'Primero acepta un caso de la cola de micro-tareas.');
        $('#cola-title').setAttribute('tabindex', '-1');
        $('#cola-title').focus();
        return;
      }
      const okC = marcarCampo(conclusion, $('#ver-conclusion-error'), conclusion.value.trim() ? '' : 'La conclusión es obligatoria: escribe primero qué es (por ejemplo, “ES FALSO: …”).');
      const largo = explicacion.value.trim().length;
      const jergas = revisarJergas();
      let mensaje = '';
      if (!largo) mensaje = 'Escribe una explicación sencilla.';
      else if (explicacion.value.length > 160) mensaje = 'La explicación tiene ' + explicacion.value.length + ' caracteres. Acórtala a 160 o menos.';
      else if (jergas.length) mensaje = 'Cambia las palabras técnicas antes de publicar.';
      const okE = marcarCampo(explicacion, $('#ver-explicacion-error'), mensaje);
      if (!okC || !okE) {
        (okC ? explicacion : conclusion).focus();
        anunciar(estadoEditor, 'Revisa los campos marcados antes de publicar.');
        return;
      }
      publicar();
    });

    /* Respuesta privada a una consulta de la app: no se publica en el repositorio público. */
    function responderConsulta(t) {
      if (t.consulta.id !== 'demo') {
        const guardadas = store.get('cc_consultas_moderador', []);
        guardadas.forEach((c) => {
          if (c.id !== t.consulta.id) return;
          c.estado = 'respondida';
          c.veredicto = $('#ver-veredicto').value;
          c.conclusion = conclusion.value.trim();
          c.explicacion = explicacion.value.trim();
        });
        store.set('cc_consultas_moderador', guardadas);
      }
      return 'Respuesta enviada a Erna. La verá en su historial de consultas de la app.';
    }

    function publicar() {
      const t = TAREAS[reserva.id];
      if (t.consulta) {
        cerrarTarea(responderConsulta(t));
        return;
      }
      const registro = {
        id: Date.now(),
        titulo: t.titulo,
        veredicto: $('#ver-veredicto').value,
        conclusion: conclusion.value.trim(),
        explicacion: explicacion.value.trim(),
        fecha: new Date().toISOString(),
        familias: 1,
        tipo: t.tipoAlerta
      };
      const repo = store.get('cc_repo_alertas', []);
      repo.push(registro);
      store.set('cc_repo_alertas', repo);

      const nivel = registro.veredicto === 'VERDADERO' ? 'seguro' : (registro.veredicto === 'ENGAÑOSO' ? 'dudoso' : 'peligro');
      $('#repo-publicados').prepend(crear('li', { class: 'item-row' }, [
        crear('div', { class: 'item-row__top' }, [crear('strong', { text: registro.titulo }), crear('span', { class: 'badge badge--' + nivel, text: registro.veredicto })]),
        crear('p', { text: registro.conclusion }),
        crear('p', { class: 'mb-0 field__hint', text: 'Publicado ahora · ya aparece en la landing' })
      ]));
      cerrarTarea('Veredicto publicado en el Repositorio Comunitario. Ya aparece en la landing.');
    }

    function cerrarTarea(mensaje) {
      const id = reserva.id;
      resueltas[id] = true;
      liberar('');
      const b = botonDe(id);
      b.textContent = 'Resuelto ✓';
      b.setAttribute('aria-disabled', 'true');
      $('#tarea-' + id).classList.add('task-card--resuelta');
      const kpi = $('#kpi-resueltos');
      kpi.textContent = String(parseInt(kpi.textContent, 10) + 1);
      form.reset();
      ultimasJergas = '';
      revisarJergas();
      actualizarContador();
      anunciar(estadoEditor, mensaje);
    }
  }

  /* ---------------------------------------------------------------------
     9. ARRANQUE
     --------------------------------------------------------------------- */
  // Funciones puras expuestas para pruebas desde la consola del navegador.
  window.ChequeaConmigo = {
    analizarMensaje: analizarMensaje,
    detectarJergas: detectarJergas,
    validarTelefono: validarTelefono,
    validarCorreoOTelefono: validarCorreoOTelefono,
    EJEMPLOS: EJEMPLOS
  };

  initIconos();
  prepararDialogos();
  const INICIO = {
    landing: initLanding,
    app: initApp,
    'panel-familiar': initPanelFamiliar,
    'panel-moderador': initPanelModerador
  };
  const iniciar = INICIO[document.body.dataset.page];
  if (iniciar) iniciar();
  initCuestionarios();
  initCerrarSesion();
})();
