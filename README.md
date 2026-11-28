# ChequeaConmigo — Landing Page y App Móvil del Adulto Mayor

**ChequeaConmigo** (Clarify Innovation Labs) ayuda a los adultos mayores a verificar mensajes, llamadas y cadenas sospechosas antes de caer en una estafa. El adulto mayor consulta por voz o adjuntando el mensaje, recibe un veredicto tipo **semáforo** (seguro / dudoso / peligro) con explicación en audio, y puede pedir ayuda a su **Familiar de confianza**. Una red de **Moderadores Comunitarios** verifica los casos difíciles y publica alertas para todos.

> Proyecto académico del curso **1ASI0784 – HCI for UX Design (NRC 15338)**, Universidad Peruana de Ciencias Aplicadas (UPC), ciclo 2026-20. Capítulo V del Informe Final.

## Integrantes

| Integrante | Rol |
|---|---|
| Juan Jhosue Suasaca Yactayo | Líder del proyecto · 5.5 GitHub y 5.6 GitHub Pages |
| Adriel Liam Soto Jaramillo | — |
| Edilson Espejo Tamayo | — |
| Jheremy Eduardo Porras Zuñiga | — |
| Jose Antonio Challco Ramirez | — |
| Sebastian Jhuliño Maldonado Galloso | — |

## Qué incluye

| Página | Contenido |
|---|---|
| `index.html` | Landing Page: header con accesos clave, hero, "¿Cómo funciona?", cómo funciona, app móvil (marco de teléfono), segmentos, aprender (con el botón "Comenzar encuesta"), consultas con el Bot de IA, alertas comunitarias, descarga simulada (Google Play), preguntas frecuentes y footer. Ventanas de **inicio de sesión** y **ficha de la tienda**. |
| `pages/app-adulto-mayor.html` | App móvil interactiva: inicio de sesión y permisos, inicio con micrófono, nueva consulta con 3 opciones (IA, familiar de confianza o moderador), análisis y resultado semáforo con audio, consulta enviada, Reportes en dos bloques (historial de consultas con 4 filtros e historial de notificaciones), aprender con encuesta en una vista propia, mi perfil y configuraciones. |
| `pages/panel-familiar.html` | Panel del Familiar de confianza: privacidad estricta, fichas de notificaciones no seguras con filtro de riesgo, validar bloqueo, consultas recibidas y contacto de rescate. |
| `pages/panel-moderador.html` | Panel del Moderador: cola de micro-tareas (incluye las consultas enviadas desde la app), reserva con temporizador de 20 min, análisis multimodal, editor pedagógico con detector de jergas y publicación al repositorio. |

## Tecnologías

- HTML5 semántico, CSS3 (variables `:root`, Flexbox, Grid, media queries) y JavaScript sin librerías.
- Google Fonts: **Inter** y **Material Symbols Outlined**.
- Web Speech API: `speechSynthesis` (lectura en voz alta) y reconocimiento de voz cuando el navegador lo permite.
- `localStorage` para recordar ajustes de la app y compartir datos de demostración entre páginas.

## Estructura

```
landing-page-solucion/
├── index.html
├── pages/            app-adulto-mayor.html, panel-familiar.html, panel-moderador.html
├── css/styles.css
├── js/main.js
├── assets/images/    capturas e ilustraciones (.webp / .png)
├── assets/icons/     logotipo SVG
├── assets/fonts/     (se usa Google Fonts por enlace)
├── assets/videos/    (sin videos en esta versión)
├── docs/             trazabilidad de HU, hallazgos de accesibilidad, notas técnicas
├── favicon.ico
├── README.md
└── .gitignore
```

## Cómo verlo en local

1. Descomprime la carpeta y abre `index.html` con doble clic (Chrome recomendado).
2. Para probar con un servidor local (recomendado para Lighthouse):
   ```
   cd landing-page-solucion
   python -m http.server 8080
   ```
   y abre `http://localhost:8080`.

### Accesos de demostración

Es una simulación: no hay servidor ni cuentas reales. En la ventana **"Iniciar sesión"** elige el rol (Familiar de confianza o Moderador) o usa los botones de **acceso de demostración**, o escribe cualquier correo o celular peruano válido (9 dígitos, empieza con 9) y una contraseña de 6 caracteres o más.

## Publicación en GitHub Pages (a cargo del líder)

1. Sube el contenido de esta carpeta a la raíz del repositorio (rama `main`).
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
3. Verifica en la URL pública que carguen estilos, imágenes, la app móvil y los paneles.

Todas las rutas son relativas, por lo que funcionan igual en local y en GitHub Pages.

## Accesibilidad

- Estructura semántica, un `<h1>` por vista, navegación completa por teclado y foco visible.
- Formularios con `<label>`, `aria-invalid` y mensajes de error en texto; resultados anunciados con `role="status"`.
- Texto con contraste AAA (≥ 7:1). Los colores oficiales del semáforo se usan en fondos, bordes e íconos; para texto se usan variantes más oscuras (ver `docs/hallazgos-accesibilidad.md`).
- Sin animaciones parpadeantes; respeta "reducir movimiento" del sistema.
