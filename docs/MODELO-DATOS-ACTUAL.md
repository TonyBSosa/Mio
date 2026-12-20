# Modelo de datos actual — Fase I / M10-C2

Revisión: 19/12/2026. Base funcional: develop `1602ee7`. El responsable confirma
aceptación docente de MongoDB sin exigir motor relacional. Se conservan MongoDB,
Mongoose y el modelo existente. No se autorizan colecciones para completar cuotas.

Un esquema declarado no prueba una colección existente; una colección vacía no
acredita un flujo. La aceptación del motor no acredita el mínimo de 20 entidades.

## Entidades existentes

Hay 22 modelos con colección declarada: 14 entidades de negocio en una clasificación
conservadora, tres registros auxiliares y cinco colecciones de autenticación.
Se conservan todos. El export registra aparte esquema declarado y presencia real.
Los archivos de esta tabla están en `backend/src/models/`.

| Colección | Modelo | Función y relaciones principales |
| --- | --- | --- |
| clientes | clientes.js | Directorio del vendedor, con cuenta MIO o emisor opcional; referenciado por pedido. |
| productos | productos.js | Pieza unitaria, precio y código por tienda; asignación a pedido o reserva. |
| pedidos | pedidos.js | Venta registrada, precio histórico, cliente de la tienda, pago y entrega; LIVE opcional. |
| lives | lives.js | Jornada del vendedor y selección/publicación de piezas; no transmite video. |
| perfiles_vendedores | perfilVendedor.js | Identidad comercial pública y preferencias de reserva/entrega. |
| solicitudes_apartado | solicitudApartado.js | Ciclo de reserva, precio, plazos, comprador/emisor, comprobante y pedido. |
| confirmaciones_compra | confirmacionCompra.js | Confirmación de un conjunto de reservas y precios; no otro pedido o bloqueo de stock. |
| comprobantes | comprobante.js | Archivo privado y revisión de una reserva; no pago ejecutado por MIO. |
| deseos | deseo.js | Interés del comprador por una pieza; no reserva stock. |
| emisores_externos | emisorExterno.js | Participante contextual de tienda/LIVE; username no acredita titularidad. |
| observaciones_live | observacionLive.js | Evidencia de detección/revisión vinculada a pieza/solicitud, sin autoridad de stock. |
| reclamaciones_reserva | reclamacionReserva.js | Candidato y revisión de reserva externa; provisional no significa propietario. |
| notificaciones_reserva | notificacionReserva.js | Intención durable de aviso, envío fuera de la transacción y reintentos acotados. |
| auditorias_comerciales | auditoriaComercial.js | Actor, acción, entidad y fecha de decisiones comerciales. |

Auxiliares separados del mínimo conservador: `auditorias_administrativas`
(restricciones, revocaciones e intención/resultado de correo), `auditorias_identidad`
(vinculación/revocación externa) y `titulares_emisor` (guarda global de titularidad).
Sus modelos son auditoriaAdministrativa.js, auditoriaIdentidad.js y titularEmisor.js.

Autenticación excluida del formato histórico de negocio: `usuarios`, `sesiones`,
`recuperaciones`, `identidades_externas`, `desafios_identidad`. Las referencias a sus
IDs se pueden comprobar sin exportar documentos ni credenciales.

## Documentos embebidos: justificación y límites

| Estructura | Por qué permanece embebida | Límite / oportunidad |
| --- | --- | --- |
| pedidos.planEntrega | Pertenece al pedido y se consulta con su estado. Subdocumento sin `_id` propio. | Definir el contrato del lote: hoy los pedidos se actualizan secuencialmente. |
| confirmaciones_compra.lineas | Fotografía del conjunto de reservas y precios en centavos, confirmada en transacción. | Cada línea no se convierte en colección para aumentar el conteo. |
| lives.cabina | Configuración, selección, publicación y destacado de una jornada. | Conservar revisión, propiedad y transacciones de visibilidad. |
| perfiles_vendedores.modalidadesEntrega | Preferencias acotadas de local, punto común y encomienda, subordinadas a la tienda. | No representan entregas realizadas ni transportistas independientes. |
| emisores_externos.usernameHistory / evidence | Nombres observados y evidencia acompañan al sujeto contextual. | Evaluar retención/crecimiento; nunca acreditar propiedad por alias. |
| auditorias_administrativas.anterior / posterior | Fotografías subordinadas a un acto administrativo. | Completar una intención no equivale a edición libre de un hecho. |
| usuarios.legalAcceptance y metadatos de cuenta | Datos subordinados al ciclo de la cuenta. | Son soporte de cuenta, no entidades comerciales adicionales. |

Pedido, reserva, pieza y comprobante sí tienen identidad y ciclos diferentes.
Dashboard, saldo calculado y carrito derivado son consultas, no colecciones faltantes.
No se introducen fuentes de verdad paralelas.

## Relaciones e integridad

`_id` y su índice se observan en MongoDB. Un `ref` es un vínculo lógico del ODM,
no una FOREIGN KEY del motor. `required`, `enum`, `min` son validaciones Mongoose;
el export informa por separado la presencia de un validador MongoDB.

El exportador también describe 16 campos ObjectId que los consumidores ya usan sin
`ref`: notificaciones, observaciones LIVE, reclamaciones y guarda de titularidad.
Cita el consumidor sin modificar modelos. Los IDs polimórficos de auditoría no se
asignan a un destino por inferencia. Esos campos no son nuevas entidades.

| Invariante | Código y prueba existentes |
| --- | --- |
| Código único por vendedor | productos.js; producto-codigo.test.js; índice único parcial compuesto. |
| Una pieza no se asigna dos veces | inventarioService.js; inventario-mongo.test.js, reservas-aisladas.test.js. |
| Propiedad y referencias de tienda | relacionesPedido.js, authMiddleware.js; concurrencia-relaciones-mongo.test.js, auth-permisos.test.js. |
| Reserva a venta sin duplicar pedido | ventaReservaService.js; comprobantes-mongo.test.js, comercio-mongo.test.js. |
| Confirmación sin otro saldo de stock | carritoService.js; carrito-mongo.test.js. |
| Pago y entrega independientes | entregaPolicy.js, pedidoService.js; entregas.test.js, entregas-mongo.test.js. |
| Aviso posterior al commit | notificacionReservaService.js; helpers/notificacion-reserva-cases.cjs. |
| Auditoría administrativa y cambio juntos | adminAccountService.js; admin-account.test.js. |

El ejecutor compara índices declarados/observados, orden de columnas, unicidad,
filtro parcial, sparse y TTL, sin crear ni reparar índices. Agregaciones de solo
lectura comprueban tipo ObjectId, destino y vendedor cuando ambos esquemas lo
tienen. Devuelven conteos, no muestras o documentos. Cero referencias no acredita
un flujo sin datos. Las lecturas son secuenciales, sin snapshot global: no certifican
roles, estados, reglas financieras completas, referencias polimórficas o producción.

## Export reproducible

`backend/src/scripts/exportarModeloDatos.js` conserva las guardas de semana 8:
worktree DEV, perfil privado propio, réplica, dbPath y marcador de instalación,
mediante scripts/dev/config.cjs. No acepta URI, Atlas ni bypass por argumento.
Con el DEV propio activo y sin escrituras concurrentes, desde la candidata:

```powershell
node backend/src/scripts/exportarModeloDatos.js --dev-root <ruta-absoluta-worktree> --output docs/integracion/modelo-datos-m10.json
```

Salida confinada a JSON bajo docs/, creada con `wx`, sin sobrescribir. Revisar
antes de promoverla a docs/db-export.json. El snapshot anterior se conserva en
[evidencias/db-export-semana-8.json](evidencias/db-export-semana-8.json).

- resumen.tablas mantiene el formato histórico: colecciones existentes no AUTH.
- resumen.entidades_negocio aplica clasificación conservadora; soporte va aparte.
- esquemas diferencia modelos de colecciones observadas; embebidos no los aumenta.
- integridad distingue observaciones, ausencia de referencias e índices faltantes.
- origen_codigo registra base, modelos modificados y hash del exportador.

PASSED significa que terminó el ejecutor: revisar también integridad.resultado.
DEV ficticio no acredita Atlas ni habilita comercio. No publicar logs/configuración.

## Brechas y mejoras reales

El mínimo de 20 queda **no acreditado**. Se justifica y verifica el modelo existente;
no se crean colecciones, separan subdocumentos por cuota o reclasifica autenticación.

Pendientes de decisión: contrato atómico/parcial del lote; trazabilidad de pago en
todas sus entradas; referencias polimórficas y retención de evidencia. C5 corrigió
la modificación/borrado de auditoría por el ODM; no cambia privilegios directos
de Mongo ni amplía eventos registrados. Las demás oportunidades no se implementan. Abonos,
devoluciones, nuevas integraciones y rediseño frontend quedan fuera.

## Captura aprobada C1/C2

Generada el 19/12/2026, 19:00:13 UTC, en DEV propio después de los smokes ficticios
y con demo/flags apagados. No es Atlas. [Export C1/C2](integracion/modelo-datos-m10.json) y
[rechazo de sobrescritura](integracion/m10-exportador-sobrescritura.json).

| Medida | Resultado |
| --- | --- |
| Esquemas / colecciones declaradas presentes | 22 |
| Colecciones no AUTH del formato histórico | 17 |
| Negocio conservador / auxiliares | 14 / 3 |
| Relaciones descritas / entre colecciones exportadas | 63 / 32 |
| Relaciones con datos / referencias observadas | 37 / 77 |
| Tipos inválidos / sin destino / otra tienda | 0 / 0 / 0 |
| Índices declarados no observados | 0 |
| Validadores Mongo observados en el conjunto exportado | 0 |
| Estructuras embebidas descritas | 11; ninguna contada como colección |

Doce colecciones no AUTH contienen fixtures; cinco están vacías y no se llenaron
para aumentar el conteo. Las reglas ODM/servidor se acreditan por código/pruebas,
no como validadores Mongo o FKs. El origen registra modelos intactos y exportador
local modificado con hash reproducible. Sin hallazgos se limita a las referencias
observadas: no prueba reglas no ejecutadas, colecciones vacías o producción.

## Captura C5 y protección de bitácoras

19/12/2026, 19:31:38 UTC. [Export C5](integracion/modelo-datos-m10-c5.json), promovido
a [db-export.json](db-export.json). Conserva 22 esquemas, 17 colecciones no AUTH,
14 entidades de negocio y tres auxiliares. Las 32 referencias entre entidades de
negocio representan 29 pares dirigidos; no son FKs impuestas por MongoDB.

Después de los seis flujos se observan 205 referencias en 51 relaciones; cero
tipos inválidos, destinos ausentes, otra tienda o índices declarados faltantes.
Catorce colecciones no AUTH tienen fixtures y tres permanecen vacías. No se
agregan campos, índices, embebidos o colecciones; se comprobaron sus descriptores
contra C1/C2. Modelos modificados es ahora true por los hooks append-only de
las tres auditorías, no por una ampliación del dominio.

El hook común `models/plugins/appendOnlyAudit.js` bloquea modificaciones y borrado
por ODM; administración permite cerrar una intención pendiente una sola vez,
conservando su hecho original. Operadores Mongo y cobertura total de eventos
quedan fuera de esa garantía. [Defecto, pruebas y límites](M10-C5-VERIFICACION.md).
El mínimo de 20 permanece **NO ACREDITADO**.
