# Notas técnicas

## Arquitectura

- Sitio estático multipágina, sin dependencias ni proceso de compilación.
- `css/styles.css`: tokens en `:root` (regla 60-30-10, tipografía Inter, áreas táctiles), componentes, landing, app, paneles, modo oscuro y media queries (`> 1024`, `601–1024`, `≤ 600`).
- `js/main.js`: un solo archivo (IIFE). Cada página declara `<body data-page="landing | app | panel-familiar | panel-moderador">` y se inicializan solo sus módulos.
- Sin `fetch` ni módulos ES: el sitio funciona al abrir `index.html` con doble clic y en GitHub Pages.
- La app móvil vive en `pages/app-adulto-mayor.html` (una sola fuente). La landing la muestra en un marco de 390 × 800 px mediante `<iframe title="…">`; en ≤ 600 px se quita el marco y la app ocupa todo el ancho con su barra inferior fija.

## Datos de demostración (`localStorage` / `sessionStorage`)

| Clave | Contenido | Escribe | Lee |
|---|---|---|---|
| `cc_app_settings` | `{ modoOscuro, tamano, soloVoz, leerAuto, autoAnalizar, contactos, notificaciones, sesion, telefono }` | App › Configuraciones / login | App |
| `cc_app_familiar` | Familiar de confianza `{ nombre, telefono }` | App › Configuraciones | App |
| `cc_historial_v3` | Lista de consultas `{ id, tipo (ia · familiar · moderador), nivel, titulo, detalle, fecha, mensaje, consultaId?, respuesta? }` | App | App |
| `cc_consultas` | Consultas enviadas al Familiar de confianza `{ id, texto, fecha (ISO 8601), estado }` | App | Panel Familiar |
| `cc_consultas_moderador` | Consultas enviadas a un Moderador `{ id, texto, fecha (ISO 8601), estado (pendiente · respondida), veredicto?, conclusion?, explicacion? }` | App / Panel Moderador | Panel Moderador / App |
| `cc_notif_bloqueadas` | Ids de notificaciones bloqueadas | App › Reportes | App |
| `cc_fichas_validadas` | Ids de fichas validadas | Panel Familiar | Panel Familiar |
| `cc_rescate` | Contactos de rescate `{ nombre, telefono, relacion }` | Panel Familiar | Panel Familiar |
| `cc_repo_alertas` | Veredictos publicados `{ id, titulo, veredicto, conclusion, explicacion, fecha (ISO 8601), familias, tipo }` | Panel Moderador | Landing › Alertas |
| `cc_session` (sessionStorage) | `{ rol, usuario, nombre }` | Login de la landing | Paneles |

Todo acceso está envuelto en `try/catch`: si el navegador bloquea el almacenamiento, la página sigue funcionando sin recordar datos. Para reiniciar la demo: DevTools › Application › Clear site data.

## Motor de verificación (simulado)

`analizarMensaje(texto)` suma señales explicables y devuelve `{ nivel, titulo, explicacion, motivos, dominio }`:

- +3: dirección web que imita una entidad (contiene "gob", "bono", "serpost", "banco"… pero no es un dominio oficial).
- +1: enlace a una página no oficial.
- +2: pide dinero, claves, datos personales o de tarjeta.
- +1 cada una: urgencia, premio no solicitado, "familiar en apuros" y llamada del "banco".
- −2: enlace a un dominio oficial (gob.pe, serpost.com.pe, bn.com.pe, sedapal.com.pe) sin enlaces sospechosos.
- Frases de seguridad del tipo "Nunca te pediremos claves" no cuentan como pedido de datos.
- Resultado: ≥ 3 peligro, 1–2 dudoso, ≤ 0 seguro.

Siguiendo la lectura U4S14 (Human–AI Interaction), el resultado muestra la etiqueta "Respondido con IA", los motivos ("¿Por qué dice esto?"), el aviso "La IA puede equivocarse" y siempre ofrece la ruta humana ("Consultar a mi familiar de confianza" o "Consultar a un moderador"). Las acciones de alto impacto ("Borrar y bloquear") piden confirmación y se pueden deshacer.

## Voz

- Lectura en voz alta: `speechSynthesis` con voz `es-PE` → `es-419/US/MX` → cualquier `es`; velocidad 0.9.
- Dictado: reconocimiento real (`webkitSpeechRecognition`) solo en contexto seguro (https o localhost). Si no hay soporte, no hay micrófono o no llega voz en 7 s, se usa una transcripción de ejemplo y se avisa en pantalla.

## Verificación realizada

- Verificador estático propio: rutas relativas existentes, sin rutas absolutas, ids únicos, todos los campos con `<label>`, sin `onclick` ni `div` clickeables, `alt` en imágenes, `title` en el iframe, `meta viewport`, `<script>` al final del `<body>`, jerarquía de encabezados y sintaxis de JS (`node --check`).
- Pruebas automatizadas de cada flujo en Chrome (login y permisos, IA, familiar de confianza, moderador, bloqueo y deshacer, Reportes con sus dos historiales y filtros, Aprender y encuesta, configuraciones, login de paneles, validar bloqueo, contacto de rescate, cola, temporizador, jergas y publicación).
- Sin desplazamiento horizontal en 320, 375, 768, 1024 y 1440 px en las 4 páginas.
- Lighthouse (Accesibilidad, Buenas prácticas y SEO): 100 en las 4 páginas, Desktop y Mobile.

## Limitaciones conocidas

- La "IA" es un motor de reglas del lado del cliente con fines de prototipo; no hay servidor ni base de datos.
- Las fuentes (Inter y Material Symbols) se cargan desde Google Fonts. Sin internet se usan fuentes del sistema y los íconos se ocultan, pero cada botón conserva su texto.
- Al abrir los archivos con doble clic (`file://`), algunos navegadores aíslan el almacenamiento entre páginas; para probar el envío app → panel → landing conviene usar un servidor local o GitHub Pages.
