# Trazabilidad de las 30 HU Core

Relación entre cada Historia de Usuario Core (Capítulo III) y su evidencia en el sitio, según la tabla 3.4 de la guía de implementación. En el código, cada elemento lleva el atributo `data-hu="HU-xxx"` para ubicarlo rápido (buscar `data-hu` en los archivos HTML).

> Los títulos completos de cada HU están en el Capítulo III del informe. Aquí se indica **dónde** y **cómo** se demuestra cada una.

## Módulo Adulto Mayor (voz y consultas)

| HU | Evidencia en la implementación | Cómo probarlo |
|---|---|---|
| HU-001 | Botón protagonista de voz de 110 px en *App › Inicio* (`#btn-mic`), "Dictar mi duda" en *Nueva Consulta* y "Consultar por voz" (72 px) en Consultas de la landing. | Tocar el micrófono: cambia a rojo, transcribe la duda y abre *Nueva Consulta*. |
| HU-003 | Tarjetas rápidas "¿Qué te preocupa hoy?" (bono/premio, número desconocido, piden dinero o datos del banco). | Tocar una tarjeta: la duda se completa sola. |
| HU-009 | Botón punteado "Adjuntar mensaje o captura de pantalla" (archivo real), "Usar una captura de ejemplo" y vista previa con "Quitar adjunto". | Adjuntar la captura de ejemplo y elegir "Responder ahora con IA". |
| HU-011 | Permiso de Contactos en el inicio de sesión, interruptor "Analizar automáticamente contactos no agregados" y bloque "Ver historial de notificaciones" de la pestaña Reportes. | *Reportes › Ver historial de notificaciones*. |
| HU-012 | Barra de navegación inferior con 4 opciones: Inicio, Reportes, Aprender y Mi perfil. | Recorrer las pestañas. |

## Veredictos Semáforo y accesibilidad de la interfaz

| HU | Evidencia | Cómo probarlo |
|---|---|---|
| HU-005 | Tarjeta de Semáforo verde / ámbar / rojo (borde de 3 px, fondo tintado al 10 %, ícono, conclusión en mayúsculas) con texto AAA. | Consultas: los tres ejemplos dan rojo, rojo y verde. |
| HU-006 | "Escuchar explicación en voz alta" (`speechSynthesis`), opción "Leer respuestas en voz alta automáticamente" y lecciones con audio en *Aprender*. | Tocar "Escuchar…" en un resultado. |
| HU-007 | Explicaciones de 60 a 90 caracteres (límite 160), sin tecnicismos. | Ver cualquier resultado. |
| HU-013 | Botones de 52 px de alto (mínimo 48 × 48), separación de 12 px, micrófono de 72 px (web) y 110 px (app). | Inspeccionar con DevTools. |
| HU-014 | Selector de tamaño de letra (Normal / Grande / Muy Grande) y Modo Oscuro en *Configuraciones*. | *Mi Perfil › Configuraciones*. |
| HU-015 | "Borrar y bloquear remitente" con confirmación y opción **Deshacer**; "Bloquear número" en contactos no agregados. | Resultado rojo › Borrar y bloquear. |

## Motor de verificación inmediata 24/7

| HU | Evidencia | Cómo probarlo |
|---|---|---|
| HU-017 | Detección de direcciones web que imitan entidades (`bono-familiar-gob.pe.cobro-seguro.com`, `serpost-entregas.info`). | Consultas: ejemplo "Falso Bono del Estado". |
| HU-018 | Detección de urgencia y pedidos bancarios ("hoy", "24 horas", "clave", "tarjeta", "Yape"). | Ejemplo "Estafa de Paquetería S/ 2". |
| HU-019 | Cotejo con dominios oficiales (`gob.pe`, `serpost.com.pe`, `bn.com.pe`, `sedapal.com.pe`). | Ejemplo "Comunicado Oficial Gob.pe" (verde). |
| HU-020 | Historial de notificaciones (segura / no segura) y detalle de cada notificación con enlaces desactivados y botones Analizar / Enviar / Bloquear. | *Reportes › Ver historial de notificaciones › +51 984 512 337*. |

## Panel del Familiar de confianza y privacidad

| HU | Evidencia | Cómo probarlo |
|---|---|---|
| HU-021 | Módulo "Contacto de Rescate" con validación de 9 dígitos peruanos. | Escribir 812345678 (error) y 912345678 (válido). |
| HU-022 | "Alerta espejo condicional" e "Consultas que Erna te envió" (llegan desde la app con "Consultar a mi familiar de confianza"). | Enviar una consulta en la app y abrir el panel. |
| HU-023 | Tarjeta "Privacidad estricta": solo alertas financieras graves, nunca chats privados. | Panel Familiar. |
| HU-025 | Ficha Ejecutiva por cada notificación no segura (remitente, tipo de amenaza, dominio real y acción sugerida), filtrable por "Riesgo financiero" o "Riesgo medio / dudoso". | Panel Familiar. |
| HU-026 | Dominio real resaltado en rojo y **no cliqueable**. | Panel Familiar › Dominio real. |
| HU-029 | "Validar Bloqueo y Advertir" → cambia a verde "✓ Validación enviada con éxito" y la ficha a "✓ Protegido con Éxito". | Panel Familiar. |
| HU-031 | Llamada rápida: "Llamar a Erna ahora" (panel) y "Llamar a Carlos ahora" (app). | Botones de llamada (`tel:`). |

## Panel del Moderador y red

| HU | Evidencia | Cómo probarlo |
|---|---|---|
| HU-033 | Fotogramas clave del video con hallazgo por fotograma. | Aceptar el caso de 15 min del "médico". |
| HU-034 | Búsqueda inversa simulada de la imagen original. | "Buscar la imagen original". |
| HU-036 | Sugerencias Minsa / Digemid para casos de salud. | Caso del "médico". |
| HU-037 | Cola de micro-tareas filtrable por duración (Todos / 5 / 10 / 15 min). | Filtros de la cola. |
| HU-038 | Reserva temporal con temporizador regresivo de 20:00 y avisos a los 10, 5 y 1 minuto. | "Aceptar Caso". |
| HU-041 | Editor con conclusión obligatoria y explicación de máximo 160 caracteres con contador. | Publicar sin conclusión. |
| HU-042 | Detector de jergas en vivo (evento `input`): phishing, malware, deepfake, URL, con botón de reemplazo sencillo. | Escribir "phishing" en la explicación. |
| HU-045 | "Publicar Veredicto" inserta la tarjeta en el repositorio del panel y en "Alertas Comunitarias" de la landing (`localStorage`). | Publicar y abrir `index.html#alertas`. |

**Total: 30 HU Core** (5 + 6 + 4 + 7 + 8).
