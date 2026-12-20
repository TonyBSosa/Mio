# M10-C8 — integración final y validación local

Evidencias del 20/12/2026 UTC. Rama codex/m10-cierre, base develop 1602ee7.
El responsable aprobó C7 y autorizó integrar su HTML sin modificarlo, verificar
UX/UI 04C.5, regresión/build/PWA/acceso DEV y preparar candidata/plan. Sin commits,
push, merge, etiquetas o despliegues; no publicación en Internet.

## HTML aprobado e integración

Origen: presentacion-mio-m10-c7.html, archivo indicado por el responsable en
Antigravity. [Copia final](../frontend/public/presentacion-mio.html), sin cambiar
diseño o contenido. Origen, copia, build y GET del DEV/preview tienen SHA256:

`115eb7081c22d99a6e82562c3afb6ac1ba0acf915fdf279efd669617a32a7872`

Tamaño 388.100 bytes. .gitattributes impide normalización de texto solo para ese
archivo. Angular ya copia public/ como assets: no se agrega componente, dependencia,
guard o copia de la presentación en la SPA.

- DEV sin sesión: `http://127.0.0.1:4207/presentacion-mio.html`.
- Build local: `http://127.0.0.1:4307/presentacion-mio.html`.
- URL propuesta después de aprobación/despliegue:
  `https://mio-web.onrender.com/presentacion-mio.html`, no publicada/verificada aquí.

«Pública en DEV» significa sin autenticación en loopback. No se abrió túnel o hosting.
DEV/preview se detienen al cierre; las URLs locales requieren volver a iniciarlos.

[Origen](integracion/m10-c8-presentacion-origen.json),
[HTTP](integracion/m10-c8-presentacion-http.json) y
[navegador](integracion/m10-c8-presentacion-browser.json).
GET/HEAD 200, text/html, sin cookie/autorización, redirección o Set-Cookie. GET devuelve
los bytes aprobados. El navegador confirma título, ancla de arquitectura, cuatro
imágenes cargadas y cero errores de consola.

![Presentación aprobada, servida sin cambios en DEV](evidencias/m10-c8/presentacion-dev.jpg)

## Requisitos académicos del HTML

[Verificador](../scripts/dev/verify-presentation.cjs): `npm run dev:verify:presentation`.
Usa dependencias existentes, sin ejecutar scripts/cargar recursos; comprueba hash,
estructura y decodificación de imágenes. [Resultado](integracion/m10-c8-presentacion-academica.json).

| Condición | Resultado |
| --- | --- |
| Ocho apartados: problema, solución, funcionalidades, arquitectura, tecnologías, manual, segmento/cliente y autoría | Presentes; portada adicional. |
| Mínimo 700 palabras | 1.150 en main, excluyendo SVG, estilos y scripts. |
| Mínimo tres visuales | Cuatro imágenes embebidas decodificables y un SVG inline; imágenes con alt. |
| Archivo autocontenido | Cero scripts, hojas externas o referencias externas de assets; CSS inline. |
| Enlaces | Aplicación/repositorio HTTPS presentes; no se visitó producción para probarlos. |
| Token público | LEARN-CAP-D03DECFA presente. |
| Autor y cliente | Tony Sosa; segmento objetivo, sin cliente formal acreditado. |
| Navegación | Anclas válidas, idioma es y título presentes. |

La revisión estructural no certifica todas las afirmaciones del producto. La
redacción aprobada permanece intacta; avisos reales y salvedades se conservan en
la matriz. No se convierte el conteo de 22 esquemas en cumplimiento de 20 negocios.

## UX/UI 04C.5: no duplicar

Original Antigravity 7c7d9ab; traslado integrado 38432cf2172a3f9cf242e7a1d594320026dcfb6d,
ancestro de la candidata. Ambos patch-id estables coinciden:
`b39268732758bfba86ebca62d1f54892626c7cbe`. Los ocho archivos afectados son idénticos
al commit integrado; b48a88d de cierre documental también está en la historia base.
[Evidencia](integracion/m10-c8-ux04c5.json). Sin reaplicar/cherry-pick/merge o cambios visuales.

## Regresión, build y smoke

[Regresión completa nueva](integracion/m10-c8-regresion.json): 185 unitarias,
94 wrappers Mongo, 167 internas de reservas, 28 credenciales y 272 Angular;
cero fallos/omisiones. No sumar grupos anidados como casos únicos. Build aprobado
con los 11 avisos CSS existentes, sin cambiar presupuestos. Dos pruebas del helper
de build PWA aprobadas y [smoke general](integracion/m10-c8-smoke-general.json) 8/8.

Mongo usa bases/réplicas aisladas y proveedores simulados. Resultados nuevos con
nombres C8 e históricos preservados. No se instalaron/actualizaron paquetes. El
build QA usa API relativa al proxy DEV y no es un bundle para subir a producción.

## PWA: comprobaciones y límites

[Artefacto](integracion/m10-c8-pwa-build.json): manifest standalone/es, inicio
/bienvenida, iconos 192/512, maskable y apple-touch-icon 180 verificados por dimensiones.
62 recursos del hashTable íntegros; dependencias iniciales prefetched. Sin dataGroups
ni caché de API. La URL .html independiente se excluye de navegación SPA y no se
agrega a la caché offline de la aplicación.

[Runtime](integracion/m10-c8-pwa-runtime.json): worker NORMAL y cliente en la versión
vigente, con hash igual a ngsw.json compilado. También se observó una versión
anterior del origen local; una nueva navegación tomó la actual, sin purgar datos
ni activar actualizaciones sobre formularios abiertos.

Se detuvo solo el preview propietario 4307, manteniendo API DEV saludable y red del
host. Al recargar /tiendas, el shell cargó desde caché y mostró «MIO necesita conexión
a Internet», sin UI comercial. Al reiniciar el preview y pulsar «Reintentar» regresó
la consulta de tiendas ficticias. Capturas online, indisponibilidad y recuperación
se conservan bajo evidencias/m10-c8.

Esto prueba indisponibilidad real del servidor local. No acredita modo avión,
instalación física, Safari/iOS o HTTPS productivo; permanecen pendientes.

## Candidata y siguiente autorización

[Manifiesto local](integracion/m10-c8-candidata.json),
[cierre](integracion/m10-c8-cierre.json) y
[plan de despliegue/rollback](M10-C8-DESPLIEGUE-ROLLBACK.md).
La referencia es el árbol local sobre una base conocida, no un commit final
inexistente. Se preservan C1/C2/C5/C6 e informes anteriores.

Mínimo 20 NO ACREDITADO. Siguen pendientes seis recorridos completos productivos,
correo/Storage real, PWA física, restauración operativa de paquetes reales,
sincronización remota y revisión de historial/CI/tag. No hay funciones comerciales,
colecciones o cambios de identidad nuevos. DEV/preview detenidos, banderas previas
conservadas. Se entregan resultados y se detiene C8 a la espera del responsable.
Consumo de entrada/salida/cache, llamadas, archivos y localización: N/D.
