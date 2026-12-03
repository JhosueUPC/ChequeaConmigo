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
| `pages/whatsapp-oficial.html` | Chat oficial de WhatsApp (**simulación académica**): perfil verificado, menú de 3 botones, notas de voz, dictado de números, reenvío desde otros chats, semáforo con audio, bloqueo con "Deshacer" y llamada al familiar. |
| `pages/app-adulto-mayor.html` | App móvil interactiva: inicio de sesión y permisos, inicio con micrófono, nueva consulta con 3 opciones (IA, familiar de confianza o moderador), resultado semáforo con fuente, tiempo, audio, bloqueo y llamada, Reportes, aprender con encuesta, mi perfil y configuraciones. |
| `pages/panel-familiar.html` | Panel del Familiar de confianza: filtro de privacidad, alerta espejo en tiempo real, fichas ejecutivas con filtro de riesgo, validar bloqueo, consultas recibidas y contacto de rescate en 2 pasos. |
| `pages/panel-moderador.html` | Panel del Moderador: guía de 3 pasos, cola por tiempo, reserva de 20 min compartida entre pestañas, fotogramas con lupa y descarga, búsqueda inversa, fuentes oficiales de salud, editor con detector de jergas y legibilidad, vista previa de WhatsApp y publicación al repositorio. |

## Tecnologías

- HTML5 semántico, CSS3 (variables `:root`, Flexbox, Grid, media queries) y JavaScript sin librerías.
- Google Fonts: **Inter** y **Material Symbols Outlined**.
- Web Speech API: `speechSynthesis` (lectura en voz alta) y reconocimiento de voz cuando el navegador lo permite.
- `localStorage` y el evento `storage` para recordar ajustes y avisar entre páginas abiertas en el mismo navegador.

## Estructura

```
landing-page-solucion/
├── index.html
├── pages/            whatsapp-oficial.html, app-adulto-mayor.html, panel-familiar.html, panel-moderador.html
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

Es una simulación: no hay servidor ni cuentas reales. En la ventana **"Iniciar sesión"** elige el rol (Familiar de confianza o Moderador) o usa **"Demo familiar de confianza"** o **"Demo Moderador"** (llenan los datos) y pulsa **"Ingresar"**, o escribe cualquier correo o celular peruano válido (9 dígitos, empieza con 9) y una contraseña de 6 caracteres o más.

## Accesibilidad

- Estructura semántica, un `<h1>` por vista, navegación completa por teclado y foco visible.
- Formularios con `<label>`, `aria-invalid` y mensajes de error en texto; resultados anunciados con `role="status"`.
- Texto con contraste AAA (≥ 7:1). Los colores oficiales del semáforo se usan en fondos de acento, bordes e íconos; para texto y botones se usan variantes más oscuras (ver `docs/hallazgos-accesibilidad.md`).
- App y chat con letra de 24 px; botones de 48 px o más y micrófonos de 68 a 110 px.
- Sin animaciones parpadeantes; respeta "reducir movimiento" del sistema.
