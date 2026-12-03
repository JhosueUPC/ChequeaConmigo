# Notas técnicas

## Arquitectura

- Sitio estático multipágina, sin dependencias ni proceso de compilación.
- `css/styles.css`: tokens en `:root` (regla 60-30-10, tipografía Inter, áreas táctiles), componentes, landing, app, paneles, modo oscuro y media queries (`> 1400`, `1025–1400`, `601–1024`, `≤ 600`, `≤ 360`).
- `js/main.js`: un solo archivo (IIFE). Cada página declara `<body data-page="landing | whatsapp | app | panel-familiar | panel-moderador">` y se inicializan solo sus módulos.
- Sin `fetch` ni módulos ES: el sitio funciona al abrir `index.html` con doble clic y en GitHub Pages.
- La app móvil vive en `pages/app-adulto-mayor.html` (una sola fuente). La landing la muestra en un marco de 390 × 800 px mediante `<iframe title="…">`; en ≤ 600 px se quita el marco y la app ocupa todo el ancho con su barra inferior fija.

## Datos de demostración (`localStorage` / `sessionStorage`)

| Clave | Contenido | Escribe | Lee |
|---|---|---|---|
| `cc_app_settings` | `{ modoOscuro, tamano, soloVoz, leerAuto, autoAnalizar, contactos, notificaciones, sesion, telefono }` | App › Configuraciones / login | App |
| `cc_app_familiar` | Familiar de confianza `{ nombre, telefono }` | App › Configuraciones / Panel Familiar › Contacto de Rescate | App, chat |
| `cc_historial_v3` | Lista de consultas `{ id, tipo (ia · familiar · moderador), nivel, titulo, detalle, fecha, mensaje, consultaId?, respuesta? }` | App | App |
| `cc_consultas` | Consultas enviadas al Familiar de confianza `{ id, texto, fecha (ISO 8601), estado }` | App | Panel Familiar |
| `cc_consultas_moderador` | Consultas enviadas a un Moderador `{ id, texto, fecha (ISO 8601), estado (pendiente · respondida), veredicto?, conclusion?, explicacion?, anonima? }`. Los rumores sin confirmar llegan sin nombre (`anonima: true`) | App, chat, Bot / Panel Moderador | Panel Moderador / App |
| `cc_notif_bloqueadas` | Ids de notificaciones bloqueadas | App › Reportes | App |
| `cc_fichas_validadas` | Ids de fichas validadas | Panel Familiar | Panel Familiar |
| `cc_rescate` | Contactos de rescate `{ nombre, telefono, relacion }` | Panel Familiar | Panel Familiar |
| `cc_repo_alertas` | Veredictos publicados `{ id, titulo, veredicto, conclusion, explicacion, fuentes, fecha (ISO 8601), familias, tipo }` | Panel Moderador | Landing › Alertas y motor de verificación |
| `cc_lista_negra` | Números denunciados (9 cifras) | Chat, app | Motor de verificación |
| `cc_fichas_espejo` | Fichas de alertas rojas con riesgo de dinero (máximo 20) | Chat, app, Bot | Panel Familiar (en tiempo real) |
| `cc_privacidad_protegidas` | Cantidad de consultas seguras. No guarda su texto | Chat, app, Bot | Panel Familiar |
| `cc_chat_avisos` | Avisos para el chat (máximo 20) | Panel Familiar | Chat (en tiempo real) |
| `cc_reservas_mod` | Casos reservados y su hora de fin | Panel Moderador | Panel Moderador (otras pestañas) |
| `cc_mi_reserva` (sessionStorage) | Caso reservado en esta pestaña | Panel Moderador | Panel Moderador |
| `cc_session` (sessionStorage) | `{ rol, usuario, nombre }` | Login de la landing | Paneles |

Todo acceso está envuelto en `try/catch`: si el navegador bloquea el almacenamiento, la página sigue funcionando sin recordar datos. Para reiniciar la demo: DevTools › Application › Clear site data.

## Motor de verificación (simulado)

`analizarMensaje(texto)` suma señales explicables y devuelve `{ nivel, titulo, explicacion, motivos, dominio, enlaces, numero, marcadores, avisoBanco, fuente, inedito, riesgoFinanciero… }`:

- +3: dirección web que imita una entidad (contiene "gob", "bono", "serpost", "banco"… pero no es un dominio oficial).
- +1: enlace a una página no oficial.
- +2: pide dinero, claves, datos personales o de tarjeta.
- +1 cada una: urgencia, premio no solicitado, "familiar en apuros" y llamada del "banco".
- +2 cada una: dirección que imita a una entidad conocida, terminación usada en páginas falsas (como `.top`) y amenaza del banco que pide una acción. +1: enlace sin `https`.
- +3 cada una: número denunciado y bono que no existe en gob.pe.
- Coincide con una nota guardada o con un veredicto del moderador: usa ese resultado y cita la fuente.
- Rumor que nadie confirmó: dudoso y va a la cola del moderador, sin nombre.
- −2: enlace a un dominio oficial (gob.pe, serpost.com.pe, bn.com.pe, sedapal.com.pe) sin enlaces sospechosos.
- Frases de seguridad del tipo "Nunca te pediremos claves" no cuentan como pedido de datos.
- Resultado: ≥ 3 peligro, 1–2 dudoso, ≤ 0 seguro.

Siguiendo la lectura U4S14 (Human–AI Interaction), el resultado muestra la etiqueta "Respondido con IA", los motivos ("¿Por qué dice esto?"), el aviso "La IA puede equivocarse" y siempre ofrece la ruta humana ("Consultar a mi familiar de confianza" o "Consultar a un moderador"). Las acciones de alto impacto ("Borrar y bloquear") piden confirmación y se pueden deshacer.

## Voz

- Lectura en voz alta: `speechSynthesis` con voz `es-PE` → `es-419/US/MX` → cualquier `es`; velocidad 0.9.
- Chat: nota de voz de hasta 60 s; "Simular audio vacío/inaudible" muestra el mensaje de ayuda.
- Dictado: reconocimiento real (`webkitSpeechRecognition`) solo en contexto seguro (https o localhost). Si no hay soporte, no hay micrófono o no llega voz en 7 s, se usa una transcripción de ejemplo y se avisa en pantalla.

## Verificación realizada

- Verificador estático propio: rutas relativas existentes, sin rutas absolutas, ids únicos, todos los campos con `<label>`, sin `onclick` ni `div` clickeables, `alt` en imágenes, `title` en el iframe, `meta viewport`, `<script>` al final del `<body>`, jerarquía de encabezados y sintaxis de JS (`node --check`).
- 156 pruebas del motor en Node y 30 rutas (una por HU Core) con clics reales en Chrome: 30 de 30. Están en la carpeta `pruebas` del equipo, fuera del sitio.
- Teclado en las 5 páginas, consola sin errores y apertura con doble clic (`file://`).
- Pruebas automatizadas de cada flujo en Chrome (login y permisos, IA, familiar de confianza, moderador, bloqueo y deshacer, Reportes con sus dos historiales y filtros, Aprender y encuesta, configuraciones, login de paneles, validar bloqueo, contacto de rescate, cola, temporizador, jergas y publicación).
- Sin desplazamiento horizontal en 320, 375, 768, 1024 y 1440 px en las 5 páginas y en las 15 pantallas de la app (clara y oscura).
- Lighthouse (Accesibilidad, Buenas prácticas y SEO): 100 en las 5 páginas, Desktop y Mobile (3 de diciembre de 2026).

## Limitaciones conocidas

- El chat de WhatsApp es una simulación: no es una cuenta real, no envía mensajes y el número +51 999 000 123 no recibe llamadas.
- Los avisos viajan entre páginas del mismo navegador; no llegan a otro celular.
- Son de ejemplo: la búsqueda inversa, el buscador CMP, la viralidad, el certificado y la antigüedad de una página. No hay conexión en vivo con medios ni entidades; las notas y alertas reales llevan su enlace.
- El dictado real no se pudo probar en el navegador de pruebas (micrófono bloqueado): falta probarlo en Chrome con permiso.
- La "IA" es un motor de reglas del lado del cliente con fines de prototipo; no hay servidor ni base de datos.
- Las fuentes (Inter y Material Symbols) se cargan desde Google Fonts. Sin internet se usan fuentes del sistema y los íconos se ocultan, pero cada botón conserva su texto.
- Al abrir los archivos con doble clic (`file://`), algunos navegadores aíslan el almacenamiento entre páginas; para probar el envío app → panel → landing conviene usar un servidor local o GitHub Pages.
