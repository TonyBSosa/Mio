# M10-C5 — verificación del cierre

Captura histórica de C5. La comprobación posterior del formato 2 y la documentación
final se registran en [C6](M10-C6-DOCUMENTACION.md); no alteran los resultados C5.

19/12/2026. Candidata local `codex/m10-cierre`, base develop `1602ee7`.
El responsable aprobó C1/C2 y autorizó C5 en DEV aislado, con corrección exclusiva
de defectos confirmados. C3/C4, destinados a nuevas colecciones, quedan cancelados.
Se conserva MongoDB/Mongoose y el modelo existente. **Mínimo de 20 entidades: NO
ACREDITADO**. No se modifica producción ni se realizan commits, merges, pushes o despliegues.

## Resultado y alcance

- Seis flujos aprobados por HTTP con MongoDB real local y proveedores simulados.
- Regresión completa aprobada: 185 unitarias, 94 wrappers Mongo, 167 pruebas internas
  de reservas, 28 de credenciales y 272 Angular. Ningún fallo u omisión; build con
  11 avisos CSS existentes. Los grupos anidados no deben sumarse como casos únicos.
- Pruebas dirigidas 29/29; smoke convencional 8/8 y vitrina 13/13.
- Export posterior: 205 referencias observadas en 51 relaciones; cero tipos
  inválidos, destinos ausentes, cruces de tienda o índices declarados faltantes.
- Respaldo/restauración sintéticos aprobados: 33 documentos, 70 índices y tres
  archivos; 12 comprobaciones HTTP sobre la base restaurada.

Evidencias: [regresión](integracion/m10-c5-regresion.json),
[dirigidas](integracion/m10-c5-dirigidas.json),
[flujos](integracion/m10-c5-flujos.json),
[smoke general](integracion/m10-c5-smoke-general.json),
[vitrina](integracion/m10-c5-smoke-vitrina.json),
[export](integracion/modelo-datos-m10-c5.json) y
[restauración](integracion/m10-c5-respaldo-restauracion.json).
La [matriz de cumplimiento](M10-MATRIZ-CUMPLIMIENTO.md) conserva las brechas académicas.

## Defectos confirmados y correcciones

**Bitácora modificable mediante Mongoose.** Aunque las rutas no ofrecen edición,
las auditorías comercial y de identidad admitían modificaciones/borrados mediante
el ODM. La administrativa permitía alterar sus fotografías y reescribir resultados.
Cuatro casos nuevos reprodujeron el defecto antes de corregirlo: TAP 15 aprobadas,
seis fallos contando padres. Después: 21/21 en el wrapper dirigido.

`backend/src/models/plugins/appendOnlyAudit.js` protege los tres modelos existentes
frente a save de documentos persistidos, actualizaciones, reemplazos, bulkWrite y
borrados por las vías ODM comprobadas. Rechaza con `AUDIT_APPEND_ONLY`.
Administración conserva exclusivamente el cierre atómico de una intención pendiente:
filtro por `_id` y `resultado: pendiente`, resultado terminal, fecha de finalización
y detalle limitado. Una repetición ya no encuentra la fila pendiente. Actor, motivo,
entidad, fecha original y fotografías no se reescriben.

Evidencia [antes/después](integracion/m10-c5-auditoria.json).
Prueba: `backend/test/helpers/audit-integrity-cases.cjs`, integrada en
`admin-account.test.js`. Se preservan campos, índices, colecciones y servicios
comerciales. Esta protección es de aplicación/ODM: **no impide que un operador con
acceso directo a Mongo modifique datos**. Tampoco amplía por inferencia los eventos
auditados; la cobertura de todos los hechos financieros sigue pendiente de decisión.

**Limpieza incompleta del smoke convencional.** La falta de LIVE activo causaba un
acceso a null antes del finally y dejaba cuatro sesiones de prueba. El harness ahora
valida explícitamente la precondición y cierra todos los tokens abiertos, incluso
en ese fallo. [Reproducción corregida](integracion/m10-c5-smoke-cleanup.json): cero
sesiones nuevas remanentes. No cambia reglas del producto ni prepara un LIVE ajeno.

El primer intento de F6 filtró erróneamente una venta de vitrina local por LIVE:
esa venta pertenece al canal directo. Se corrigió el filtro del smoke, se verificó
el incremento contra su saldo inicial y se repitieron los seis flujos completos.
[Primer intento conservado](integracion/m10-c5-flujos-primer-intento.json).

## Seis flujos y trazabilidad

Las URLs son del DEV ficticio, detenido al cierre. Cada archivo y texto fue
comprobado contra el código fuente; no representan capturas de navegador.
`browserJourney: false`: la prueba HTTP y las pruebas Angular no sustituyen un
recorrido completo de interfaz ni la demostración en producción.

| Flujo | URL DEV | Archivo distinto / texto literal | Verificación y pruebas asociadas |
| --- | --- | --- | --- |
| F1 Acceso y permisos | http://127.0.0.1:4207/login | `frontend/src/app/pages/login/login.html`: «Iniciar sesión» | Cinco cuentas ficticias, tres roles, rechazo 401/403 y logout; smoke M10 F1, auth-permisos.test.js, admin-account.test.js, login.spec.ts. |
| F2 Inventario | http://127.0.0.1:4207/productos | `frontend/src/app/pages/productos/productos.html`: «Catálogo de productos» | Alta, duplicado 409, otra tienda 404, búsqueda y paginación; F2, producto-codigo.test.js, producto-busqueda.test.js, productos.spec.ts. |
| F3 Operación LIVE | http://127.0.0.1:4207/live-activo | `frontend/src/app/pages/live-activo/live-activo.html`: «Operación de Live en vivo» | Conexión/comentarios simulados, publicación sanitizada y cierre; F3, live-observation.test.js, live-activo.spec.ts. |
| F4 Apartado y confirmación | http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101 | `frontend/src/app/pages/catalogo-publico/catalogo-publico.html`: «Solicitar apartado» | Comprador local, propiedad, stock reservado, rechazo de precio manipulado, confirmación idempotente; F4, carrito-mongo.test.js, reservas-aisladas.test.js, vitrina-publica.spec.ts. |
| F5 Comprobante, pago y entrega | http://127.0.0.1:4207/pedidos | `frontend/src/app/pages/pedidos/pedidos.html`: «Pedidos y apartados» | Tipo real, recodificación WebP, accesos ajenos rechazados, vencimiento real tras 61 s, renovación, doble aprobación sin doble pedido, entrega; F5, comprobantes-mongo.test.js, comprobante-imagen-storage.test.js, entregas-mongo.test.js, comprobantes-pedidos.spec.ts. |
| F6 Métricas y exportación | http://127.0.0.1:4207/resumen | `frontend/src/app/pages/resumen/resumen.html`: «Resumen de ventas, pagos y entregas» | Delta de una venta de 125, pago/entrega conciliados, CSV por vendedor, comprador 403 y fórmula neutralizada; F6, reporte-policy.test.js, resumen.spec.ts. |

`scripts/dev/smoke-m10.cjs` (`npm run dev:smoke:m10`) requiere DEV propio, fixtures,
admin preparado mediante `dev:admin:prepare` y demo LIVE exclusivamente SIMULATED.
No crea usuarios por sí mismo. No habilita OAuth, Webcast ni proveedores reales.
Sus registros son ficticios y quedan en la DB DEV propia; no borra historial.

## Archivos privados y notificaciones

La autorización y los estados se comprobaron por API. Storage usa el adaptador
privado en memoria de DEV, con concesiones de 60 segundos y `Cache-Control: no-store`.
Se verificó carga inválida, otra cuenta/tienda, descarga autorizada, caducidad y
renovación. No acredita disponibilidad o políticas actuales de Supabase.

Para notificaciones se utilizó la reserva real del flujo, su productor transaccional
y el worker existente: dos altas produjeron un único aviso; una ejecución simulada
lo procesó y la siguiente no lo repitió. El callback solo aceptó destinatarios DEV.
No se enviaron correos. La bandera temporal se limitó al proceso de prueba; no se
acredita envío automático por la API ni recepción SMTP/Brevo real.

## Respaldo y restauración

Con autorización expresa se descargó Database Tools 100.20.1 para Windows x64 desde
el [archivo oficial](https://www.mongodb.com/try/download/database-tools/releases/archive).
La [documentación de MongoDB](https://www.mongodb.com/docs/database-tools/) declara
compatibilidad con MongoDB 8.2. Extracción portable bajo `.local`, sin instalador,
PATH o configuración del respaldo programado. El checksum oficial consultado
devolvió AccessDenied; el SHA256 calculado coincide con el publicado por
[Chocolatey](https://community.chocolatey.org/packages/mongodb-database-tools/100.20.1).
Los ejecutables no incluyen firma Authenticode. No se presenta ese contraste
secundario como checksum o firma emitidos por MongoDB.

Se ejecutó `scripts/dev/backup-drill.cjs` con entorno saneado, réplica loopback
propia y DBs aleatorias `mio_pruebas_m905_source_*` / `mio_pruebas_m905_restore_*`.
No se leyó un respaldo real ni se conectó producción, Atlas o Drive. El simulacro
restauró una copia independiente, conservó BSON, índices, relaciones, totales e
imágenes y rechazó un paquete dañado antes de escribir el destino. También rechazó
restaurar sobre una DB no vacía y comprobó unicidad y aislamiento mediante la API.

Las 23 colecciones del simulacro incluyen 22 modelos existentes y una sonda técnica
BSON exclusivamente desechable. **No son 23 entidades de negocio** ni cambian el
modelo de MIO. Los directorios privados no se incorporan a Git.

**Brecha conservada:** este simulacro prueba el formato 1 de `scripts/dev/backup.cjs`.
El respaldo programado de `scripts/backup/real.cjs` genera formato 2 y declara
«Sin restauración». Sus pruebas funcionales verifican paquetes, corrupción y
retención, pero no acreditan restauración de ese formato. Diseñar ese recorrido
requiere un incremento concreto autorizado; C5 no lo agrega ni relaja guardas.

## Cierre local

Se promueve el export C5 a `docs/db-export.json`; la captura aprobada C1/C2 permanece
en `docs/integracion/modelo-datos-m10.json` y la histórica de semana 8 se conserva.
[Comparación estructural](integracion/m10-c5-modelo-conservado.json).
Sin nuevos campos, índices o colecciones de aplicación; los hashes de tres modelos
cambian por los hooks de auditoría y el export lo declara. No se han instalado
paquetes ni modificado lockfiles, configuración externa o presentación del frontend.
DEV detenido, demo apagada y flags predeterminados conservados. No iniciar otro
incremento por inferencia. Consumo de tokens, caché, llamadas, archivos y tiempo de
localización: N/D.
