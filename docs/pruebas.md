# Pruebas y evidencias — cierre Fase I

Actualización M10-C8, evidencias 20/12/2026 UTC. La evidencia conserva fecha, entorno y
proveedores; no convertir mocks, omisiones o capturas de lectura en E2E productivos.

## Evidencia disponible

| Evidencia | Resultado | Qué acredita / límite |
| --- | --- | --- |
| [Regresión C8](integracion/m10-c8-regresion.json) | 185 unitarias; 94 wrappers Mongo; 167 internas de reservas; 28 credenciales; 272 Angular; build con 11 avisos CSS | Repetición completa solicitada para la candidata con HTML estático. Cero fallos/omisiones, grupos anidados no sumables. |
| [HTML C8](integracion/m10-c8-presentacion-academica.json), [HTTP](integracion/m10-c8-presentacion-http.json) y [navegador](integracion/m10-c8-presentacion-browser.json) | Ocho apartados, 1.150 palabras en main, cuatro imágenes y SVG; acceso anónimo GET/HEAD 200 | Bytes de origen/copia/build/GET iguales, sin estilos/scripts/assets externos. Solo DEV, sin publicación en Internet. |
| [PWA build](integracion/m10-c8-pwa-build.json) y [runtime](integracion/m10-c8-pwa-runtime.json) | 62 recursos íntegros, iconos, worker vigente, indisponibilidad y recuperación tras Reintentar | Solo se detuvo el preview loopback; no instalación física, modo avión ni HTTPS productivo. |
| [Regresión C5](integracion/m10-c5-regresion.json) | 185 unitarias; 94 wrappers Mongo; 167 internas de reservas; 28 credenciales; 272 Angular; build aprobado con 11 avisos CSS | Candidata local y Mongo desechable real en sus wrappers; cero fallos/omisiones. Grupos anidados no sumables como casos únicos. No repetida por cambios documentales C6. |
| [Seis flujos C5](integracion/m10-c5-flujos.json) | F1–F6 aprobados | HTTP + Mongo real local, proveedores simulados. `browserJourney:false`. Fuente/texto de seis pantallas comprobados; no E2E de navegador. |
| [Auditoría C5](integracion/m10-c5-auditoria.json) | Cuatro casos nuevos reprodujeron defecto; wrapper final 21/21 | Hooks de tres modelos; rechazo de mutación/borrado y cierre administrativo CAS. No protege un operador Mongo. |
| [Dirigidas C5](integracion/m10-c5-dirigidas.json) | 29/29 | Permisos, imágenes/Storage, avisos, reporte y respaldos con adaptadores simulados. Se solapan con otras suites. |
| [Smoke general](integracion/m10-c5-smoke-general.json) / [vitrina](integracion/m10-c5-smoke-vitrina.json) | 8/8 y 13/13 | DEV propietario, datos sintéticos; vinculación privada de fixtures no acredita OAuth/Webcast real. |
| [Export C5](integracion/modelo-datos-m10-c5.json) | 205 referencias, cero hallazgos observados | No FK, snapshot global, estados completos o producción. |
| [Respaldo formato 1 C5](integracion/m10-c5-respaldo-restauracion.json) | 33 documentos, 70 índices, 3 archivos, 12 checks API | Base/archivos desechables, formato DEV anterior. |
| [Respaldo formato 2 C6](integracion/m10-c6-restauracion-formato2.json) | 7 documentos, 70 índices y una imagen, roundtrip real | Empaquetador programado con fuente local/Storage simulado; no recupera paquete real o nube. Valida fixtures de aplicación con Mongoose. |
| [Pruebas respaldo C6](integracion/m10-c6-pruebas-respaldo.json) | 20/20, cero fallos/omisiones | Guardas, integridad y retención existentes; proveedores simulados. |
| [Capturas C6](integracion/m10-c6-capturas.json) | 8 JPEG, 3 roles | Login, lectura, navegación y logout reales DEV. No seis flujos de escritura por navegador, prueba física o producción. |

Los resultados fallidos relevantes se conservan y explican: primer F6/C5 usó un
filtro LIVE para una venta directa y se corrigió el smoke; el primer harness C6
omitió el prefijo private/ requerido por safeAsset y se corrigió su ruta. No se
relajaron reglas del producto para que pasaran.

## Reproducir en la candidata

Dependencias existentes y Mongo local, sin secretos/proveedores reales. Desde raíz:

```powershell
npm run dev:test
```

Este wrapper prepara instancias Mongo y variables de prueba propias; no improvisar
URIs. Un `npm --prefix backend test` genérico puede omitir Mongo si falta el entorno:
verde con omitidas no acredita integración. Para pruebas dirigidas usar el archivo
y su wrapper/entorno documentado; no heredar credenciales del host a subprocesos.

Con DEV propio preparado, `npm run dev:smoke` exige un LIVE fixture activo y
`npm run dev:smoke:vitrina` su demo SIMULATED. `npm run dev:smoke:m10` requiere además
admin DEV, replica/instalación propietarias y captura simulada; dura más de un minuto
por la expiración real del enlace privado. No son comandos de producción.

El simulacro nuevo no necesita la aplicación activa:

```powershell
npm run dev:backup:drill:v2
```

Usa herramientas portables 100.20.1 previamente autorizadas, no acepta argumentos,
no lee configuración real y detiene su réplica. [Detalles](RESPALDOS-RESTAURACION.md).

## Trazabilidad de flujos y consumidores

La tabla [F1–F6](M10-C5-VERIFICACION.md#seis-flujos-y-trazabilidad) relaciona URL,
archivo Angular distinto, texto literal y prueba. El [manual](manual.md) explica
roles/banderas, y el [guion](DEMO-M10.md) distingue demostración preparada de
pruebas automatizadas. Las imágenes incluyen hashes y solo datos ficticios.

Para documentación se verifican enlaces locales, rutas/strings contra código,
JSON, índice y diff, sin arrancar servicios por cada edición. C6 no cambia lógica
de aplicación ni estilos; no repite la regresión completa sin un cambio funcional
que lo justifique. El harness de respaldo se comprobó ejecutando su roundtrip real.
C8 sí repite regresión/build por solicitud expresa del responsable.

## CI C9 y verificación pendiente

`.github/workflows/pruebas.yml` define Node 24, dependencias con lockfiles, backend,
Angular y build; ramas TK-01 tienen selección dirigida propia. No sustituir una
selección dirigida por regresión completa sin explicar alcance. C8 no publicó
commits; C9 sí publicó la rama y preparó PR #32 borrador a develop.

CI del commit 2d2c3bbc3c8a2cfb97989844f771995c85d4a6a2 aprobado en
[push](https://github.com/TonyBSosa/Mio/actions/runs/50564985765) y
[PR](https://github.com/TonyBSosa/Mio/actions/runs/50565049409): 227 casos backend,
203 aprobados, 24 omitidos, cero fallos; 272 Angular en 39 archivos y build correcto
con 11 avisos CSS. Las omitidas no se cuentan como aprobadas: el job genérico no
prepara las réplicas Mongo de dev:test. La regresión completa C8 continúa separada.
El HTML descargado del artefacto Linux conserva los bytes aprobados.
[Evidencia resumida](integracion/m10-c9-ci.json), sin logs ni credenciales en Git.
El commit documental final y la integración deben tener sus propios checks verdes.
C9 no repite regresión local sin cambios funcionales nuevos; DEV sigue detenido.

Restan seis recorridos completos de navegador en entorno de entrega autorizado,
pruebas con proveedor real/correo recibido, aislamiento de archivos en ese entorno,
instalación y offline PWA en dispositivo físico, headers/salud/latencia actuales,
recuperación de paquete real y sincronización remota. Revisar protección de ramas,
CI del SHA concreto, historial y release/tag antes de declarar terminada la entrega.
No fabricar actividad, líneas o evidencias para cumplir cuotas.

[Estado compacto](../PROJECT-STATUS.md) y [matriz](M10-MATRIZ-CUMPLIMIENTO.md).
