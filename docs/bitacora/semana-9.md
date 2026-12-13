# Bitácora — semana 9: listo para el mercado

Cierre M9-08C: 13 de diciembre de 2026, America/Tegucigalpa. Evidencia agregada y
procedimientos: [operación](../operacion.md). Sin credenciales, claves, copias reales,
datos personales ni logs privados adjuntos.

## Trazabilidad

| Incremento | Resultado y referencia |
| --- | --- |
| M9-01 | UX y accesibilidad, validaciones y prevención de envíos duplicados; de45eed |
| M9-02 | Medición, paginación de vitrina, carga diferida y estabilidad; 7dae451 |
| M9-03 | PWA instalable, offline y SEO básico sin caché API privada; cc6f2ec |
| M9-04 | Salud, registros y diagnóstico seguro; ab7e083 |
| M9-05 | Cifrado, copia independiente y restauración sintética real; 4b9f3cd |
| M9-06 | Indicadores, filtros por periodo y CSV; 26a356c |
| M9-07 | Notificación durable de reserva aceptada; f54a556 |
| M9-08A | Consolidación, privacidad y embudo acumulativo; 448d1f6 |
| M9-08B.1/B.2 | Integración 1fe761d; posterior reconciliación con TK-01 y publicación 9045e40 |
| Respaldos automáticos | Ejecutores reales separados, tarea Windows y Google Drive; d4a9b72 |
| M9-08C | Integración/publicación de respaldos, documentación y etiqueta/release semana-9 sobre el commit final aprobado por CI |

No se descartaron los cambios pendientes del checkout principal, ni se modificaron main,
reglas, arquitectura o integraciones experimentales. Se conservan los historiales M9 y TK-01.
El responsable confirma 9045e40 desplegado desde develop en ambos servicios Render;
la etiqueta final incluye además respaldos locales y documentación. No se afirma que
crear el release cambie automáticamente el SHA activo de Render.

## UX y accesibilidad

Mejoras puntuales sobre componentes existentes: mensajes útiles, errores relacionados
con campos, foco de teclado, estados de carga, anuncios accesibles, nombres y prevención
de doble envío. Revisión local integrada a 360/1440 px sin desbordamiento horizontal
reportado en las vistas comprobadas. No se presenta una certificación WCAG completa ni
una prueba nueva con usuarios reales en este cierre. Android físico y standalone se
confirmaron posteriormente por el responsable, con offline y recuperación de Internet.

## Rendimiento: antes y después de M9-02

Valores históricos recuperados de perf-before-raw.json y perf-after-raw.json, privados
fuera de Git. Tres corridas por pantalla y fase; tabla con medianas. Build de producción
en laboratorio local, datos sintéticos y solicitudes externas bloqueadas; Chrome
158.0.8127.109, viewport 360×800, DPR 2, CPU ×4, latencia 150 ms, descarga 200 000 B/s
(1,6 Mbit/s), subida 93 750 B/s (0,75 Mbit/s), caché deshabilitada.

LCP/CLS corresponden a navegación; el valor INP fue registrado por la sonda de
interacciones controladas (búsqueda/filtros/apertura de formulario/acciones LIVE).
Es laboratorio, no usuarios reales/CrUX ni un percentil de campo. No se usa TBT como
INP ni se atribuye INP a Lighthouse en modo Navigation. La selección de interacciones,
variabilidad de CPU y ausencia de servicios externos limitan la generalización.

| Pantalla | LCP antes → después (s) | INP registrado antes → después (ms) | CLS antes → después | Recursos antes → después (bytes) | Solicitudes antes → después |
| --- | --- | --- | --- | --- | --- |
| Artículos | 1,736 → 2,176 | 96 → 104 | 0,0151 → 0,0151 | 1 834 027 → 1 822 010 | 30 → 31 |
| Cabina LIVE | 2,104 → 2,732 | 184 → 80 | 0,3214 → 0,0129 | 425 312 → 413 461 | 34 → 35 |
| Vitrina | 6,744 → 6,216 | 296 → 112 | 0,7775 → 0 | 991 387 → 870 001 | 27 → 28 |

No todas las métricas mejoraron: LCP aumentó en artículos y LIVE y sigue alto en
vitrina. La reducción de CLS y trabajo interactivo sí es visible en estas muestras.
Los bytes son recursos contabilizados por la sonda, no una medición de tráfico comercial.
Los endpoints y Render no se sometieron a pruebas de carga productivas.

El grafo estático de bundles iniciales de los builds M9-02, reconstruido desde los
metafiles perf-stats-before/after (entrada main, estilos e imports estáticos, excluyendo
imports dinámicos), pasó de 516 402 a 470 975 bytes: aproximadamente −8,8 %. No se subió
el presupuesto para ocultar el aviso. La cantidad/tamaño de chunks diferidos no debe
confundirse con el tamaño inicial; no es el tamaño del build final de este release.

### Referencia posterior M9-08A

Medianas de tres corridas de perf-comparable-raw.json bajo el perfil registrado:

| Pantalla | LCP (s) | INP registrado (ms) | CLS |
| --- | --- | --- | --- |
| Artículos | 2,656 | 152 | 0,0151 |
| Cabina LIVE | 3,088 | 120 | 0,0111 |
| Vitrina | 5,988 | 112 | 0 |

Objetivos: LCP ≤2,5 s, INP ≤200 ms, CLS ≤0,1. En esta referencia las tres medianas LCP
quedan fuera del objetivo; INP y CLS están dentro solo para el laboratorio muestreado.
Son otra revisión/corrida, no mediciones del integrado 9045e40, d4a9b72 o commit final.
Las otras corridas históricas fluctúan; no se escogió la más favorable para declarar
cumplimiento. No se repitió ni se optimizó rendimiento durante M9-08C.

Se observó históricamente una primera respuesta API de 17,26 s en M9-02; no se demostró
que fuera arranque en frío. No se atribuye automáticamente al código o a Render.

## Evidencia operativa y de recuperación

| Requisito | Evidencia real y límite |
| --- | --- |
| Salud | Responsable confirma endpoint y Health Check; GET público M9-08C: 200, {"ok":true}, no-store |
| Manejo de fallas | Desconexión Mongo, timeout, excepciones, conectividad y proveedor simulados localmente; no se causaron fallas en producción |
| Monitoreo | Health Check y notificaciones de fallos Render configurados; recepción de una alerta de caída no confirmada |
| Errores Angular | Manejo/interceptor locales; no hay colector remoto acreditado |
| PWA | Instalación Android físico, standalone, offline y retorno de Internet confirmados por el responsable; no nuevo ensayo físico en este cierre |
| SEO | Metadatos, Open Graph y robots implementados; no prueba de ranking ni de todas las tarjetas compartidas |
| Correo | Reserva aceptada recibida en Gmail y Brevo comprobado por el responsable; no se envió otro correo para documentar |
| Respaldo real | 13/12/2026 09:48 Honduras: 23 colecciones, 1 archivo privado, tarea código 0; copia cifrada vista en Drive web |
| Restauración M9-05 | 11/12/2026 19:57:26–19:57:32 Honduras: PASSED, 33 documentos, 21 colecciones, 62 índices, 3 archivos sintéticos |
| Restauración ampliada | 11/12/2026 22:28 Honduras: PASSED, 33 documentos, 23 colecciones, 70 índices, 3 archivos sintéticos |
| Automatización | MIO-Respaldo-Diario, 20:00 Honduras, ejecución pendiente al volver a estar disponible/iniciar sesión, dos reintentos y exclusión de concurrencia |
| Rotación | Ocho copias sintéticas + una nueva → siete; fallos conservaron anteriores; archivos ajenos intactos, prueba aislada en unidad Drive el 13/12 |

Los reportes privados de restauración se consultaron selectivamente para fechas y
cantidades; no se publican inventarios de usuarios ni datos. El ensayo hizo restauración
real con herramientas oficiales en Mongo local aislado. No restauró la copia real Atlas
ni el formato por bloques de los respaldos automáticos: pendiente si se exige ese ensayo.

## Negocio y seis recorridos

La métrica seleccionada del [Lean Canvas provisional](../vision.md) es porcentaje de
pedidos completos; definición implementada: pagados y entregados entre pedidos vigentes,
excluyendo cancelados, cero si no hay población. No se inventa una tasa comercial real.
Embudo: vigentes → pagados → pagados y entregados, misma población/periodo, sin mezclar
visitas o solicitudes. Reportes y CSV filtran por vendedor, origen y creación en Honduras;
los estados de pago/entrega son actuales, no eventos históricos. El CSV protege contra
fórmulas y limita datos expuestos. La notificación registra pendiente dentro de la
transacción, envía fuera de ella y diferencia proveedor aceptado de recepción efectiva.

Los seis flujos y sus niveles local/productivo constan en [operación](../operacion.md#seis-flujos-y-nivel-alcanzado):
acceso; artículos; LIVE; vitrina/reserva; comprobante/pedido/entrega; resumen/embudo/CSV.
No se afirma un nuevo recorrido productivo integral de los seis ni capturas de clientes reales.

## Validaciones de cierre y límites

La reconciliación 9045e40 pasó 36 pruebas dirigidas backend y 41 Angular, además de su
workflow habitual aprobado. Respaldos: 20 pruebas dirigidas aprobadas (incluyen nueve
pruebas de guardas M9-05 y once de la rutina real); las once se repitieron para rotación,
no son once adicionales. Se comprobó además la tarea real y su acceso a la unidad Drive.
En M9-08C no se arrancó otro DEV, no se repitieron todos los smokes ni pruebas físicas.
GitHub Actions del commit final es el control de publicación; consultar el enlace del
release semana-9. No adjuntar sus artefactos de diagnóstico privados ni secretos.

Las cuatro URLs académicas respondieron 200 en el cierre. Manifest/ngsw/robots: 200;
la respuesta inicial incluyó nosniff/HSTS pero no CSP/X-Frame-Options y la caché observada
no coincide por completo con render.yaml. Configuración pendiente del titular si necesita
acreditar esas cabeceras. No se cambió Render ni se añadió funcionalidad para cerrar.

Pendientes explícitos: objetivos LCP; evidencia de alerta realmente recibida; monitoreo
remoto Angular no instalado; prueba final productiva de CSV/ruta privada si la evaluación
la exige; restauración de un respaldo automático real/formato 2 en destino aislado.
Mantener IP Atlas autorizada, Windows con sesión abierta y Drive sincronizando; conservar
clave offline separada. La sincronización diaria está delegada al cliente Drive, no a una
API ni a un verificador remoto programado. No se inicia otro ciclo de desarrollo.
