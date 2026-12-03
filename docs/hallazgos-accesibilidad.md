# Hallazgos y correcciones de accesibilidad y calidad

Registro reproducible según la sesión U3S12 (dónde, pasos, esperado, observado, corrección y evidencia). Entorno: Google Chrome con Chrome DevTools y Lighthouse, servidor local `python -m http.server`, noviembre y diciembre de 2026.

| # | Dónde | Pasos para reproducir | Esperado | Observado | Corrección aplicada | Evidencia |
|---|---|---|---|---|---|---|
| 1 | Paleta del Capítulo IV (todo el sitio) | Calcular el contraste WCAG de cada color sobre `#FFFFFF`. | Los ratios declarados (7.1, 7.4, 7.2 y 7.6:1, nivel AAA). | Brand Blue 5.75:1, Success Green 5.13:1, Warning Amber **3.41:1** (falla AA como texto), Danger Red 5.62:1. | Se mantienen los hex oficiales para fondos, bordes, íconos y botones. Para **texto** coloreado se crean variantes AAA: azul `#0D47A1` (8.6:1), verde `#18571C` (8.7:1), ámbar `#704A00` (7.9:1) y rojo `#961717` (8.6:1). El ámbar nunca se usa como texto. | Script de contraste y tokens en `css/styles.css`. |
| 2 | Tarjetas de semáforo (fondo tintado) | Medir el texto rojo y verde sobre su tinte al 10 %. | ≥ 7:1 | 6.72:1 y 6.89:1 con las primeras variantes (`#A31515`, `#1B5E20`). | Variantes oscurecidas a `#961717` (7.4:1) y `#18571C` (7.6:1). | Script de contraste. |
| 3 | App › Modo Oscuro | Activar Modo Oscuro y revisar filtros activos y botones en hover. | Contraste ≥ 4.5:1 | Pastilla activa con texto blanco sobre fondo claro (1.1:1) y hover azul claro con texto blanco. | Reglas específicas para el modo oscuro: pastilla clara con texto oscuro y hover `#0D47A1`. | Lighthouse en modo instantánea con el modo oscuro: 100. |
| 4 | Landing (carga inicial) | Lighthouse Desktop, navegación. | CLS ≤ 0.1 | CLS **0.322**: antes de cargar la fuente, los íconos ocupaban el ancho de su nombre en texto (por ejemplo, "download"). | Íconos con caja fija de `1em × 1em` y `overflow: hidden`. | Lighthouse: CLS sin fallas (54/54 auditorías). |
| 5 | App móvil (carga en frío) | Lighthouse Mobile, navegación. | CLS ≤ 0.1 | CLS **0.173** por el cambio de la fuente de respaldo a Inter. | `@font-face 'Inter Fallback'` con métricas ajustadas (`size-adjust`, `ascent-override`) y pantallas ocultas hasta que JS elige la inicial. | Lighthouse Mobile: 49/49 auditorías. |
| 6 | Menú hamburguesa (≤ 1024 px) | Abrir el menú en 375 px. | Enlaces y botones apilados. | Enlaces y botones superpuestos (heredaban áreas de la grilla de escritorio) y la marca tapada por el botón "Cerrar menú". | `grid-area: auto` en móvil, marca compacta y texto fijo "Menú" (el estado se comunica con `aria-expanded` y el ícono). | Captura móvil del menú. |
| 7 | Micrófono (app y simulador) | Tocar el micrófono en un equipo sin micrófono o sin permiso. | Respuesta visible en segundos. | El reconocimiento de voz quedaba esperando indefinidamente. | Vigilante de 7 s: si no llega voz, se usa una transcripción de ejemplo con aviso en `role="status"`. | Prueba automatizada: pasa a *Nueva Consulta* con la duda transcrita. |
| 8 | Tarjeta de semáforo (app) | Ver un resultado en 390 px. | Explicación de máximo 2 líneas. | La explicación ocupaba 4 líneas. | Explicaciones reescritas a 60–90 caracteres (≤ 160). | Captura del resultado. |
| 9 | Marco del smartphone (escritorio) | Medir el área útil de la app. | 390 × 800 px de pantalla. | 366 px (el borde de 12 px restaba ancho). | Marco de 414 × 824 px (390 × 800 útiles). | DevTools. |
| 10 | Barra de estado simulada de la app | Verificador estático. | Glifos ocultos a lectores de pantalla. | Tres íconos sin `aria-hidden`. | `aria-hidden="true"` en cada ícono. | Verificador estático: OK. |
| 11 | Motor de verificación (simulador) | Probar el ejemplo "Comunicado Oficial Gob.pe". | Solo motivos que correspondan al mensaje. | Aparecía "Promete un premio o bono" por la palabra "bonos" dentro de la dirección `gob.pe/bonos`. | Las palabras clave se buscan en el texto sin enlaces. | 10 casos de prueba con el veredicto esperado. |
| 12 | Tarjeta "¿Cómo funciona?" | Revisar en tablet. | Insignias alineadas. | Las insignias del paso 2 quedaban con sangría y desalineadas. | Regla específica para `.step-card .badge-list`. | Captura de tablet. |
| 13 | Botones con texto (todo el sitio) | Medir letra blanca sobre `#1565C0` y `#C62828`. | ≥ 7:1 | 5.75:1 y 5.62:1 (solo AA). | Fondos de botón `#0D47A1`, `#961717` y `#18571C`. | 8.63:1, 8.64:1 y 8.68:1. |
| 14 | App y chat | Medir el texto de lectura. | 24 px (Capítulo IV). | 18 px. | Letra de 24 px en la app y el chat; botones de 20 px. | Sin desborde a 320 px con letra "Muy Grande". |
| 15 | Chat (celular) | Abrir el chat en 390 px. | Micrófono y campo siempre visibles. | Quedaban fuera de la pantalla. | Barra de escribir fija abajo. | Captura 36a. |
| 16 | Notificación de la app | Bloquear un número por error. | Poder deshacer. | No se podía. | Botón "Deshacer bloqueo". | Captura 10b. |
| 17 | Motor de verificación | Probar "Su cuenta BCP será bloqueada en 2 horas, actualice aquí". | Rojo. | Salía amarillo. | Regla de amenaza del banco con pedido de acción. | 156 pruebas del motor. |

## Resultado de las auditorías finales (Lighthouse)

Ver `../capturas/lighthouse/` (fuera de esta carpeta) o las capturas del Word. Puntaje de **Accesibilidad: 100** en las 5 páginas, tanto en Desktop como en Mobile, en la versión final con las correcciones de diseño.
