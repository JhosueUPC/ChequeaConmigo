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

  const OFICIALES = ['gob.pe', 'serpost.com.pe', 'bn.com.pe', 'sedapal.com.pe', 'viabcp.com', 'bbva.pe', 'interbank.pe'];
  const IMITA_ENTIDAD = /(gob|bono|serpost|banco|bcp|bbva|interbank|nacion|yape|sunat|reniec|essalud|minsa|sedapal)/;
  const TITULOS = { peligro: 'CUIDADO: ES UNA ESTAFA', dudoso: 'DUDOSO: MEJOR CONFIRMA', seguro: 'PARECE SEGURO' };
  const TITULO_FALSO = 'CUIDADO: ES FALSO';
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

  /* --- Enlaces (HU-017): protocolo, extensión, imitación de marcas y enlaces caídos --- */
  const MARCAS = ['bcp', 'bbva', 'interbank', 'scotiabank', 'bn', 'serpost', 'sedapal', 'yape', 'gob', 'sunat', 'reniec', 'essalud', 'minsa'];
  const EXTENSION_RARA = /\.(top|xyz|click|info|online|site|live|shop|icu|buzz)$/;
  const ENLACES_CAIDOS = ['enlace-caido.test', 'pagina-borrada.test'];
  const SUFIJO_DOBLE = /\.(com|gob|org|edu|net|mil|nom)\.pe$/;

  /** Cantidad de letras que cambian entre dos palabras del mismo largo (máximo útil: 1). */
  function letrasDistintas(a, b) {
    if (a.length !== b.length) return 9;
    let n = 0;
    for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) n += 1;
    return n;
  }

  function analizarEnlace(url) {
    const texto = String(url || '').trim().toLowerCase();
    const dominio = texto.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0];
    const partes = dominio.split('.');
    const raiz = partes.slice(SUFIJO_DOBLE.test(dominio) ? -3 : -2).join('.');
    let imita = null;
    if (!esOficial(dominio)) {
      const palabras = dominio.split(/[.-]/);
      imita = MARCAS.find((m) => palabras.some((p) => p === m || (m.length >= 5 && letrasDistintas(p, m) === 1))) || null;
    }
    return {
      dominio: dominio,
      raiz: raiz,
      https: /^https:/.test(texto) ? true : (/^http:/.test(texto) ? false : null),
      extensionRara: EXTENSION_RARA.test(dominio),
      imita: imita,
      caido: ENLACES_CAIDOS.indexOf(dominio) >= 0
    };
  }

  /* --- Fuentes (HU-018, HU-020). Las notas con enlace se abrieron y comprobaron el 02/12/2026.
         Lo marcado con ejemplo: true es contenido de demostración, no una nota real. --- */
  const NOTAS = [
    { agencia: 'Verificador LR', titulo: 'Es falso que el Banco de la Nación envíe mensajes de texto para informar sobre cobro de Bono Yanapay', fecha: 'setiembre de 2021', veredicto: 'FALSO',
      url: 'https://larepublica.pe/verificador/2021/09/24/es-falso-que-el-banco-de-la-nacion-envie-mensajes-de-texto-para-informar-sobre-cobro-de-bono-yanapay',
      claves: ['banco', 'nacion', 'mensaje', 'texto', 'bono', 'yanapay', 'cobro'] },
    { agencia: 'Verificador LR', titulo: 'Mensaje de texto que pide que actualices tus datos del banco es falso', fecha: 'abril de 2020', veredicto: 'FALSO',
      url: 'https://larepublica.pe/verificador/2020/04/25/peru-whatsapp-bcp-mensaje-de-texto-que-pide-que-actualices-tus-datos-del-banco-es-falso',
      claves: ['mensaje', 'texto', 'pide', 'actualizar', 'actualice', 'datos', 'banco'] },
    { agencia: 'Salud con Lupa', titulo: 'El dióxido de cloro no oxigena tu sangre pero sí la oxida', fecha: 'agosto de 2020', veredicto: 'FALSO',
      url: 'https://saludconlupa.com/comprueba/el-dioxido-de-cloro-no-oxigena-tu-sangre-pero-si-la-oxida/',
      claves: ['dioxido', 'cloro', 'cura', 'tomar', 'oxigena', 'sangre'] },
    { agencia: 'Salud con Lupa', titulo: 'Los fraudes de la industria de productos naturales', fecha: 'julio de 2019', veredicto: 'ENGAÑOSO',
      url: 'https://saludconlupa.com/comprueba/los-fraudes-de-la-industria-de-productos-naturales/',
      claves: ['producto', 'natural', 'cura', 'diabetes', 'moringa', 'cancer', 'capsulas'] },
    { agencia: 'AFP Factual', titulo: 'Ejemplo: nadie puede predecir un terremoto', fecha: 'demostración', veredicto: 'FALSO', url: null, ejemplo: true,
      claves: ['terremoto', 'sismo', 'predice', 'prediccion', 'magnitud', 'nasa', 'noche'] },
    { agencia: 'Verificador LR', titulo: 'No, IGP no anunció un terremoto en Yurimaguas y Tarapoto', fecha: 'abril de 2023', veredicto: 'FALSO',
      url: 'https://larepublica.pe/verificador/2023/04/11/no-igp-no-anuncio-un-terremoto-en-yurimaguas-y-tarapoto-983587',
      claves: ['igp', 'terremoto', 'anuncio', 'yurimaguas', 'tarapoto'], anuncia: true },
    { agencia: 'Moderadores de ChequeaConmigo', titulo: 'Ejemplo: falso corte de agua en todo Lima', fecha: 'demostración', veredicto: 'FALSO', url: null, ejemplo: true,
      claves: ['corte', 'cortan', 'agua', 'lima', 'sedapal', 'horas'] }
  ];
  const PROGRAMAS = [
    { re: /pension ?65/, nombre: 'Pensión 65', url: 'https://www.gob.pe/pension65' },
    { re: /programa juntos|juntos.{0,25}(cronograma|cobro|pago)|(cronograma|cobro|pago).{0,25}\bjuntos\b/, nombre: 'Juntos', url: 'https://www.gob.pe/juntos' },
    { re: /programa contigo|\bcontigo\b.{0,25}(cronograma|cobro|pago)|(cronograma|cobro|pago).{0,25}\bcontigo\b/, nombre: 'Contigo', url: 'https://www.gob.pe/contigo' }
  ];
  const BONO_FALSO = /(bono|subsidio).{0,25}(extraordinario|familiar|universal|emergencia|mujer|solidario|yanapay|del estado|s\/ ?\d)/;
  const PALABRAS_VACIAS = /^(para|como|este|esta|esto|todo|toda|todos|todas|sera|seran|pero|desde|hasta|sobre|donde|cuando|porque|dicen|comparte|falso|falsa)$/;

  const palabrasClave = (texto) => normalizar(texto).split(/[^a-z0-9ñ]+/).filter((p) => p.length >= 4 && !PALABRAS_VACIAS.test(p));
  /** Parte de las claves que aparece en el texto. Pide al menos 3 coincidencias. */
  function parecido(claves, texto) {
    const enTexto = palabrasClave(texto);
    const aciertos = claves.filter((c) => enTexto.indexOf(c) >= 0).length;
    return aciertos >= 3 ? aciertos / claves.length : 0;
  }

  /** ¿Anuncia un sismo que todavía no ocurre? Nadie puede predecirlo. Un sismo ya ocurrido o un simulacro no cuenta. */
  function anunciaSismo(texto) {
    const t = normalizar(texto).replace(/esta manana/g, ' ');
    return /(terremoto|sismo|temblor)/.test(t) && !/simulacro/.test(t) &&
      /(\bmanana\b|habra|se viene|va a (haber|venir)|inminente|predi[cj]|ocurrira|esta semana|esta noche|proxim[oa]s? (horas|dias))/.test(t);
  }

  function buscarVerificacion(texto) {
    let mejor = null;
    NOTAS.forEach((n) => {
      const s = parecido(n.claves, texto) || (n.anuncia && anunciaSismo(texto) ? 0.35 : 0);
      if (s >= 0.35 && (!mejor || s > mejor.similitud)) {
        mejor = { agencia: n.agencia, titulo: n.titulo, fecha: n.fecha, veredicto: n.veredicto, url: n.url, ejemplo: !!n.ejemplo, similitud: s };
      }
    });
    return mejor;
  }

  /** Une conclusión y explicación con punto; si no caben, deja solo las frases completas que entran. */
  function unirVeredicto(conclusion, explicacion, max) {
    const inicio = String(conclusion || '').trim();
    let salida = inicio && !/[.!?…]$/.test(inicio) ? inicio + '.' : inicio;
    (String(explicacion || '').trim().match(/[^.!?…]+[.!?…]*/g) || []).some((f) => {
      const junto = (salida + ' ' + f.trim()).trim();
      if (junto.length > max) return true;
      salida = junto;
      return false;
    });
    return salida;
  }

  /** Veredictos que publicaron los moderadores (HU-045). */
  function buscarEnRepo(texto) {
    return store.get('cc_repo_alertas', []).find((a) => parecido(palabrasClave(a.titulo), texto) >= 0.35) || null;
  }

  /** Distingue un rumor (para el moderador) de una charla común (privada). */
  function esRumor(texto) {
    const t = normalizar(texto);
    const fuertes = /(dicen que|me contaron que|compart[ea]|reenvi[ae]|pasalo|difund[ea]|ultimo minuto|esta confirmado|\bcadena\b)/;
    const debiles = t.match(/(cierran|cerraran|cortan|corte de|alerta|toque de queda|escasez|terremoto|se viene|\bcura\b|\bcuran\b|saqueo|prohib)/g) || [];
    return fuertes.test(t) || debiles.length >= 2;
  }

  /* --- Números dictados (HU-003) y lista negra comunitaria (HU-015) --- */
  const NUMERO_HABLADO = { cero: 0, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
    dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27,
    veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };

  function leerNumeroDictado(texto) {
    const piezas = normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean);
    let digitos = '';
    for (let i = 0; i < piezas.length; i += 1) {
      const p = piezas[i];
      if (/^\d+$/.test(p)) { digitos += p; continue; }
      const v = Object.prototype.hasOwnProperty.call(NUMERO_HABLADO, p) ? NUMERO_HABLADO[p] : null;
      if (v === null) continue;
      const unidad = NUMERO_HABLADO[piezas[i + 2]];
      if (v >= 30 && piezas[i + 1] === 'y' && unidad >= 1 && unidad <= 9) { digitos += String(v + unidad); i += 2; } else digitos += String(v);
    }
    if (digitos.length === 11 && digitos.indexOf('51') === 0) digitos = digitos.slice(2);
    let estado = 'ok';
    if (!digitos) estado = 'vacio';
    else if (digitos.length < 9) estado = 'faltan';
    else if (digitos.length > 9) estado = 'sobran';
    else if (digitos.charAt(0) !== '9') estado = 'invalido';
    return { digitos: digitos, estado: estado, formato: estado === 'ok' ? '+51 ' + formatearTelefono(digitos) : null };
  }

  /** Números de ejemplo: no corresponden a denuncias reales. */
  const ListaNegra = {
    _leer: () => store.get('cc_lista_negra', ['954123456', '981444210', '999888777']),
    tiene(n) { return this._leer().indexOf(limpiarTelefono(n)) >= 0; },
    agregar(n) { const d = limpiarTelefono(n); if (validarTelefono(d) && !this.tiene(d)) store.set('cc_lista_negra', this._leer().concat([d])); },
    quitar(n) { const d = limpiarTelefono(n); store.set('cc_lista_negra', this._leer().filter((x) => x !== d)); }
  };

  /** Primer celular peruano escrito dentro de un texto, o null. */
  function numeroEnTexto(texto) {
    const m = String(texto || '').match(/(?:^|[^\d])((?:\+?51[\s-]?)?9\d{2}[\s-]?\d{3}[\s-]?\d{3})(?!\d)/);
    return m ? limpiarTelefono(m[1]) : null;
  }

  function explicar(nivel, t, datos) {
    // Explicaciones cortas (2 líneas en escritorio, ≤ 160 caracteres) y sin tecnicismos. HU-007.
    if (datos.repo) return unirVeredicto(datos.repo.conclusion, datos.repo.explicacion, 160);
    if (datos.caido) return 'Este enlace ya no funciona o fue borrado. No lo vuelvas a abrir ni lo reenvíes.';
    if (nivel === 'seguro' && datos.programa) return datos.programa.nombre + ' es un programa real del Estado. Consulta sus fechas solo en gob.pe.';
    if (datos.nota) return datos.nota.agencia + (/^Moderadores/.test(datos.nota.agencia) ? ' ya revisaron' : ' ya revisó') + ' un mensaje parecido. No es confiable: no lo compartas.';
    if (nivel === 'dudoso' && datos.inedito) return 'Nadie confirmó este rumor todavía. No lo compartas: lo revisará un moderador.';
    if (nivel === 'peligro') {
      if (datos.bono) return 'El Estado no tiene ese bono. Consulta solo en gob.pe y no des tus datos.';
      if (datos.enListaNegra) return 'Otras personas ya denunciaron ese número. No respondas y bloquéalo.';
      if (datos.familiar) return 'Tu familia no te pediría dinero así. Llama al número que ya conoces antes de hacer algo.';
      if (datos.banco) return 'Tu banco nunca pide claves ni códigos. Cuelga y llama tú al número de tu tarjeta.';
      if (/(paquete|envio|aduana|serpost)/.test(t)) return 'Ninguna empresa de envíos cobra S/ 2 por mensaje. Es una trampa para robar tu tarjeta.';
      if (/(bono|subsidio)/.test(t)) return 'El Estado nunca pide claves para un bono. El enlace es falso: no lo abras y bórralo.';
      if (datos.enlace) return 'Ese enlace lleva a una página falsa. No lo abras y borra el mensaje.';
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
    const inicio = window.performance ? window.performance.now() : Date.now();
    const original = String(texto || '');
    const enlaces = (original.match(new RegExp(RE_ENLACE.source, 'gi')) || []).map(analizarEnlace);
    const repo = buscarEnRepo(original);
    const nota = buscarVerificacion(original);
    const numero = numeroEnTexto(original);
    const enListaNegra = !!numero && ListaNegra.tiene(numero);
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
    const imitado = enlaces.find((e) => e.imita);
    const raro = enlaces.find((e) => e.extensionRara);
    const sinCandado = enlaces.find((e) => e.https === false);
    const caido = enlaces.find((e) => e.caido);
    if (imitado && falsos.indexOf(imitado.dominio) < 0) { puntos += 2; motivos.push('La dirección imita a una entidad conocida: ' + imitado.dominio + '.'); }
    if (raro) { puntos += 2; motivos.push('La dirección termina en “.' + raro.dominio.split('.').pop() + '”, muy usada en páginas falsas.'); }
    if (sinCandado) { puntos += 1; motivos.push('La página no tiene conexión segura (empieza con “http” y no con “https”).'); }
    if (enListaNegra) { puntos += 3; motivos.push('El número ' + formatearTelefono(numero) + ' está en la lista de números denunciados.'); }

    const programa = PROGRAMAS.find((p) => p.re.test(t)) || null;
    const bono = BONO_FALSO.test(t) && !oficiales.length && !programa;
    if (bono) { puntos += 3; motivos.push('Ese bono no está entre los programas del Estado que figuran en gob.pe.'); }

    const marcadores = (t.match(/(urgente|urgencia|\bhoy( mismo)?\b|ahora mismo|inmediat[oa]|en \d+ horas|\d+ horas|bloquead[oa]|suspendid[oa]|se bloqueara|clave|cvv|token|contrasena)/g) || [])
      .map((m) => m.replace(/^en /, '')).filter((m, i, l) => l.indexOf(m) === i);
    const hablaDeBanco = /(banco|bcp|bbva|interbank|scotiabank|tarjeta|su cuenta|tu cuenta)/.test(t);
    const avisoBanco = hablaDeBanco && (pideDatos || urgencia || banco) && !programa ? 'Ningún banco solicita claves ni transferencias urgentes por mensaje' : null;

    // Intimidación bancaria: "su cuenta será bloqueada…" y una orden ("actualice aquí"). HU-019.
    const amenazaBanco = /\b(su|sus|tu|tus) (cuenta|tarjeta|usuario|banca)\b[^.!?]{0,40}(bloque|suspend|inactiv|cancelad|deshabilit|restring)/.test(t);

    const limpio = !pideDatos && !urgencia && !falsos.length && !desconocidos.length && !enListaNegra;
    // Privacidad (HU-023): hablar de dinero o del banco no basta; debe haber una trampa o un pedido claro.
    const pideAccion = /\b(actualic[ea]|actualiza|ingres(a|e|ar|ando)|envi(a|e|ame|enos)|mand(a|e|ame)|deposit(a|e|ar|ame)|yape(a|ar|ame|es)|transfier[ea]|transferir|paga|pagar|haz clic|confirm[ea]|valid[ea]|piden?|solicitan?)\b/.test(t) ||
      /\b(pague|entregue|llame|brinde)(?![\wáéíóú])/i.test(original); // “pague” (orden), no “pagué” (pasado)
    if (amenazaBanco && pideAccion) { puntos += 2; motivos.push('Te asusta con bloquear tu cuenta para que obedezcas rápido.'); }
    const prueba = !!(falsos.length || imitado || raro || bono || enListaNegra);
    const base = puntos >= 3 && (prueba || pideAccion) ? 'peligro' : (puntos >= 1 ? 'dudoso' : 'seguro');
    let nivel = base;
    let origen = 'reglas';
    let fuente = null;
    if (repo) {
      nivel = { FALSO: 'peligro', 'ENGAÑOSO': 'dudoso', VERDADERO: 'seguro' }[repo.veredicto] || 'dudoso';
      origen = 'repo';
      fuente = { agencia: 'Moderadores de ChequeaConmigo', titulo: repo.titulo, fecha: '', veredicto: repo.veredicto, url: null, ejemplo: false };
    } else if (nota) {
      if (base !== 'peligro') nivel = nota.veredicto === 'FALSO' ? 'peligro' : 'dudoso';
      origen = 'fuente';
      fuente = nota;
    } else if (programa && limpio) {
      nivel = 'seguro';
      origen = 'programa';
      fuente = { agencia: 'Gob.pe', titulo: 'Página oficial de ' + programa.nombre, fecha: '', veredicto: 'VERDADERO', url: programa.url, ejemplo: false };
    } else if (bono) {
      fuente = { agencia: 'Gob.pe', titulo: 'Programas del Estado', fecha: '', veredicto: 'FALSO', url: 'https://www.gob.pe', ejemplo: false };
    } else if (caido && nivel === 'seguro') {
      nivel = 'dudoso';
    }
    const inedito = origen === 'reglas' && nivel !== 'peligro' && !caido && !oficiales.length && esRumor(original);
    if (inedito) { nivel = 'dudoso'; motivos.push('Es un rumor que ninguna fuente confirmó todavía.'); }
    if (repo) motivos.unshift('Un moderador ya revisó este mensaje.');
    else if (nota) motivos.unshift('Contrastado con ' + nota.agencia + (nota.ejemplo ? ' (ejemplo).' : '.'));
    if (!motivos.length) motivos.push('No encontramos enlaces raros, pedidos de dinero ni mensajes de urgencia.');

    let amenaza = 'Engaño por mensaje';
    if (bono) amenaza = 'Falso bono del Estado';
    else if (familiar) amenaza = 'Familiar en apuros';
    else if (avisoBanco) amenaza = 'Suplantación de banco';
    else if (enlaces.length) amenaza = 'Página falsa que roba datos';
    return {
      nivel: nivel,
      titulo: nivel === 'peligro' && base !== 'peligro' ? TITULO_FALSO : TITULOS[nivel], // una cadena falsa no siempre es una estafa
      explicacion: explicar(nivel, t, { familiar: familiar, banco: banco || !!avisoBanco, oficiales: oficiales, repo: repo, caido: caido, programa: programa, nota: nota, inedito: inedito, bono: bono, enListaNegra: enListaNegra, enlace: enlaces.length > 0 }),
      motivos: motivos,
      dominio: falsos[0] || desconocidos[0] || oficiales[0] || null,
      enlaces: enlaces,
      numero: numero,
      marcadores: marcadores,
      avisoBanco: avisoBanco,
      fuente: fuente,
      repoId: repo ? repo.id : null,
      origen: origen,
      inedito: inedito,
      amenaza: amenaza,
      riesgoFinanciero: nivel === 'peligro' && !!(prueba || (pideAccion && (pideDatos || banco || avisoBanco))),
      ms: (window.performance ? window.performance.now() : Date.now()) - inicio
    };
  }

  /* ---------------------------------------------------------------------
     A DÓNDE VA CADA CONSULTA (HU-018, HU-022, HU-023, HU-045)
     Roja financiera → familiar de confianza. Segura → queda privada.
     Rumor nuevo → moderador, sin nombre. El texto de una consulta segura no se guarda aquí.
     --------------------------------------------------------------------- */
  function huella(texto) {
    const t = normalizar(texto).replace(/\s+/g, ' ').trim();
    let h = 5381;
    for (let i = 0; i < t.length; i += 1) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /** Texto de la nota de voz: entre 8 y 15 segundos a velocidad 0.9 (unas 2,2 palabras por segundo). HU-006. */
  function textoAudio(res) {
    const accion = {
      peligro: 'No respondas. Borra el mensaje y avisa a tu familia.',
      dudoso: 'Espera antes de actuar y pregunta a alguien de confianza.',
      seguro: 'Puedes estar tranquilo. Si algo cambia, escríbenos otra vez.'
    }[res.nivel];
    const contar = (t) => t.split(/\s+/).filter(Boolean).length;
    let texto = res.titulo.toLowerCase().replace(/^./, (l) => l.toUpperCase()) + '. ' + res.explicacion;
    if (contar(texto + ' ' + accion) <= 32) texto += ' ' + accion;
    return { texto: texto, segundos: Math.max(8, Math.min(15, Math.round(contar(texto) / 2.2))) };
  }

  /** Respuesta del chat para un número dictado o escrito. nivel null = pedir otra vez. HU-003. */
  function respuestaNumero(texto) {
    const n = leerNumeroDictado(texto);
    const pedir = (explicacion) => ({ nivel: null, explicacion: explicacion });
    if (n.estado === 'vacio') return pedir('No encontramos un número. Díctalo cifra por cifra, por favor.');
    if (n.estado === 'faltan') return pedir('Parece que faltan números; los teléfonos en Perú tienen 9 cifras. ¿Podrías dictarlo otra vez?');
    if (n.estado === 'sobran') return pedir('Parece que sobran números; los teléfonos en Perú tienen 9 cifras. ¿Podrías dictarlo otra vez?');
    if (n.estado === 'invalido') return pedir('Los celulares en Perú empiezan con 9. ¿Podrías dictarlo otra vez?');
    const malo = ListaNegra.tiene(n.digitos);
    const nivel = malo ? 'peligro' : 'dudoso';
    return {
      nivel: nivel, titulo: malo ? TITULOS.peligro : TITULOS.dudoso, numero: n.digitos, formato: n.formato, dominio: null,
      explicacion: malo ? 'El ' + n.formato + ' fue denunciado por otras personas. No respondas y bloquéalo.' : 'El ' + n.formato + ' no está denunciado. Igual, no des claves ni dinero si no lo conoces.',
      motivos: [malo ? 'Está en la lista de números denunciados.' : 'No está en la lista de números denunciados.'],
      amenaza: 'Número denunciado', riesgoFinanciero: malo, inedito: false
    };
  }

  /** Analiza, mide el tiempo desde que se pidió y reparte la consulta. */
  function verificarYRegistrar(texto, canal, pedidoEn) {
    const res = analizarMensaje(texto);
    res.segundos = ((Date.now() - pedidoEn) / 1000).toFixed(1);
    return Object.assign(res, registrarConsulta(res, texto, canal));
  }

  function registrarConsulta(res, texto, canal) {
    const sinGuardar = { destino: 'sin-guardar', sello: 'Este navegador no guarda datos: no pudimos avisar a nadie.' };
    if (res.repoId !== null && res.repoId !== undefined) {
      const repo = store.get('cc_repo_alertas', []);
      repo.forEach((a) => { if (a.id === res.repoId) a.familias = (a.familias || 0) + 1; });
      store.set('cc_repo_alertas', repo);
    }
    if (res.nivel === 'peligro' && res.riesgoFinanciero) {
      const fichas = store.get('cc_fichas_espejo', []);
      const h = huella(texto);
      const repetida = fichas.some((f) => f.huella === h && Date.now() - Date.parse(f.fecha) < 60000);
      if (!repetida) {
        fichas.unshift({
          id: 'e' + Date.now(), huella: h, remitente: res.numero ? '+51 ' + formatearTelefono(res.numero) : 'Remitente no identificado', amenaza: res.amenaza,
          mensajeClave: String(texto).trim().slice(0, 120), accion: 'Llamar a Erna y validar el bloqueo.', dominio: res.dominio, canal: canal,
          fecha: new Date().toISOString(), estado: 'pendiente'
        });
        if (!store.set('cc_fichas_espejo', fichas.slice(0, 20))) return sinGuardar;
      }
      return { destino: 'familiar', sello: 'Avisamos a tu familiar de confianza para que te ayude' };
    }
    if (res.inedito) {
      const casos = store.get('cc_consultas_moderador', []);
      if (!casos.some((c) => c.texto === texto && c.estado === 'pendiente')) {
        casos.push({ id: Date.now(), texto: texto, fecha: new Date().toISOString(), estado: 'pendiente', origen: 'automatico', anonima: true });
        if (!store.set('cc_consultas_moderador', casos)) return sinGuardar;
      }
      return { destino: 'moderador', sello: 'La revisará un moderador, sin tu nombre' };
    }
    if (res.nivel === 'seguro') {
      store.set('cc_privacidad_protegidas', store.get('cc_privacidad_protegidas', 0) + 1);
      return { destino: 'privado', sello: 'Privado: esta consulta NO se comparte con tu familiar de confianza' };
    }
    return { destino: 'ninguno', sello: '' };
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
    if (res.avisoBanco) tarjeta.append(crear('p', { class: 'semaforo__aviso' }, [icono('gpp_maybe'), crear('strong', { text: res.avisoBanco + '.' })]));
    if (res.marcadores && res.marcadores.length && res.nivel !== 'seguro') {
      tarjeta.append(crear('p', { class: 'semaforo__senales' }, ['Señales encontradas: '].concat(res.marcadores.map((m) => crear('mark', { text: m })))));
    }
    if (res.fuente) {
      const f = res.fuente;
      tarjeta.append(crear('p', { class: 'semaforo__fuente' }, [
        crear('strong', { text: 'Contrastado con ' + f.agencia + (f.ejemplo ? ' (ejemplo)' : '') + ': ' }),
        f.url ? crear('a', { href: f.url, target: '_blank', rel: 'noopener' }, [f.titulo, crear('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' })]) : f.titulo,
        f.fecha ? ' · ' + f.fecha : ''
      ]));
    }
    if (res.segundos) tarjeta.append(crear('p', { class: 'field__hint', text: 'Verificado en ' + res.segundos + ' s · Servicio activo 24/7 (demostración)' }));
    if (res.sello) {
      const iconoSello = { privado: 'lock', familiar: 'family_restroom', moderador: 'shield_person' }[res.destino] || 'info';
      tarjeta.append(crear('p', { class: 'semaforo__sello' }, [icono(iconoSello), crear('span', { text: res.sello + '.' })]));
    }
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
      const pedidoEn = Date.now();
      window.setTimeout(() => {
        const res = verificarYRegistrar(texto, 'Bot de la web', pedidoEn);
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
          crear('span', null, [icono('groups'), crear('span', null, [crear('strong', { 'data-familias': true, text: formatearNumero(a.familias || 1) }), (a.familias || 1) === 1 ? ' familia protegida' : ' familias protegidas'])])
        ]),
        crear('div', { class: 'alert-card__detail', id: idDetalle, hidden: true }, [crear('p', { text: a.explicacion })].concat((a.fuentes || []).map((f) => crear('p', null, ['Fuente: ', crear('a', { href: f.url, target: '_blank', rel: 'noopener' }, [f.entidad + ' — ' + f.titulo, crear('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' })])])))),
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
        contador.nextSibling.textContent = ' familias protegidas';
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
      $('#btn-llamar-familiar').hidden = res.nivel !== 'peligro';
      $('#btn-deshacer-bloqueo').hidden = true;
      $('#resultado-status').textContent = '';
      const btnEscuchar = $('#btn-escuchar');
      btnEscuchar.dataset.leyendo = 'false';
      $('#btn-escuchar-texto').textContent = 'Escuchar explicación en voz alta';
    }

    function resolverConIA(texto, origenContacto) {
      S.consulta.ultimoTexto = texto;
      mostrarPantalla('scr-analizando');
      const pedidoEn = Date.now();
      animarProgreso($('#analisis-barra'), $('#analisis-relleno'), 1500, () => {
        const res = (!texto && S.consulta.adjunto === 'propio') ? RESULTADO_IMAGEN : verificarYRegistrar(texto, 'App', pedidoEn);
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
        i.respuesta = unirVeredicto(r.conclusion, r.explicacion, 400);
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
        const n = numeroEnTexto(S.consulta.ultimoTexto);
        S.numeroBloqueado = n && !ListaNegra.tiene(n) ? n : null;
        if (S.numeroBloqueado) ListaNegra.agregar(n);
        anunciar($('#resultado-status'), n ? 'Número bloqueado. Ya estás a salvo.' : 'Remitente bloqueado. Ya estás a salvo.');
      } else {
        const deshacer = $('#btn-contacto-deshacer');
        if (S.notif && S.bloqueadas.indexOf(S.notif.id) < 0) { S.bloqueadas.push(S.notif.id); store.set('cc_notif_bloqueadas', S.bloqueadas); }
        if (S.notif) ListaNegra.agregar(S.notif.remitente);
        pintarBloqueoContacto(true);
        dlgBloquear._disparador = deshacer;
        cerrarDialogo(dlgBloquear);
        anunciar($('#contacto-status'), 'Número bloqueado. Ya estás a salvo.');
      }
    });

    /* Bloqueo desde una notificación: el botón cambia y aparece "Deshacer bloqueo" (HU-015). */
    function pintarBloqueoContacto(bloqueado) {
      const btn = $('#btn-contacto-bloquear');
      if (bloqueado) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
      $('span:last-child', btn).textContent = bloqueado ? 'Número bloqueado' : 'Bloquear número';
      $('#btn-contacto-deshacer').hidden = !bloqueado;
    }

    $('#btn-contacto-deshacer').addEventListener('click', () => {
      if (!S.notif) return;
      S.bloqueadas = S.bloqueadas.filter((id) => id !== S.notif.id);
      store.set('cc_notif_bloqueadas', S.bloqueadas);
      ListaNegra.quitar(S.notif.remitente);
      pintarBloqueoContacto(false);
      $('#btn-contacto-bloquear').focus();
      anunciar($('#contacto-status'), 'Deshicimos el bloqueo. El remitente puede volver a escribirte.');
    });

    $('#btn-deshacer-bloqueo').addEventListener('click', () => {
      $('#btn-deshacer-bloqueo').hidden = true;
      const bloquear = $('#btn-bloquear');
      bloquear.hidden = false;
      bloquear.focus();
      if (S.numeroBloqueado) { ListaNegra.quitar(S.numeroBloqueado); S.numeroBloqueado = null; }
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
      pintarBloqueoContacto(S.bloqueadas.indexOf(n.id) >= 0);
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

    window.addEventListener('storage', (e) => {
      if (e.key !== 'cc_app_familiar') return;
      S.familiar = Object.assign(S.familiar, store.get('cc_app_familiar', {}));
      pintarFamiliar();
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

  /** Deja un aviso que el chat de Erna muestra al instante (HU-021, HU-029). */
  function avisarChat(texto) {
    const avisos = store.get('cc_chat_avisos', []);
    avisos.push({ id: 'a' + Date.now(), texto: texto, fecha: new Date().toISOString() });
    store.set('cc_chat_avisos', avisos.slice(-20));
  }
  const resumirClave = (t) => { const s = String(t || '').trim(); return s.length > 110 ? s.slice(0, 109).trim() + '…' : s; };

  /** Dirección con su parte real en rojo. Es un botón que avisa y nunca abre la página (HU-026). */
  function dominioSeguro(dominio) {
    const raiz = analizarEnlace(dominio).raiz;
    return crear('button', { type: 'button', class: 'dominio-btn', 'data-dominio': dominio }, [
      dominio.slice(0, dominio.length - raiz.length), crear('strong', { class: 'dominio-raiz', text: raiz }), crear('span', { class: 'sr-only', text: ' (enlace bloqueado)' })
    ]);
  }
  function senalesDominio(dominio) {
    const e = analizarEnlace(dominio);
    const s = ['Dirección real: ' + e.raiz];
    if (e.imita) s.push('imita a “' + e.imita + '”');
    if (e.extensionRara) s.push('termina en “.' + e.raiz.split('.').pop() + '”, usada en páginas falsas');
    s.push('sin certificado comprobado (demostración)');
    return s.join(' · ') + '. No se puede abrir.';
  }

  function initPanelFamiliar() {
    mostrarUsuarioSesion('Carlos Quispe');

    // Fichas Ejecutivas de Incidencia generadas por notificaciones no seguras (HU-025, 026, 029)
    const listaFichas = $('#lista-fichas');
    const validadas = store.get('cc_fichas_validadas', []);
    let filtroRiesgo = 'financiero';

    function crearFicha(n) {
      const ok = n.espejo ? n.estado === 'protegida' : validadas.indexOf(n.id) >= 0;
      const idTitulo = 'ficha-' + n.id;
      const datos = [
        crear('dt', { text: 'Remitente' }),
        crear('dd', null, [n.remitente + ' (' + n.canal + ') ', n.noAgregado ? crear('span', { class: 'badge badge--dudoso', text: 'No agregado' }) : null]),
        crear('dt', { text: 'Tipo de Amenaza' }), crear('dd', { text: n.amenaza }),
        crear('dt', { text: 'Mensaje Clave' }), crear('dd', { text: '“' + resumirClave(n.mensajeClave || n.mensaje) + '”' })
      ];
      if (n.dominio) {
        datos.push(crear('dt', { text: 'Dominio real' }), crear('dd', null, [
          dominioSeguro(n.dominio),
          crear('p', { class: 'field__hint dominio-nota', text: senalesDominio(n.dominio) + (n.nota ? ' ' + n.nota : '') })
        ]));
      }
      datos.push(crear('dt', { text: 'Acción Sugerida' }), crear('dd', { text: n.accion }));
      return crear('li', null, [crear('article', { class: 'ficha' + (n.riesgo === 'medio' ? ' ficha--medio' : '') + (ok ? ' ficha--ok' : ''), 'aria-labelledby': idTitulo }, [
        crear('div', { class: 'ficha__head' }, [
          crear('h3', { id: idTitulo, text: 'Ficha Ejecutiva de Incidencia · ' + n.titulo }),
          crear('span', { class: 'badge ' + (ok ? 'badge--seguro' : 'badge--dudoso') }, [icono(ok ? 'verified_user' : 'pending'), ok ? '✓ Protegido con Éxito' : 'Pendiente de validación'])
        ]),
        crear('p', { class: 'muted', text: (n.espejo ? 'Consulta de Erna por ' + n.canal + ' · ' : 'Notificación no segura detectada en el celular de Erna · ') + n.fecha + ' · ' + RIESGO_TEXTO[n.riesgo] + '.' }),
        crear('dl', { class: 'ficha-datos' }, datos),
        crear('div', { class: 'btn-group' }, [
          crear('button', { type: 'button', class: 'btn btn--lg ' + (ok ? 'btn--success' : 'btn--danger'), 'data-validar': n.id, 'aria-disabled': ok ? 'true' : null }, [
            icono(ok ? 'check_circle' : 'gpp_good'), ok ? '✓ Validación enviada con éxito' : 'Validar Bloqueo y Advertir']),
          crear('a', { class: 'btn btn--secondary btn--lg', href: 'tel:+51912345678' }, [icono('call'), 'Llamar a Erna ahora'])
        ])
      ])]);
    }

    /* Fichas espejo: llegan en vivo desde el chat, la app y el Bot (HU-022) */
    function fichasEspejo() {
      return store.get('cc_fichas_espejo', []).map((f) => ({
        id: f.id, espejo: true, estado: f.estado, riesgo: 'financiero', seguro: false, remitente: f.remitente, canal: f.canal, amenaza: f.amenaza,
        mensajeClave: f.mensajeClave, dominio: f.dominio, accion: f.accion, titulo: f.amenaza, fecha: fechaLarga(f.fecha), iso: f.fecha
      }));
    }

    function pintarEspejo() {
      const nueva = fichasEspejo().find((f) => f.estado === 'pendiente' && Date.now() - Date.parse(f.iso) < 120000);
      $('#alerta-espejo').hidden = !nueva;
      $('#alerta-espejo-texto').textContent = nueva ? 'ALERTA CRÍTICA ESPEJO: Se detectó un intento de estafa financiera hace unos segundos' : '';
      const n = store.get('cc_privacidad_protegidas', 0);
      $('#privacidad-contador').textContent = n + (n === 1 ? ' consulta cotidiana o segura fue procesada' : ' consultas cotidianas o seguras fueron procesadas') + ' en privado en el celular de Erna (0 chats expuestos)';
      pintarFichas();
    }

    function pintarFichas() {
      const espejo = fichasEspejo();
      const fichas = espejo.concat(NOTIFICACIONES.filter((n) => !n.seguro)).filter((n) => n.riesgo === filtroRiesgo);
      listaFichas.replaceChildren.apply(listaFichas, fichas.map(crearFicha));
      $('#kpi-alertas').textContent = String(NOTIFICACIONES.filter((n) => !n.seguro && n.riesgo === 'financiero' && validadas.indexOf(n.id) < 0).length + espejo.filter((f) => f.estado === 'pendiente').length);
    }

    $$('[data-filtro-riesgo]').forEach((b) => b.addEventListener('click', () => {
      filtroRiesgo = b.dataset.filtroRiesgo;
      $$('[data-filtro-riesgo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      pintarFichas();
      const n = $$('#lista-fichas > li').length;
      anunciar($('#familiar-status'), 'Mostrando ' + n + (n === 1 ? ' ficha de ' : ' fichas de ') + RIESGO_TEXTO[filtroRiesgo].toLowerCase() + '.');
    }));

    listaFichas.addEventListener('click', (e) => {
      if (e.target.closest('[data-dominio]')) { anunciar($('#familiar-status'), 'Por seguridad bloqueamos este enlace: no se puede abrir.'); return; }
      const b = e.target.closest('[data-validar]');
      if (!b || b.getAttribute('aria-disabled') === 'true') return;
      const deEspejo = store.get('cc_fichas_espejo', []);
      if (deEspejo.some((f) => f.id === b.dataset.validar)) {
        deEspejo.forEach((f) => { if (f.id === b.dataset.validar) f.estado = 'protegida'; });
        store.set('cc_fichas_espejo', deEspejo);
      } else {
        validadas.push(b.dataset.validar);
        store.set('cc_fichas_validadas', validadas);
      }
      avisarChat(primerNombre(store.get('cc_app_familiar', { nombre: 'Carlos Quispe' }).nombre) + ' confirmó que es una estafa y validó el bloqueo. ¡Estás protegida!');
      pintarEspejo();
      const nuevo = $('[data-validar="' + b.dataset.validar + '"]');
      if (nuevo) nuevo.focus();
      anunciar($('#familiar-status'), 'Bloqueo validado. Enviamos el aviso al chat de Erna y el remitente quedó bloqueado.');
    });
    pintarEspejo();
    $('#main').classList.remove('js-cargando');
    window.addEventListener('storage', (e) => { if (['cc_fichas_espejo', 'cc_privacidad_protegidas'].indexOf(e.key) >= 0) pintarEspejo(); });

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
      const paso = $('#rescate-paso2');
      $('#rescate-paso2-texto').textContent = 'Paso 2 de 2: enviamos una solicitud (simulada) a ' + nuevo.nombre + ' al +51 ' + formatearTelefono(nuevo.telefono) + '. Falta su confirmación.';
      paso.hidden = false;
      pendiente = nuevo;
      $('#btn-rescate-confirmar').focus();
    });
    let pendiente = null;
    $('#btn-rescate-confirmar').addEventListener('click', () => {
      if (!pendiente) return;
      const nuevo = pendiente;
      pendiente = null;
      const guardados = store.get('cc_rescate', []);
      guardados.push(nuevo);
      store.set('cc_rescate', guardados);
      store.set('cc_app_familiar', { nombre: nuevo.nombre, telefono: nuevo.telefono });
      avisarChat(nuevo.nombre + ' aceptó y ahora es tu familiar de confianza.');
      agregarRescate(nuevo);
      $('#rescate-paso2').hidden = true;
      form.reset();
      [nombre, telefono].forEach((c) => { delete c.dataset.tocado; c.removeAttribute('aria-invalid'); });
      anunciar($('#rescate-status'), 'Listo: ' + nuevo.nombre + ' y Erna ya están vinculados. Les avisamos a los dos.');
    });
  }

  /* ---------------------------------------------------------------------
     8. PANEL DEL MODERADOR
     --------------------------------------------------------------------- */
  const TAREAS = {
    t1: { titulo: 'Cadena: “corte de agua” en Lima', tipoAlerta: 'bulo', medio: 'texto', salud: false },
    t2: { titulo: 'Imagen de “bono” con el logo del Estado', tipoAlerta: 'estafa', medio: 'imagen', salud: false },
    t3: { titulo: 'Video de un “médico” que vende una cura para la diabetes', tipoAlerta: 'bulo', medio: 'video', salud: true },
    t4: { titulo: 'Audio de un “nieto detenido” que pide dinero', tipoAlerta: 'estafa', medio: 'audio', salud: false },
    t5: { titulo: 'SMS de paquete retenido por S/ 2', tipoAlerta: 'estafa', medio: 'texto', salud: false },
    t6: { titulo: 'Presentador de TV que anuncia una “inversión segura”', tipoAlerta: 'estafa', medio: 'video', salud: false }
  };

  /* Fotogramas de ejemplo: segundo y lo que el moderador debe mirar (HU-033). */
  const FOTOGRAMAS = {
    t2: [{ seg: null, etiqueta: 'Logo borroso y página que no es gob.pe', rotulo: 'BONO S/ 700' }],
    t3: [
      { seg: 2, etiqueta: 'Rostro: sin señales raras' },
      { seg: 7, etiqueta: 'Rostro: los labios no siguen la voz', boca: true },
      { seg: 12, etiqueta: 'Producto: no se ve registro sanitario', producto: true },
      { seg: 18, etiqueta: 'Rótulo: promete curar en 7 días', rotulo: 'CURA EN 7 DÍAS' },
      { seg: 24, etiqueta: 'Rostro: el borde cambia de forma', borde: true },
      { seg: 31, etiqueta: 'Rótulo: presiona para comprar ya', rotulo: 'LLAMA YA', final: true }
    ],
    t6: [
      { seg: 3, etiqueta: 'Rostro: presentador de frente' },
      { seg: 9, etiqueta: 'Rostro: casi no parpadea', borde: true },
      { seg: 15, etiqueta: 'Rótulo: promete ganar dinero fácil', rotulo: 'GANA S/ 500 AL DÍA' },
      { seg: 22, etiqueta: 'Rostro: la boca se ve borrosa', boca: true },
      { seg: 30, etiqueta: 'Logo: no es el del canal', producto: true },
      { seg: 38, etiqueta: 'Rótulo: pide escribir por WhatsApp', rotulo: 'ESCRÍBENOS', final: true }
    ]
  };

  /* Coincidencias de ejemplo de la búsqueda inversa (HU-034). */
  const BUSQUEDAS = {
    t2: [
      { fecha: '2024-05-10', sitio: 'Red social (ejemplo)', nota: 'La misma imagen con otro monto.' },
      { fecha: '2021-09-22', sitio: 'Página de noticias (ejemplo)', nota: 'Primera vez que apareció. Ya la habían desmentido.' }
    ],
    t3: [
      { fecha: '2026-11-20', sitio: 'Grupo público de Facebook (ejemplo)', nota: 'Es la versión que hoy se reenvía.' },
      { fecha: '2019-03-14', sitio: 'Canal de noticias de otro país (ejemplo)', nota: 'Video original: hablaba de deporte, no de salud.' },
      { fecha: '2023-08-02', sitio: 'Página de videos (ejemplo)', nota: 'Le cambiaron la voz y agregaron el producto.' }
    ],
    t6: [
      { fecha: '2025-06-18', sitio: 'Anuncio en red social (ejemplo)', nota: 'Le agregaron la promesa de ganar dinero.' },
      { fecha: '2022-01-30', sitio: 'Noticiero de televisión (ejemplo)', nota: 'Video original: daba el reporte del clima.' }
    ]
  };
  const SIN_COINCIDENCIAS = { t3: [4], t6: [2] };

  /** Coincidencias de un fotograma, de la más antigua a la más reciente. Vacío = contenido inédito. */
  function busquedaInversa(caso, indice) {
    if (!BUSQUEDAS[caso] || (SIN_COINCIDENCIAS[caso] || []).indexOf(indice) >= 0) return [];
    return BUSQUEDAS[caso].slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  }

  /* Avisos reales, con enlace revisado el 2 de diciembre de 2026 (HU-036). */
  const ALERTAS_SALUD = [
    { entidad: 'Digemid', titulo: 'Digemid y Policía intervienen a supuesto médico que prometía curar diabetes, cáncer y sida', fecha: '14 de octubre de 2012',
      url: 'https://www.gob.pe/institucion/minsa/noticias/34780-digemid-y-policia-intervienen-a-supuesto-medico-que-prometia-curar-diabetes-cancer-y-sida' },
    { entidad: 'Minsa', titulo: 'Población debe verificar que productos naturales cuenten con registro sanitario', fecha: '27 de setiembre de 2012',
      url: 'https://www.gob.pe/institucion/minsa/noticias/68246-poblacion-debe-verificar-que-productos-naturales-cuenten-con-registro-sanitario-sino-podrian-ser-daninas' },
    { entidad: 'EsSalud', titulo: 'EsSalud alerta que automedicación pone en riesgo los riñones', fecha: '24 de setiembre de 2026',
      url: 'https://www.gob.pe/institucion/essalud/noticias/1448781-essalud-alerta-que-automedicacion-pone-en-riesgo-los-rinones' }
  ];

  const MEDICOS_EJEMPLO = [
    { nombre: 'Luis Pérez', habilitado: true },
    { nombre: 'Carlos Méndez', habilitado: false }
  ];

  /** Busca un médico entre los nombres de ejemplo. De un nombre real no afirma nada. */
  function buscarMedico(texto) {
    const n = normalizar(texto).replace(/\b(dr|dra|doctor|doctora)\b\.?/g, ' ').replace(/[^a-zñ ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!n) return { estado: 'vacio' };
    const m = MEDICOS_EJEMPLO.find((x) => normalizar(x.nombre) === n);
    if (!m) return { estado: 'no-esta' };
    return { estado: m.habilitado ? 'habilitado' : 'no-registrado', nombre: m.nombre };
  }

  const JERGAS = [
    { re: /\bphishings?\b/gi, termino: 'phishing', sencillo: 'engaño para robar tus datos', plural: 'engaños para robar tus datos' },
    { re: /\bdeep[\s-]?fakes?\b/gi, termino: 'deepfake', sencillo: 'video falso', plural: 'videos falsos' },
    { re: /\bmalwares?\b/gi, termino: 'malware', sencillo: 'programa dañino', plural: 'programas dañinos' },
    { re: /\btroyanos?\b/gi, termino: 'troyano', sencillo: 'programa espía', plural: 'programas espía' },
    { re: /\balgoritmos?\b/gi, termino: 'algoritmo', sencillo: 'programa', plural: 'programas' },
    { re: /\burls?\b/gi, termino: 'URL', sencillo: 'página web', plural: 'páginas web' }
  ];
  const TEXTO_TECNICO = 'Esto es un phishing. Usa un deepfake. Trae un malware. El algoritmo te lleva a una URL falsa.';

  /** Devuelve las jergas técnicas presentes en el texto. HU-042. */
  function detectarJergas(texto) {
    return JERGAS.filter((j) => { j.re.lastIndex = 0; return j.re.test(String(texto || '')); });
  }

  /** Cambia las jergas por palabras sencillas (todas, o solo la que se indica). HU-042. */
  function cambiarJergas(texto, termino) {
    let salida = String(texto || '');
    JERGAS.filter((j) => !termino || j.termino === termino).forEach((j) => {
      salida = salida.replace(j.re, (hallado, lugar, todo) => {
        const nueva = /s$/i.test(hallado) ? j.plural : j.sencillo;
        const iniciaFrase = /(^|[.!?¡¿:]\s*)$/.test(todo.slice(0, lugar)) && /^[A-ZÁÉÍÓÚ]/.test(hallado);
        return iniciaFrase ? nueva.charAt(0).toUpperCase() + nueva.slice(1) : nueva;
      });
    });
    return salida;
  }

  /** Parte el texto en trozos; los que son jerga llevan su término (para subrayarlos). */
  function partirPorJergas(texto) {
    const re = new RegExp(JERGAS.map((j) => j.re.source).join('|'), 'gi');
    const trozos = [];
    let fin = 0;
    let m;
    while ((m = re.exec(texto))) {
      if (m.index > fin) trozos.push({ texto: texto.slice(fin, m.index), jerga: false });
      trozos.push({ texto: m[0], jerga: true });
      fin = m.index + m[0].length;
    }
    if (fin < texto.length) trozos.push({ texto: texto.slice(fin), jerga: false });
    return trozos;
  }

  /** Sílabas de una palabra en español: cuenta vocales y separa los hiatos. */
  function contarSilabas(palabra) {
    const p = String(palabra || '').toLowerCase().replace(/y$/, 'i');
    const grupos = p.match(/[aeiouáéíóúü]+/g) || [];
    const fuerte = (c) => 'aeoáéó'.indexOf(c) >= 0;
    const tilde = (c) => 'íú'.indexOf(c) >= 0;
    const total = grupos.reduce((suma, g) => {
      let n = 1;
      for (let i = 1; i < g.length; i += 1) {
        const a = g[i - 1];
        const b = g[i];
        if ((fuerte(a) && fuerte(b)) || (tilde(a) && fuerte(b)) || (fuerte(a) && tilde(b))) n += 1;
      }
      return suma + n;
    }, 0);
    return Math.max(1, total);
  }

  /** Índice de lectura fácil Flesch-Szigriszt, de 0 a 100. HU-042. */
  function indiceLegibilidad(texto) {
    const t = String(texto || '');
    const palabras = t.match(/[a-záéíóúüñ0-9]+/gi) || [];
    if (!palabras.length) return 0;
    const frases = t.split(/[.!?…\n]+/).filter((f) => /[a-záéíóúüñ0-9]/i.test(f)).length || 1;
    const silabas = palabras.reduce((s, p) => s + contarSilabas(p), 0);
    const indice = 206.835 - 62.3 * (silabas / palabras.length) - palabras.length / frases;
    return Math.round(Math.min(100, Math.max(0, indice)) * 10) / 10;
  }

  /** Segundos donde se toma cada fotograma: de 6 a 8, repartidos por todo el video. HU-033. */
  function momentosDeVideo(duracion) {
    if (!(duracion > 0) || !isFinite(duracion)) return [];
    const n = duracion < 20 ? 6 : (duracion < 60 ? 7 : 8);
    return Array.from({ length: n }, (x, i) => ((i + 0.5) * duracion) / n);
  }

  const minutoSegundo = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  /** Nombre de un fotograma: su segundo (con décimas si el video es corto). */
  const nombreFotograma = (f) => (f.seg === null ? 'Imagen del caso' : minutoSegundo(f.seg) + (f.corto ? ',' + Math.floor((f.seg * 10) % 10) : ''));

  /** Dibuja un fotograma de ejemplo. No usa fotos de personas reales. */
  function dibujarFotograma(datos, caso) {
    const c = crear('canvas', { width: '1280', height: '720' });
    const x = c.getContext('2d');
    const caja = (color, a, b, ancho, alto) => { x.fillStyle = color; x.fillRect(a, b, ancho, alto); };
    const ovalo = (color, a, b, rx, ry) => { x.fillStyle = color; x.beginPath(); x.ellipse(a, b, rx, ry, 0, 0, Math.PI * 2); x.fill(); };
    caja(caso === 't6' ? '#163B66' : '#1E3A5F', 0, 0, 1280, 720);
    if (caso === 't2' || datos.final) {
      caja('#FFFFFF', 160, 150, 960, 420);
      caja('#0F2A4A', 160, 150, 960, 90);
      ovalo('#B78103', 220, 195, 30, 30);
    } else {
      caja(caso === 't6' ? '#0F2A4A' : '#2C5282', 80, 70, 420, 320);
      ovalo('#E2E8F0', 640, 640, 250, 210);
      ovalo(datos.borde ? '#D9BC9C' : '#E2C7A9', datos.borde ? 660 : 640, 320, datos.borde ? 150 : 130, 160);
      ovalo('#1E293B', 590, 290, 14, 14);
      ovalo('#1E293B', 690, 290, 14, 14);
      if (datos.boca) ovalo('#7A3E2B', 662, 400, 52, 30); else caja('#7A3E2B', 600, 392, 80, 14);
    }
    if (datos.producto) { caja('#FFFFFF', 880, 240, 240, 330); caja('#C62828', 910, 290, 180, 40); caja('#64748B', 910, 360, 180, 18); }
    if (datos.rotulo) {
      const sobreBlanco = datos.final || caso === 't2';
      if (!sobreBlanco) caja('#C62828', 0, 560, 1280, 120);
      x.fillStyle = sobreBlanco ? '#0F2A4A' : '#FFFFFF';
      x.font = '700 72px Inter, Arial, sans-serif';
      x.textAlign = 'center';
      x.fillText(datos.rotulo, 640, sobreBlanco ? 420 : 645);
    }
    x.fillStyle = '#FFFFFF';
    x.font = '600 34px Inter, Arial, sans-serif';
    x.textAlign = 'left';
    x.fillText('EJEMPLO' + (datos.seg === null ? '' : ' · ' + minutoSegundo(datos.seg)), 30, 52);
    return c;
  }

  /** Espera un evento del video; falla si hay error o si se demora. */
  function esperarVideo(video, evento, limite) {
    return new Promise((bien, mal) => {
      const reloj = window.setTimeout(() => terminar(mal, new Error('lento')), Math.max(1, limite));
      const ok = () => terminar(bien);
      const error = () => terminar(mal, new Error('danado'));
      function terminar(fn, valor) {
        window.clearTimeout(reloj);
        video.removeEventListener(evento, ok);
        video.removeEventListener('error', error);
        fn(valor);
      }
      video.addEventListener(evento, ok);
      video.addEventListener('error', error);
    });
  }

  /** Saca fotogramas de un video de la computadora, en 10 s como máximo. Nada sale del navegador. HU-033. */
  async function extraerDeArchivo(archivo, avance) {
    if (!/\.(mp4|webm)$/i.test(archivo.name)) throw new Error('tipo');
    if (!archivo.size) throw new Error('danado');
    const fin = Date.now() + 10000;
    const queda = () => fin - Date.now();
    const video = crear('video', { preload: 'auto', playsinline: true });
    const direccion = URL.createObjectURL(archivo);
    video.muted = true;
    try {
      const listo = esperarVideo(video, 'loadeddata', queda());
      video.src = direccion;
      await listo;
      if (!isFinite(video.duration)) { // algunos .webm no traen la duración: se averigua yendo al final
        const alFinal = esperarVideo(video, 'seeked', queda());
        video.currentTime = 1e7;
        await alFinal;
      }
      const momentos = momentosDeVideo(isFinite(video.duration) ? video.duration : video.currentTime);
      if (!momentos.length || !video.videoWidth) throw new Error('danado');
      const escala = Math.min(1, 1280 / video.videoWidth);
      const salida = [];
      for (let i = 0; i < momentos.length; i += 1) {
        const llego = esperarVideo(video, 'seeked', queda());
        video.currentTime = momentos[i];
        await llego;
        const c = crear('canvas', { width: String(Math.round(video.videoWidth * escala)), height: String(Math.round(video.videoHeight * escala)) });
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        salida.push({ canvas: c, seg: momentos[i], corto: video.duration < 20, etiqueta: 'Fotograma ' + (i + 1) + ' de ' + momentos.length });
        avance((i + 1) / momentos.length);
      }
      return salida;
    } finally {
      video.removeAttribute('src');
      URL.revokeObjectURL(direccion);
    }
  }

  function descargarFotograma(f) {
    f.canvas.toBlob((blob) => {
      if (!blob) return;
      const direccion = URL.createObjectURL(blob);
      const a = crear('a', { href: direccion, download: 'fotograma-' + nombreFotograma(f).replace(/[^0-9a-z]+/gi, '-').toLowerCase() + '.png' });
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(direccion), 2000);
    }, 'image/png');
  }

  /* Consulta de ejemplo que llega desde la app aunque aún no se haya enviado ninguna. */
  const CONSULTA_MOD_DEMO = {
    id: 'demo', estado: 'pendiente', fecha: '2026-11-28T09:15:00',
    texto: 'Me escribieron que gané un sorteo de una tienda y que debo pagar S/ 15 por el envío del premio. ¿Es real?'
  };

  /* Reservas compartidas entre pestañas: evitan que dos moderadores revisen lo mismo (HU-038). */
  const CLAVE_RESERVAS = 'cc_reservas_mod';
  const MiReserva = {
    leer() { try { return JSON.parse(window.sessionStorage.getItem('cc_mi_reserva')); } catch (e) { return null; } },
    guardar(r) { try { if (r) window.sessionStorage.setItem('cc_mi_reserva', JSON.stringify(r)); else window.sessionStorage.removeItem('cc_mi_reserva'); } catch (e) { /* sin almacenamiento */ } }
  };
  function reservasVigentes() {
    const r = store.get(CLAVE_RESERVAS, {});
    Object.keys(r).forEach((id) => { if (!r[id] || r[id].fin <= Date.now()) delete r[id]; });
    return r;
  }

  function initPanelModerador() {
    mostrarUsuarioSesion('Ana Torres');
    const PESTANA = 'p' + Date.now() + Math.random();
    const estadoCola = $('#cola-status');
    const estadoReserva = $('#reserva-status');
    const resueltas = {};
    let reserva = null;
    let timer = null;
    let filtro = 'todos';
    let fotogramas = [];
    let turno = 0; // cambia al soltar un caso o pedir otra extracción: descarta las que quedaron a medias

    /* ---------- Cola (HU-037) ---------- */
    // Consultas enviadas desde la app y rumores sin confirmar del verificador
    function agregarConsulta(c) {
      const id = 'c' + c.id;
      if (TAREAS[id]) return false;
      TAREAS[id] = { titulo: (c.anonima ? 'Rumor sin confirmar: ' : 'Consulta de Erna: ') + resumir(c.texto), tipoAlerta: c.anonima ? 'bulo' : 'consulta', medio: 'texto', salud: false, consulta: c };
      $('#lista-tareas').prepend(crear('li', { 'data-min': '5' }, [
        crear('article', { class: 'task-card task-card--consulta', id: 'tarea-' + id }, [
          crear('span', { class: 'task-card__icon' }, [icono('elderly')]),
          crear('div', null, [
            crear('h3', { text: c.anonima ? 'Rumor sin confirmar' : 'Consulta de Erna desde la app' }),
            crear('p', { text: '“' + c.texto + '”' }),
            crear('div', { class: 'task-card__tags' }, [
              crear('span', { class: 'badge badge--info', text: '5 min' }),
              crear('span', { class: 'badge badge--neutral', text: 'Viralidad: sin medir' }),
              crear('span', { class: 'badge badge--neutral', text: c.anonima ? 'Tema: rumor' : 'Tema: consulta' }),
              crear('span', { class: 'badge badge--dudoso', text: c.anonima ? 'Enviado por el verificador, sin nombre' : 'Consulta del adulto mayor' })
            ])
          ]),
          crear('button', { type: 'button', class: 'btn btn--primary btn--aceptar', 'data-aceptar': id, text: 'Aceptar Caso' })
        ])
      ]));
      return true;
    }

    function cargarConsultas() {
      return store.get('cc_consultas_moderador', []).filter((c) => c.estado === 'pendiente').map(agregarConsulta).filter(Boolean).length;
    }

    function aplicarFiltro() {
      let visibles = 0;
      $$('#lista-tareas > li').forEach((li) => {
        li.hidden = filtro !== 'todos' && li.dataset.min !== filtro;
        if (!li.hidden) visibles += 1;
      });
      $('#tareas-vacio').hidden = visibles > 0;
      return visibles;
    }

    agregarConsulta(CONSULTA_MOD_DEMO);
    cargarConsultas();

    $$('[data-filtro-min]').forEach((b) => b.addEventListener('click', () => {
      filtro = b.dataset.filtroMin;
      $$('[data-filtro-min]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const n = aplicarFiltro();
      anunciar(estadoCola, 'Mostrando ' + n + (n === 1 ? ' caso' : ' casos') + (filtro === 'todos' ? '.' : ' de ' + filtro + ' minutos.'));
    }));

    /* ---------- Guía de 3 pasos ---------- */
    function pintarPaso() {
      const paso = !reserva ? '1' : (conclusion.value.trim() || explicacion.value.trim() ? '3' : '2');
      $$('[data-paso]').forEach((li) => {
        if (li.dataset.paso === paso) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
    }

    /* ---------- Reserva de 20 minutos (HU-038) ---------- */
    const AVISOS = { 600: 'Quedan 10 minutos para este caso.', 300: 'Quedan 5 minutos para este caso.', 60: 'Queda 1 minuto para este caso.' };

    function tic() {
      const seg = Math.ceil(Math.max(0, reserva.fin - Date.now()) / 1000);
      const reloj = $('#reserva-timer');
      reloj.textContent = minutoSegundo(seg);
      reloj.classList.toggle('timer--low', seg <= 300);
      if (AVISOS[seg] && reserva.ultimoAviso !== seg) { reserva.ultimoAviso = seg; anunciar(estadoReserva, AVISOS[seg]); }
      if (seg <= 0) liberar('Se acabó el tiempo. El caso volvió a la cola.');
    }

    function botonDe(id) { return $('[data-aceptar="' + id + '"]'); }

    function pintarBoton(id) {
      const b = botonDe(id);
      if (!b) return;
      const otra = reservasVigentes()[id];
      const mia = reserva && reserva.id === id;
      const ajena = !mia && otra && otra.pestana !== PESTANA;
      b.textContent = resueltas[id] ? 'Resuelto ✓' : (mia ? 'Reservado por ti' : (ajena ? 'Lo revisa otro moderador' : 'Aceptar Caso'));
      if (resueltas[id] || mia || ajena) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      $('#tarea-' + id).classList.toggle('task-card--reservada', !!mia);
      $('#tarea-' + id).classList.toggle('task-card--resuelta', !!resueltas[id]);
    }
    function pintarBotones() { Object.keys(TAREAS).forEach(pintarBoton); }

    function anotarReserva(id, datos) {
      const r = reservasVigentes();
      if (datos) r[id] = datos; else if (r[id] && r[id].pestana === PESTANA) delete r[id];
      store.set(CLAVE_RESERVAS, r);
    }

    function reservar(id, fin) {
      const t = TAREAS[id];
      reserva = { id: id, fin: fin || Date.now() + 20 * 60 * 1000, ultimoAviso: null };
      anotarReserva(id, { fin: reserva.fin, pestana: PESTANA });
      MiReserva.guardar({ id: id, fin: reserva.fin });
      pintarBotones();
      $('#reserva-vacia').hidden = true;
      $('#reserva-activa').hidden = false;
      $('#reserva-titulo').textContent = t.titulo;
      $('#tools-vacio').hidden = true;
      $('#tools-activas').hidden = false;
      $('#tools-video').hidden = t.medio !== 'video';
      $('#tools-sin-imagen').hidden = t.medio === 'video' || t.medio === 'imagen';
      ponerFotogramas(t.medio === 'imagen' ? deEjemplo(id) : []);
      pintarAlertasSalud(t.salud);
      $('#ver-caso').value = t.titulo;
      pintarPaso();
      tic();
      timer = window.setInterval(tic, 1000);
      anunciar(estadoReserva, 'Caso reservado por 20 minutos: ' + t.titulo + '.');
    }

    function liberar(mensaje) {
      if (!reserva) return;
      window.clearInterval(timer);
      timer = null;
      turno += 1;
      const id = reserva.id;
      reserva = null;
      anotarReserva(id, null);
      MiReserva.guardar(null);
      pintarBotones();
      $('#reserva-activa').hidden = true;
      $('#reserva-vacia').hidden = false;
      $('#tools-activas').hidden = true;
      $('#tools-vacio').hidden = false;
      progreso.hidden = true;
      campoVideo.value = '';
      marcarCampo(campoVideo, $('#video-error'), '');
      ponerFotogramas([]);
      pintarAlertasSalud(false);
      $('#ver-caso').value = 'Acepta un caso de la cola';
      pintarPaso();
      if (mensaje) anunciar(estadoReserva, mensaje);
    }

    $('#lista-tareas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-aceptar]');
      if (!b) return;
      const id = b.dataset.aceptar;
      const otra = reservasVigentes()[id];
      if (resueltas[id]) { anunciar(estadoCola, 'Este caso ya fue resuelto.'); return; }
      if (reserva && reserva.id === id) { anunciar(estadoCola, 'Este caso ya está reservado para ti.'); return; }
      if (otra && otra.pestana !== PESTANA) { pintarBotones(); anunciar(estadoCola, 'Otro moderador está revisando este caso.'); return; }
      if (reserva) { anunciar(estadoCola, 'Ya tienes un caso reservado. Termínalo o libéralo antes de aceptar otro.'); return; }
      reservar(id);
    });
    $('#btn-liberar').addEventListener('click', () => { liberar('Liberaste el caso. Volvió a la cola.'); $('#reserva-title').setAttribute('tabindex', '-1'); $('#reserva-title').focus(); });
    $$('[data-cerrar-sesion]').forEach((b) => b.addEventListener('click', () => liberar('')));
    // Al salir de la página el caso queda libre para otros; al volver en la misma pestaña se recupera.
    window.addEventListener('pagehide', () => { if (reserva) anotarReserva(reserva.id, null); });
    window.addEventListener('pageshow', (e) => { if (e.persisted && reserva) anotarReserva(reserva.id, { fin: reserva.fin, pestana: PESTANA }); });
    window.addEventListener('storage', (e) => {
      if (e.key === CLAVE_RESERVAS || e.key === null) pintarBotones();
      if (e.key === 'cc_consultas_moderador' && cargarConsultas()) {
        aplicarFiltro();
        anunciar(estadoCola, 'Llegó un caso nuevo a la cola.');
      }
    });

    /* ---------- Fotogramas (HU-033) ---------- */
    const progreso = $('#frames-progreso');
    const relleno = $('#frames-progreso-relleno');
    const estadoFrames = $('#frames-status');
    const campoVideo = $('#video-archivo');

    function deEjemplo(caso) {
      return (FOTOGRAMAS[caso] || []).map((f, i) => ({ canvas: dibujarFotograma(f, caso), seg: f.seg, etiqueta: f.etiqueta, caso: caso, indice: i }));
    }

    function ponerFotogramas(lista) {
      fotogramas = lista;
      const ul = $('#frames-lista');
      ul.hidden = !lista.length;
      ul.replaceChildren.apply(ul, lista.map((f, i) => {
        const nombre = nombreFotograma(f);
        f.canvas.setAttribute('role', 'img');
        f.canvas.setAttribute('aria-label', nombre + '. ' + f.etiqueta);
        const boton = (accion, ic, texto) => crear('button', { type: 'button', class: 'btn btn--secondary btn--sm btn--block', 'data-frame-accion': accion, 'data-frame': String(i) },
          [icono(ic), crear('span', null, [texto, crear('span', { class: 'sr-only', text: ': ' + nombre })])]);
        return crear('li', { class: 'frame' }, [
          f.canvas,
          crear('p', { class: 'frame__texto' }, [crear('strong', { text: nombre }), ' · ' + f.etiqueta]),
          crear('div', { class: 'frame__botones' }, [boton('ampliar', 'zoom_in', 'Ampliar HD'), boton('descargar', 'download', 'Descargar'), boton('buscar', 'image_search', 'Búsqueda Inversa')])
        ]);
      }));
    }

    function mostrarAvance(parte) {
      const pct = Math.round(parte * 100);
      relleno.style.width = pct + '%';
      progreso.setAttribute('aria-valuenow', String(pct));
    }

    $('#btn-extraer').addEventListener('click', () => {
      if (!reserva) return;
      turno += 1;
      const mio = turno;
      const caso = reserva.id;
      ponerFotogramas([]);
      progreso.hidden = false;
      anunciar(estadoFrames, 'Extrayendo fotogramas…');
      animarProgreso(progreso, relleno, 900, () => {
        if (mio !== turno) return;
        progreso.hidden = true;
        ponerFotogramas(deEjemplo(caso));
        anunciar(estadoFrames, 'Listo: ' + fotogramas.length + ' fotogramas del video de ejemplo.');
      });
    });

    const ERRORES_VIDEO = {
      tipo: 'Elige un video que termine en .mp4 o .webm.',
      danado: 'No pudimos abrir este video. Puede estar dañado: prueba con otro.',
      lento: 'Este video demora mucho. Prueba con uno más corto.'
    };
    campoVideo.addEventListener('change', () => {
      const archivo = campoVideo.files[0];
      if (!archivo) return;
      turno += 1;
      const mio = turno;
      marcarCampo(campoVideo, $('#video-error'), '');
      ponerFotogramas([]);
      mostrarAvance(0);
      progreso.hidden = false;
      anunciar(estadoFrames, 'Extrayendo fotogramas de tu video…');
      extraerDeArchivo(archivo, (p) => { if (mio === turno) mostrarAvance(p); }).then((lista) => {
        if (mio !== turno) return;
        ponerFotogramas(lista.map((f, i) => Object.assign(f, { caso: 'propio', indice: i })));
        anunciar(estadoFrames, 'Listo: ' + lista.length + ' fotogramas de tu video.');
      }).catch((e) => {
        if (mio !== turno) return;
        marcarCampo(campoVideo, $('#video-error'), ERRORES_VIDEO[e.message] || ERRORES_VIDEO.danado);
        anunciar(estadoFrames, 'No se pudieron sacar fotogramas.');
      }).then(() => { if (mio === turno) progreso.hidden = true; });
    });

    /* Lupa */
    const dlgFoto = $('#dlg-fotograma');
    let zoom = 1;
    let enLupa = null;
    function ponerZoom(z) {
      zoom = Math.min(4, Math.max(1, z));
      const c = $('#lupa canvas');
      if (c) c.style.width = (zoom * 100) + '%';
      $('#lupa-nivel').textContent = zoom + '×';
    }
    function copiar(canvas, ancho) {
      const alto = Math.round((canvas.height / canvas.width) * ancho);
      const c = crear('canvas', { width: String(ancho), height: String(alto), role: 'img', 'aria-label': canvas.getAttribute('aria-label') });
      c.getContext('2d').drawImage(canvas, 0, 0, ancho, alto);
      return c;
    }
    $('#btn-acercar').addEventListener('click', () => ponerZoom(zoom + 1));
    $('#btn-alejar').addEventListener('click', () => ponerZoom(zoom - 1));
    $('#btn-lupa-descargar').addEventListener('click', () => { if (enLupa) descargarFotograma(enLupa); });

    /* ---------- Búsqueda inversa en la barra lateral (HU-034) ---------- */
    function abrirBusqueda(f, disparador) {
      const r = busquedaInversa(f.caso, f.indice);
      const caja = $('#busqueda-resultado');
      caja.replaceChildren(crear('p', { text: 'Buscando…' }));
      abrirDialogo($('#dlg-busqueda'), disparador);
      window.setTimeout(() => {
        if (!r.length) {
          caja.replaceChildren(
            crear('div', { class: 'callout callout--warning' }, [icono('new_releases'), crear('div', null, [
              crear('p', null, [crear('strong', { text: 'Sin coincidencias: contenido inédito.' })]),
              crear('p', { class: 'mb-0', text: 'Puede ser nuevo o estar hecho por computadora. Revísalo con más cuidado.' })
            ])]),
            crear('p', { class: 'mb-0' }, ['Para buscar en internet, descarga el fotograma y súbelo a ', crear('a', { href: 'https://images.google.com/', target: '_blank', rel: 'noopener' }, ['Google Imágenes', crear('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' })]), '.'])
          );
          return;
        }
        caja.replaceChildren(
          crear('p', null, [crear('strong', { text: r.length + ' coincidencias' }), ', de la más antigua a la más reciente:']),
          crear('ol', { class: 'hallazgos' }, r.map((h, i) => crear('li', { class: 'hallazgo' + (i === 0 ? ' hallazgo--antiguo' : '') }, [
            copiar(f.canvas, 160),
            crear('div', null, [
              i === 0 ? crear('p', { class: 'hallazgo__sello' }, [icono('history'), 'Fecha más antigua']) : null,
              crear('p', { class: 'hallazgo__fecha' }, [crear('time', { datetime: h.fecha, text: fechaLarga(h.fecha + 'T12:00:00') })]),
              crear('p', { text: h.sitio }),
              crear('p', { class: 'mb-0', text: h.nota })
            ])
          ])))
        );
      }, 600);
    }

    $('#frames-lista').addEventListener('click', (e) => {
      const b = e.target.closest('[data-frame-accion]');
      if (!b) return;
      const f = fotogramas[Number(b.dataset.frame)];
      if (b.dataset.frameAccion === 'descargar') { descargarFotograma(f); anunciar(estadoFrames, 'Fotograma descargado.'); return; }
      if (b.dataset.frameAccion === 'buscar') { abrirBusqueda(f, b); return; }
      enLupa = f;
      $('#lupa').replaceChildren(copiar(f.canvas, f.canvas.width));
      $('#lupa-titulo').textContent = (f.seg === null ? '' : 'Fotograma ') + nombreFotograma(f);
      $('#lupa-texto').textContent = f.etiqueta;
      ponerZoom(1);
      abrirDialogo(dlgFoto, b);
    });

    /* ---------- Fuentes de salud (HU-036) ---------- */
    const adjuntas = [];
    function pintarAlertasSalud(ver) {
      const ul = $('#salud-lista');
      $('#btn-salud').hidden = ver;
      ul.hidden = !ver;
      ul.replaceChildren.apply(ul, !ver ? [] : ALERTAS_SALUD.map((a, i) => crear('li', { class: 'item-row' }, [
        crear('div', { class: 'item-row__top' }, [crear('span', { class: 'badge badge--info', text: a.entidad }), crear('span', { class: 'field__hint', text: a.fecha })]),
        crear('p', null, [crear('a', { href: a.url, target: '_blank', rel: 'noopener' }, [a.titulo, crear('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' })])]),
        crear('button', { type: 'button', class: 'btn btn--secondary btn--block', 'data-adjuntar': String(i) }, [icono('attach_file'), crear('span', { class: 'adjuntar__texto', text: 'Adjuntar al veredicto' }), crear('span', { class: 'sr-only', text: ': ' + a.entidad })])
      ])));
      pintarAdjuntas();
    }

    function pintarAdjuntas() {
      $$('[data-adjuntar]').forEach((b) => {
        const puesta = adjuntas.indexOf(ALERTAS_SALUD[Number(b.dataset.adjuntar)]) >= 0;
        $('.adjuntar__texto', b).textContent = puesta ? 'Adjuntada ✓' : 'Adjuntar al veredicto';
        if (puesta) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      });
      const ul = $('#ver-fuentes');
      $('#ver-fuentes-campo').hidden = !adjuntas.length;
      ul.replaceChildren.apply(ul, adjuntas.map((a, i) => crear('li', { class: 'fuente-adjunta' }, [
        crear('span', null, [crear('strong', { text: a.entidad + ': ' }), a.titulo]),
        crear('button', { type: 'button', class: 'btn btn--ghost btn--sm', 'data-quitar': String(i) }, [icono('close'), crear('span', null, ['Quitar', crear('span', { class: 'sr-only', text: ' fuente ' + a.entidad })])])
      ])));
    }

    $('#btn-salud').addEventListener('click', () => {
      pintarAlertasSalud(true);
      const primero = $('#salud-lista a');
      if (primero) primero.focus();
    });
    $('#salud-lista').addEventListener('click', (e) => {
      const b = e.target.closest('[data-adjuntar]');
      if (!b) return;
      const a = ALERTAS_SALUD[Number(b.dataset.adjuntar)];
      if (adjuntas.indexOf(a) >= 0) { anunciar($('#salud-status'), 'Esta fuente ya está en el veredicto.'); return; }
      adjuntas.push(a);
      pintarAdjuntas();
      pintarVista();
      anunciar($('#salud-status'), 'Fuente de ' + a.entidad + ' agregada al veredicto.');
    });
    $('#ver-fuentes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-quitar]');
      if (!b) return;
      const fuera = adjuntas.splice(Number(b.dataset.quitar), 1)[0];
      pintarAdjuntas();
      pintarVista();
      explicacion.focus();
      anunciar(estadoEditor, 'Quitamos la fuente de ' + fuera.entidad + '.');
    });

    const RESPUESTA_CMP = {
      vacio: ['callout--warning', 'edit', 'Escribe el nombre del médico.'],
      habilitado: ['callout--success', 'verified', 'Figura como médico habilitado (ejemplo).'],
      'no-registrado': ['callout--warning', 'person_off', 'No figura en el registro (ejemplo). Puede ser un falso médico.'],
      'no-esta': ['', 'info', 'No está entre los nombres de ejemplo. Búscalo en la página oficial del CMP.']
    };
    $('#form-cmp').addEventListener('submit', (e) => {
      e.preventDefault();
      const r = buscarMedico($('#cmp-nombre').value);
      const d = RESPUESTA_CMP[r.estado];
      $('#cmp-resultado').replaceChildren(crear('div', { class: ('callout ' + d[0]).trim() }, [icono(d[1]), crear('p', { class: 'mb-0' }, [r.nombre ? crear('strong', { text: 'Dr. ' + r.nombre + '. ' }) : null, d[2]])]));
    });

    /* ---------- Editor (HU-041, HU-042) ---------- */
    const form = $('#form-veredicto');
    const conclusion = $('#ver-conclusion');
    const explicacion = $('#ver-explicacion');
    const alerta = $('#jerga-alerta');
    const listaJergas = $('#jerga-lista');
    const estadoEditor = $('#editor-status');
    const MAX_CONCLUSION = 60;
    const MAX_EXPLICACION = 160;

    function contar(campo, contador, max) {
      const n = campo.value.length;
      contador.textContent = n + ' / ' + max + ' caracteres';
      contador.classList.toggle('char-count--over', n > max);
    }

    const nivelElegido = () => NIVEL_VEREDICTO[$('#ver-veredicto').value];
    const textoVeredicto = () => [conclusion.value.trim(), explicacion.value.trim()].filter(Boolean).join('. ');

    /** Vista previa: así lo verá el adulto mayor en su chat. */
    function pintarVista() {
      const nivel = nivelElegido();
      const caja = $('#vista-previa');
      caja.className = 'wa-b wa-b--bot vista vista--' + nivel;
      caja.replaceChildren(
        crear('p', { class: 'vista__titulo' }, [icono(ICONO_NIVEL[nivel]), crear('strong', { text: conclusion.value.trim() || 'Aquí va tu conclusión' })]),
        crear('p', { text: explicacion.value.trim() || 'Aquí va tu explicación sencilla.' })
      );
      if (adjuntas.length) caja.append(crear('p', { class: 'vista__fuente', text: 'Fuente: ' + adjuntas.map((a) => a.entidad).join(', ') }));
    }

    function pintarLectura() {
      const texto = textoVeredicto();
      const n = Math.round(indiceLegibilidad(texto));
      const hayJerga = detectarJergas(texto).length > 0;
      const barra = $('#lectura-barra');
      const bien = n >= 70 && !hayJerga;
      barra.setAttribute('aria-valuenow', String(n));
      barra.classList.toggle('lectura__barra--bien', bien);
      $('#lectura-relleno').style.width = n + '%';
      $('#lectura-texto').textContent = !texto ? 'Legibilidad: escribe para medirla'
        : 'Legibilidad: ' + n + ' de 100 · ' + (hayJerga ? 'Cambia las palabras técnicas' : (bien ? 'Óptima para adultos mayores' : 'Usa frases y palabras más cortas'));
    }

    function revisarJergas() {
      const texto = textoVeredicto();
      const encontradas = detectarJergas(texto);
      const subrayado = $('#jerga-texto');
      subrayado.replaceChildren.apply(subrayado, partirPorJergas(texto).map((t) => (t.jerga ? crear('mark', { class: 'jerga', text: t.texto }) : t.texto)));
      const firma = encontradas.map((j) => j.termino).join(',');
      if (listaJergas.dataset.firma !== firma) {
        listaJergas.dataset.firma = firma;
        listaJergas.replaceChildren.apply(listaJergas, encontradas.map((j) => crear('li', null, [
          crear('button', { type: 'button', class: 'btn btn--secondary', 'data-jerga': j.termino }, [
            icono('auto_fix_high'), crear('span', { text: 'Cambiar «' + j.termino + '» por «' + j.sencillo + '»' })
          ])
        ])).concat(encontradas.length > 1 ? [crear('li', null, [
          crear('button', { type: 'button', class: 'btn btn--primary', 'data-jerga': 'todas' }, [icono('auto_fix_high'), crear('span', { text: 'Cambiar todas' })])
        ])] : []));
        $('#jerga-cuantas').textContent = encontradas.length === 1 ? 'Encontramos 1 palabra técnica.' : 'Encontramos ' + encontradas.length + ' palabras técnicas.';
      }
      alerta.hidden = encontradas.length === 0;
      return encontradas;
    }

    function refrescarEditor() {
      contar(conclusion, $('#ver-conclusion-contador'), MAX_CONCLUSION);
      contar(explicacion, $('#ver-contador'), MAX_EXPLICACION);
      const j = revisarJergas();
      pintarLectura();
      pintarVista();
      pintarPaso();
      return j;
    }

    [conclusion, explicacion].forEach((campo) => campo.addEventListener('input', () => {
      refrescarEditor();
      if (campo.getAttribute('aria-invalid') === 'true') {
        if (campo === conclusion && conclusion.value.trim() && conclusion.value.length <= MAX_CONCLUSION) marcarCampo(conclusion, $('#ver-conclusion-error'), '');
        if (campo === explicacion && explicacion.value.trim() && explicacion.value.length <= MAX_EXPLICACION) marcarCampo(explicacion, $('#ver-explicacion-error'), '');
      }
    }));

    listaJergas.addEventListener('click', (e) => {
      const b = e.target.closest('[data-jerga]');
      if (!b) return;
      const cual = b.dataset.jerga;
      [conclusion, explicacion].forEach((campo) => { campo.value = cambiarJergas(campo.value, cual === 'todas' ? '' : cual); });
      refrescarEditor();
      explicacion.focus();
      anunciar(estadoEditor, cual === 'todas' ? 'Cambiamos todas las palabras técnicas.' : 'Cambiamos «' + cual + '» por palabras sencillas.');
    });

    $('#btn-tecnicismos').addEventListener('click', () => {
      explicacion.value = TEXTO_TECNICO;
      if (!conclusion.value.trim()) conclusion.value = 'ES FALSO: es una estafa';
      refrescarEditor();
      anunciar(estadoEditor, 'Pusimos un texto de prueba con palabras técnicas.');
    });

    $('#ver-veredicto').addEventListener('change', (e) => {
      conclusion.placeholder = { FALSO: 'ES FALSO: …', 'ENGAÑOSO': 'ES ENGAÑOSO: …', VERDADERO: 'ES VERDADERO: …' }[e.target.value];
      pintarVista();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!reserva) {
        anunciar(estadoEditor, 'Primero acepta un caso de la cola.');
        $('#cola-title').setAttribute('tabindex', '-1');
        $('#cola-title').focus();
        return;
      }
      let errorC = '';
      if (!conclusion.value.trim()) errorC = 'La conclusión es obligatoria: escribe primero qué es (por ejemplo, “ES FALSO: …”).';
      else if (conclusion.value.length > MAX_CONCLUSION) errorC = 'La conclusión tiene ' + conclusion.value.length + ' caracteres. Acórtala a 60 o menos.';
      const jergas = refrescarEditor();
      let errorE = '';
      if (!explicacion.value.trim()) errorE = 'Escribe una explicación sencilla.';
      else if (explicacion.value.length > MAX_EXPLICACION) errorE = 'La explicación tiene ' + explicacion.value.length + ' caracteres. Acórtala a 160 o menos.';
      else if (jergas.length) errorE = 'Cambia las palabras técnicas antes de publicar.';
      const okC = marcarCampo(conclusion, $('#ver-conclusion-error'), errorC);
      const okE = marcarCampo(explicacion, $('#ver-explicacion-error'), errorE);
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

    /* Publica para todos: la landing, el Bot y el chat lo reconocen (HU-045). */
    function publicar() {
      const t = TAREAS[reserva.id];
      if (t.consulta && !t.consulta.anonima) {
        cerrarTarea(responderConsulta(t));
        return;
      }
      if (t.consulta) responderConsulta(t); // rumor anónimo: se cierra y se publica para todos
      const registro = {
        id: Date.now(),
        titulo: t.consulta ? t.consulta.texto.slice(0, 90) : t.titulo,
        veredicto: $('#ver-veredicto').value,
        conclusion: conclusion.value.trim(),
        explicacion: explicacion.value.trim(),
        fuentes: adjuntas.map((a) => ({ entidad: a.entidad, titulo: a.titulo, url: a.url })),
        fecha: new Date().toISOString(),
        familias: 1,
        tipo: t.tipoAlerta
      };
      const repo = store.get('cc_repo_alertas', []);
      repo.push(registro);
      store.set('cc_repo_alertas', repo);

      $('#repo-publicados').prepend(crear('li', { class: 'item-row' }, [
        crear('div', { class: 'item-row__top' }, [crear('strong', { text: registro.titulo }), crear('span', { class: 'badge badge--' + nivelElegido(), text: registro.veredicto })]),
        crear('p', { text: registro.conclusion }),
        crear('p', { class: 'mb-0 field__hint', text: 'Publicado ahora · ya aparece en la landing' })
      ]));
      cerrarTarea('Veredicto publicado. Ya aparece en la landing y el Bot ya lo reconoce.');
    }

    function cerrarTarea(mensaje) {
      const id = reserva.id;
      resueltas[id] = true;
      adjuntas.length = 0;
      form.reset();
      liberar('');
      const kpi = $('#kpi-resueltos');
      kpi.textContent = String(parseInt(kpi.textContent, 10) + 1);
      refrescarEditor();
      anunciar(estadoEditor, mensaje);
    }

    /* Arranque: recupera el caso de esta pestaña si aún tiene tiempo y nadie más lo tomó. */
    refrescarEditor();
    const previa = MiReserva.leer();
    if (previa && TAREAS[previa.id] && previa.fin > Date.now() && !reservasVigentes()[previa.id]) reservar(previa.id, previa.fin);
    else MiReserva.guardar(null);
    pintarBotones();
  }

  /* ---------------------------------------------------------------------
     CHAT DE WHATSAPP SIMULADO (HU-001, 003, 005, 006, 007, 009, 011, 012, 015, 031)
     --------------------------------------------------------------------- */
  const OTROS_CHATS = [
    { id: 'r1', de: 'Grupo Vecinos', numero: null, texto: 'URGENTE: mañana Sedapal hará un corte de agua en todo Lima por 48 horas. Reenvía a todos tus contactos.' },
    { id: 'r2', de: 'SMS desconocido', numero: '981444210', texto: 'SERPOST: tu paquete está retenido. Paga S/ 2.00 en serpost-entregas.info/pago' },
    { id: 'r3', de: 'Grupo Familia', numero: null, texto: 'Bono Extraordinario S/ 700 del Estado. Ingresa tus datos hoy en bono-peru.top' }
  ];
  const AUDIO_INAUDIBLE = 'No pudimos escucharte bien, por favor graba tu mensaje un poquito más cerca del teléfono';

  function initWhatsApp() {
    const chat = $('#wa-chat');
    const campo = $('#wa-texto');
    const estado = $('#wa-status');
    const mic = $('#btn-wa-mic');
    let modoNumero = false;
    let porBloquear = null;
    const avisosVistos = [];

    function burbuja(quien, hijos, opciones) {
      const op = opciones || {};
      const li = crear('li', { class: 'wa-b wa-b--' + quien }, [
        crear('span', { class: 'sr-only', text: quien === 'yo' ? 'Tú: ' : 'ChequeaConmigo: ' }),
        op.reenviado ? crear('p', { class: 'wa-b__reenviado' }, [icono('forward'), 'Reenviado muchas veces']) : null
      ].concat(hijos, [crear('p', { class: 'wa-b__hora' }, [horaActual()].concat(quien === 'yo' ? [icono('done_all', 'wa-leido'), crear('span', { class: 'sr-only', text: ' Leído' })] : []))]));
      chat.append(li);
      chat.scrollTop = chat.scrollHeight;
      return li;
    }
    const decir = (t) => burbuja('bot', [crear('p', { text: t })]);
    const yo = (t, op) => burbuja('yo', [crear('p', { text: t })], op);

    function botones(lista) {
      return crear('div', { class: 'wa-botones', 'data-hu': 'HU-012' }, lista.map((b) => {
        const el = crear('button', { type: 'button', class: 'btn btn--wa-opcion' }, [icono(b[1]), b[0]]);
        el.addEventListener('click', b[2]);
        return el;
      }));
    }

    function bienvenida() {
      burbuja('bot', [
        crear('p', { text: '¡Hola! Soy ChequeaConmigo. Te ayudo a saber si algo es una estafa. ¿Qué quieres hacer?' }),
        botones([
          ['Consultar por voz', 'mic', () => { modoNumero = false; decir('Toca el micrófono verde y cuéntame tu duda.'); mic.focus(); }],
          ['Reenviar mensaje', 'forward', () => { $('#wa-bandeja').open = true; decir('Abrí tu bandeja de otros chats. Elige qué mensaje reenviar.'); $('summary', $('#wa-bandeja')).focus(); }],
          ['Dictar un número', 'dialpad', () => { modoNumero = true; decir('Dicta o escribe el número, cifra por cifra.'); mic.focus(); }]
        ])
      ]);
    }

    function telefonoFamiliar() { return limpiarTelefono(store.get('cc_app_familiar', { telefono: '987654321' }).telefono); }

    function responder(res, remitente) {
      const audio = textoAudio(res);
      burbuja('bot', [crearTarjetaSemaforo(res, { nivelTitulo: 'h2', etiquetaTexto: 'Respondido por ChequeaConmigo', notaIA: false })]);
      const etiqueta = crear('span', { text: 'Escuchar nota de voz · ' + audio.segundos + ' s' });
      const boton = crear('button', { type: 'button', class: 'btn btn--wa-opcion', 'data-hu': 'HU-006' }, [icono('play_circle'), etiqueta]);
      boton.addEventListener('click', () => alternarLectura(boton, etiqueta, audio.texto, estado));
      burbuja('bot', [boton]);
      if (res.nivel === 'peligro') {
        const bloquear = crear('button', { type: 'button', class: 'btn btn--danger btn--lg btn--block', 'data-hu': 'HU-015' }, [icono('block'), 'Borrar y Bloquear Remitente']);
        bloquear.addEventListener('click', () => { porBloquear = { numero: remitente || res.numero || null, boton: bloquear }; abrirDialogo($('#dlg-wa-bloquear'), bloquear); });
        burbuja('bot', [crear('div', { class: 'btn-stack' }, [
          bloquear,
          crear('a', { class: 'btn btn--secondary btn--lg btn--block', href: 'tel:+51' + telefonoFamiliar(), 'data-hu': 'HU-031', 'data-llamar-familiar': true }, [icono('call'), 'Llamar a mi familiar de confianza'])
        ])]);
      }
      anunciar(estado, ''); // el chat ya se anuncia solo (aria-live)
    }

    /** Analiza un mensaje y responde en menos de 4 s. */
    function consultar(texto, remitente, aviso) {
      const pedidoEn = Date.now();
      const espera = decir(aviso || 'Analizando tu mensaje...');
      window.setTimeout(() => { espera.remove(); responder(verificarYRegistrar(texto, 'WhatsApp', pedidoEn), remitente); }, menosMovimiento() ? 300 : 1100);
    }

    function consultarNumero(texto) {
      const r = respuestaNumero(texto);
      if (!r.nivel) { decir(r.explicacion); return; }
      modoNumero = false;
      responder(Object.assign(r, registrarConsulta(r, 'Consulta sobre el número ' + r.formato, 'WhatsApp')));
    }

    function atender(texto) {
      if (/^\W*(hola|buenas|buenos dias)\b/.test(normalizar(texto))) { modoNumero = false; bienvenida(); return; }
      const n = leerNumeroDictado(texto);
      const soloNumero = /^[\d\s+-]+$/.test(texto) && n.digitos.length > 5;
      if (modoNumero || soloNumero) consultarNumero(texto);
      else consultar(texto);
    }

    $('#wa-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = campo.value.trim();
      if (!t) { anunciar(estado, 'Escribe un mensaje o usa el micrófono.'); campo.focus(); return; }
      yo(t);
      campo.value = '';
      atender(t);
    });
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#wa-form').requestSubmit(); } });
    $('#btn-wa-hola').addEventListener('click', () => { yo('Hola'); bienvenida(); });

    /* --- Nota de voz: hasta 60 s, transcripción y audio inaudible (HU-001) --- */
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    let grabando = null;

    function notaDeVoz(segundos) {
      burbuja('yo', [crear('p', { class: 'wa-nota' }, [icono('mic'), crear('span', { class: 'wa-nota__barra', 'aria-hidden': 'true' }), 'Nota de voz · 0:' + String(Math.max(1, segundos)).padStart(2, '0')])]);
    }
    function transcribir(texto, ejemplo) {
      const espera = decir('Escuchando tu consulta...');
      window.setTimeout(() => {
        espera.remove();
        if (!texto) { decir(AUDIO_INAUDIBLE); return; }
        decir('Escuchamos' + (ejemplo ? ' (ejemplo: no pudimos usar el micrófono)' : '') + ': “' + texto + '”');
        atender(texto);
      }, 1500);
    }
    function detener() {
      const g = grabando;
      if (!g) return;
      grabando = null;
      window.clearInterval(g.reloj);
      if (g.rec) { try { g.rec.stop(); } catch (e) { /* ya detenido */ } }
      mic.setAttribute('aria-pressed', 'false');
      $('#wa-mic-texto').textContent = 'Grabar nota de voz';
      $('#wa-grabando').hidden = true;
      notaDeVoz(Math.min(59, Math.round((Date.now() - g.inicio) / 1000)));
      // El reconocimiento puede tardar un poco en entregar lo último que oyó.
      window.setTimeout(() => transcribir(g.texto || (g.real ? '' : g.ejemplo), !g.real), g.real ? 700 : 0);
    }
    mic.addEventListener('click', () => {
      if (grabando) { detener(); return; }
      Voz.detener();
      const g = { inicio: Date.now(), texto: '', real: false, rec: null,
        ejemplo: modoNumero ? 'nueve cinco cuatro uno dos tres cuatro cinco seis' : 'Me llegó un mensaje del banco, me piden la clave de mi tarjeta hoy mismo' };
      grabando = g;
      if (Rec && window.isSecureContext && window.location.protocol !== 'file:') {
        try {
          g.rec = new Rec();
          g.rec.lang = 'es-PE';
          g.rec.continuous = true;
          g.rec.interimResults = true;
          g.rec.onresult = (ev) => { g.texto = Array.prototype.map.call(ev.results, (r) => r[0].transcript).join(' ').trim(); };
          g.rec.onerror = (ev) => { if (ev.error !== 'no-speech') g.real = false; };
          g.real = true;
          g.rec.start();
        } catch (e) { g.real = false; }
      }
      mic.setAttribute('aria-pressed', 'true');
      $('#wa-mic-texto').textContent = 'Detener y enviar nota de voz';
      $('#wa-grabando').hidden = false;
      $('#wa-reloj').textContent = '0:00';
      anunciar(estado, 'Grabando. Toca otra vez el micrófono para enviar.');
      g.reloj = window.setInterval(() => {
        const s = Math.floor((Date.now() - g.inicio) / 1000);
        $('#wa-reloj').textContent = s >= 60 ? '1:00' : '0:' + String(s).padStart(2, '0');
        if (s >= 60) detener();
      }, 250);
    });
    $('#btn-wa-vacio').addEventListener('click', () => { notaDeVoz(3); transcribir('', false); });

    /* --- Reenviar mensajes de otros chats (HU-011) --- */
    function reenviar(m) {
      yo(m.texto, { reenviado: true });
      consultar(m.texto + (m.numero ? ' ' + m.numero : ''), m.numero, 'Analizando mensaje reenviado...');
    }
    OTROS_CHATS.forEach((m) => {
      const boton = crear('button', { type: 'button', class: 'btn btn--secondary' }, ['↪ Reenviar a ChequeaConmigo', crear('span', { class: 'sr-only', text: ': ' + m.de })]);
      boton.addEventListener('click', () => reenviar(m));
      $('#wa-bandeja-lista').append(crear('li', { class: 'wa-bandeja__item' }, [
        crear('label', { class: 'option-card' }, [crear('input', { type: 'checkbox', value: m.id }), crear('span', null, [crear('strong', { text: m.de + (m.numero ? ' · ' + formatearTelefono(m.numero) : '') }), crear('br'), m.texto])]),
        boton
      ]));
    });
    $('#btn-reenviar-varios').addEventListener('click', () => {
      const marcados = $$('#wa-bandeja-lista input:checked').map((c) => OTROS_CHATS.find((m) => m.id === c.value));
      if (!marcados.length) { anunciar(estado, 'Marca al menos un mensaje.'); return; }
      marcados.forEach((m, i) => window.setTimeout(() => reenviar(m), i * 1400));
      $$('#wa-bandeja-lista input:checked').forEach((c) => { c.checked = false; });
    });

    /* --- Bloquear y deshacer (HU-015) --- */
    $('#btn-wa-si-bloquear').addEventListener('click', () => {
      const p = porBloquear;
      cerrarDialogo($('#dlg-wa-bloquear'));
      if (!p) return;
      const nuevo = p.numero && !ListaNegra.tiene(p.numero);
      if (nuevo) ListaNegra.agregar(p.numero);
      p.boton.disabled = true;
      const deshacer = crear('button', { type: 'button', class: 'btn btn--secondary' }, [icono('undo'), 'Deshacer']);
      burbuja('bot', [crear('p', null, [crear('strong', { text: 'Número bloqueado. Ya estás a salvo' })]), deshacer]);
      deshacer.addEventListener('click', () => { if (nuevo) ListaNegra.quitar(p.numero); p.boton.disabled = false; deshacer.remove(); decir('Deshicimos el bloqueo.'); p.boton.focus(); });
      deshacer.focus();
    });

    /* --- Avisos del familiar de confianza (HU-021, HU-029) --- */
    function pintarAvisos() {
      store.get('cc_chat_avisos', []).forEach((a) => {
        if (avisosVistos.indexOf(a.id) >= 0) return;
        avisosVistos.push(a.id);
        burbuja('bot', [crear('p', { class: 'wa-b__familiar' }, [icono('family_restroom'), crear('strong', { text: 'Tu familiar de confianza' })]), crear('p', { text: a.texto })]);
      });
      $$('[data-llamar-familiar]').forEach((el) => el.setAttribute('href', 'tel:+51' + telefonoFamiliar()));
    }
    decir('Este es el chat oficial de ChequeaConmigo. Envía “Hola” para empezar. No necesitas registrarte.');
    if (window.location.protocol === 'file:') decir('Abriste esta página con doble clic: los avisos a tu familiar podrían no llegar.');
    pintarAvisos();
    window.addEventListener('storage', (e) => { if (e.key === 'cc_chat_avisos' || e.key === 'cc_app_familiar') pintarAvisos(); });
  }

  /* ---------------------------------------------------------------------
     9. ARRANQUE
     --------------------------------------------------------------------- */
  // Funciones puras expuestas para pruebas desde la consola del navegador.
  window.ChequeaConmigo = {
    analizarMensaje: analizarMensaje,
    analizarEnlace: analizarEnlace,
    buscarVerificacion: buscarVerificacion,
    esRumor: esRumor,
    leerNumeroDictado: leerNumeroDictado,
    textoAudio: textoAudio,
    respuestaNumero: respuestaNumero,
    ListaNegra: ListaNegra,
    registrarConsulta: registrarConsulta,
    detectarJergas: detectarJergas,
    cambiarJergas: cambiarJergas,
    unirVeredicto: unirVeredicto,
    contarSilabas: contarSilabas,
    indiceLegibilidad: indiceLegibilidad,
    momentosDeVideo: momentosDeVideo,
    busquedaInversa: busquedaInversa,
    buscarMedico: buscarMedico,
    ALERTAS_SALUD: ALERTAS_SALUD,
    TEXTO_TECNICO: TEXTO_TECNICO,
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
    'panel-moderador': initPanelModerador,
    whatsapp: initWhatsApp
  };
  const iniciar = INICIO[document.body.dataset.page];
  if (iniciar) iniciar();
  initCuestionarios();
  initCerrarSesion();
})();
