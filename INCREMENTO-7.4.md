# Incremento 7.4 — Cabina Live integrada

Fecha de cierre local: 30 de noviembre de 2026 (America/Tegucigalpa).
Base: `3e48670`. Rama de revisión: `codex/7.4-cabina-live`.

## Revisión previa y alcance

Se revisaron el diff y el documento 7.3, `carritoService`, `buyerOwnershipService`,
`solicitudOrigenService`, los precios en centavos, filtros de titularidad y escrituras
transaccionales. La demostración `npm run dev:demo:carrito` pasó nuevamente con
MongoDB/HTTP reales y eventos/identidad simulados: dos reservas sin cuenta,
confirmación conjunta de L 1,000.00, cero pedidos pagados generados por confirmar,
persistencia tras finalizar LIVE y reiniciar backend. Sin bloqueo crítico identificado
en ese alcance, se consolidó 7.3 **localmente por fast-forward** en
`feature/tiktok-live-integration`. Desde esa base se creó esta rama.

No se fusiona 7.4 en la central ni en main. No push, despliegue ni incremento 7.5.
MIO original, las dos POC, producción y sus configuraciones permanecen fuera del trabajo.

Se consultaron en modo lectura la normalización `src/events.js`, las reglas
`backend/purchase/rules.js` y el transporte `backend/app.js` de MIO-TikTok-POC.
Se adaptan normalización `content ?? comment`, clasificación conservadora, límites,
deduplicación y aislamiento. No se copian su inventario, cuentas anónimas, store ni
contrato de códigos limitado a letras seguidas de números. No se instala el conector.

## Cabina existente

`LiveActivo` sigue siendo la única Cabina y conserva clientes, registro rápido,
pedidos manuales, edición, cobro/entrega, resumen, pausa, finalización y cancelación.
Se integra el componente `CabinaEventos` dentro de esa página, con:

- Conexión y desconexión del proveedor simulado; cuenta ficticia, duración,
  errores y reconexiones. La etiqueta de simulación permanece visible.
- Espectadores, comentarios, likes y cantidad de eventos de likes, regalos y seguidores.
- Solicitudes, reservas aceptadas e importe **reservado sin cobrar**, separado de
  los indicadores originales de Pedidos/ventas/cobros.
- Producto destacado: código, nombre, foto si existe, precio y disponibilidad central.
- Chat, hora, username/nickname ficticios, orden de recepción y clasificación.
  Hasta 100 comentarios; seguimiento automático de nuevos comentarios configurable.
- Solicitudes pendientes con aceptación/rechazo; revisión de ambigüedades con
  selección explícita de producto. La revisión crea pendiente: no acepta por sí sola.
- Reglas y catálogo plegables; simulador privado con comentario personalizado,
  dos compradores concurrentes, repetición del ID, likes/regalos/seguidores,
  espectadores, corte, error, reconexión y fin del LIVE.

Las acciones muestran error del servidor y no reservan optimistamente en Angular.
Las actualizaciones de reserva refrescan las piezas de la captura manual. No se exige
crear cuenta ni teléfono al emisor ficticio. No se crean pedidos pagados por detectar
o aceptar una intención.

Se verificó en navegador el envío, aparición de solicitud y aceptación de `Mío BL001`:
una reserva por L 350.00, pieza retirada de captura manual y cero pedidos/cobros.
`BLUSA-01` y `VT002` quedaron disponibles para la demostración del usuario.
Se revisaron anchos 320, 768, 1024 y 1440 sin desbordamiento horizontal; se guardan
capturas [escritorio](docs/integracion/cabina-7.4-desktop.jpg) y
[móvil](docs/integracion/cabina-7.4-mobile.jpg). Son datos ficticios.

## Proveedor y procesamiento

`backend/src/live/provider.js` define `start`, `stop`, `status`, `send` y eventos
normalizados. Solo existe `SimulatedProvider`; no abre red ni utiliza credenciales.
La fábrica del host recibe el proveedor desde backend, nunca una implementación
o credencial elegida por el navegador. No hay temporizadores de reconexión infinita:
se simulan hasta tres reconexiones por conexión; desconectar libera el ensayo.

El contrato interno incluye versión de transporte, ID del evento, tipo, contenido,
username/nickname, instante de recepción, valor y sujeto del proveedor con namespace.
El normalizador simulado construye ese sujeto artificial; ignora IDs de identidad
enviados en el formulario. **Usar el nombre como sujeto ficticio es solo una facilidad
de este simulador**, no un mecanismo de identificación real. Un futuro adaptador
deberá aportar su sujeto estable desde una fuente confiable y mantener la separación
entre captura y verificación de titularidad. No habilita TikTok implícitamente.

`intent.js` compara con los códigos realmente habilitados del catálogo, incluyendo
guiones y personalizados. Reconoce tildes, caja y espacios entre palabras. Ejemplos:

| Comentario | Resultado |
|---|---|
| `Mío BLUSA-01`, `Quiero VT002`, `Apartado HOG-001` | Solicitud pendiente, si hay disponibilidad |
| `BLUSA-01` | Revisión; intención clara solo con `codigoSolo` explícitamente habilitado |
| `Mío` | Contexto destacado guardado; revisión por defecto, clara con `usarDestacado` |
| `¿Quiero VT002?`, `No quiero VT002` | Consulta/negación, sin solicitud |
| Dos códigos o cantidad no inequívoca | Revisión manual |
| Código desconocido con intención | Observación por identificar, sin reserva |
| Pieza ya asignada/reservada | Observación de agotado, sin nueva reserva |

No hay NLP externo ni IA. Las reglas son conservadoras y no cubren todo el español.
No se promete interpretar sarcasmo, todas las negaciones compuestas o cantidades.
El vendedor sigue decidiendo la aceptación.

## Persistencia y transacciones

El modelo Live recibe configuración aditiva `cabina`: handle ficticio, catálogo,
canales, agotados, reglas, captura, productos habilitados, publicaciones progresivas,
destacado y revisión. Seleccionar un destacado solo admite productos propios y
habilitados. Es único y su cambio no reescribe observaciones anteriores.

`ObservacionLive` conserva evidencia/revisión del detector y referencia opcional a
**SolicitudApartado**, no un segundo inventario o una reserva paralela. Guarda
comentario ficticio, clasificación, contexto al recibir, producto resuelto y referencia
comercial. Su índice vendedor/LIVE/evento evita repetir observaciones tras reiniciar.
Los comentarios generales se mantienen solo en memoria; las observaciones comerciales
de esta demostración sí persisten, para revisión y trazabilidad. Retención de datos
reales deberá definirse antes de instalar un proveedor real.

El comentario comercial bloquea el documento Live frente a cambio de configuración
o cierre, y guarda emisor, observación y solicitud en **una transacción MongoDB**.
`solicitudOrigenService` acepta una sesión transaccional interna opcional para
componer esa operación; las llamadas 7.3 conservan su transacción propia. Una revisión
también bloquea el LIVE y conserva el contexto original.

El índice de emisor/producto activo impide solicitudes comerciales repetidas del
mismo sujeto. El índice de evento deduplica capturas, incluidas transacciones
reintentadas. Solo se muestran referencias comerciales; claves de deduplicación,
IDs del sujeto y evidencias de identidad no salen en los DTO de la Cabina.

Aceptar/rechazar reutiliza `solicitudApartadoService` y el inventario de 7.2.
Precio y vencimiento se fijan con las reglas anteriores. Dos aceptaciones o una
aceptación y un pedido manual compiten en Mongo: una sola asignación por pieza.
Finalizar/desconectar no cancela reservas. Los comprobantes y pagos existentes no
se sustituyen. La recuperación posterior sigue exigiendo vínculo verificado de 7.1/7.3;
no se crea ningún vínculo de compradores en esta demostración.

## Transporte y autorización

Se añaden únicamente `socket.io` y `socket.io-client`, ambos fijados en `4.8.4`.
La elección de `auth` de handshake, middleware y salas se contrastó con la
[documentación oficial de Socket.IO](https://socket.io/docs/v4/middlewares/) y su
[API de servidor](https://socket.io/docs/v4/server-api/).

El host privado `scripts/dev/api.cjs` monta `/api/cabina` y `/cabina-socket`
después de validar la instalación, replica set, dbpath y metadatos DEV propios.
El Express normal **no monta estas rutas ni el transporte**, incluso activando flags.
No son endpoints públicos de simulación ni de autenticación ficticia.

- HTTP: JWT y sesión persistida MIO, rol vendedor, allowlist de pruebas, propiedad
  del LIVE y productos. Sin cookies de autenticación ni tokens en URLs.
- Socket: mismo middleware MIO en handshake, cada unión y cada envío de snapshot.
  Comprueba revocación/expiración/cuenta y propietario, no claims de vendedor del cliente.
- Sala `cabina:<vendedor>:<live>` derivada en servidor; un socket solo se une a una.
  El cliente únicamente solicita `liveId`; un ID ajeno no da acceso.
- Loopback, orígenes DEV permitidos, sin `X-Forwarded-For`, sin recuperación de salas
  que omita autenticación. Sin ngrok, OAuth, Mongo público ni terceros.
- Reconexión cliente acotada a tres intentos; al reconectar se autoriza y carga
  snapshot de nuevo. El ID efímero del socket no prueba identidad.
- Invalidaciones comerciales emitidas **después** del commit. Además, snapshot
  autorizado cada dos segundos reconcilia cambios manuales, vencimientos o una caída
  entre commit y notificación. No hay outbox durable ni entrega exactamente una vez.
- Al salir de la página se desconecta el socket; al finalizar/pausar/cancelar LIVE
  se libera el proveedor. Cierre del host elimina ticker, listeners y conexiones.

## Políticas y contrato 7.5

La configuración persiste y se valida en backend. Catálogo completo/progresivo/oculto,
chat/chat-vitrina, mostrar agotados y productos habilitados están separados del stock.
El destacado añade su referencia al conjunto publicado progresivamente.

Con el flag de políticas habilitado en DEV, el servicio de solicitud desde vitrina
rechaza nuevos apartados si el LIVE activo es solo chat, está oculto, el producto no
está habilitado o no fue publicado en modo progresivo. No modifica solicitudes,
precios ni plazos existentes. El chat puede solicitar una pieza habilitada aunque
el catálogo público esté oculto. `mostrarAgotados` no vuelve disponible una pieza.

La vitrina pública todavía no rediseña ni filtra integralmente su presentación por
estas políticas. No afirmar privacidad visual de productos ocultos: ese trabajo es
7.5. Ver [CONTRATOS-CABINA-7.4.md](docs/integracion/CONTRATOS-CABINA-7.4.md).

## Ejecución y demostración manual

Desde `D:\VANGUARDIA\MIO-DEV` (alias del worktree administrado):

```powershell
npm run dev:start
npm run dev:demo:live
npm run dev:stop
npm run dev:start
npm run dev:demo:live:prepare
```

Los valores predeterminados de `.env.dev` siguen apagados. `dev:demo:live` crea
solo un permiso privado de ocho horas ligado a esta instalación; el proceso API
aplica modo simulado, detección, políticas y carrito. Login Kit y vinculación siguen
apagados. Al vencer se rechaza la captura de la Cabina y se libera su proveedor al
próximo acceso. Quitar permiso y reiniciar para volver a todos los flags apagados:

```powershell
npm run dev:demo:live -- --off
npm run dev:stop
npm run dev:start
```

URL: **http://127.0.0.1:4207/live-activo**. Inicia sesión como `sellerA` mediante
los datos privados en `.local/dev-access.json` (no publicarlos). Las contraseñas son
ficticias de DEV y no se incluyen en documentos ni repositorio. Cuenta global real
de TikTok no participa.

1. Abre la Cabina existente. Ya hay un LIVE activo con `BLUSA-01` (L 350) y `VT002`
   (L 650) habilitados; selecciona `BLUSA-01` si es necesario.
2. Pulsa **Conectar simulado**. En el simulador deja comprador `ana.demo` y escribe
   `Mío BLUSA-01`. Pulsa **Simular comentario**.
3. Comprueba chat y solicitud pendiente. Pulsa **Aceptar reserva**. Debe aparecer
   reservada, con vencimiento y precio; no se añade un pedido ni un cobro.
4. Repite el evento con el botón de deduplicación: no debe generar otra solicitud.
5. Cambia comprador a `bea.demo`, envía el mismo comentario: debe mostrar agotado,
   sin opción de aceptar otra reserva para esa pieza.
6. Destaca `VT002`, vuelve a `ana.demo`, envía `Quiero VT002` y acepta. Son dos reservas
   del mismo sujeto ficticio, no una cuenta creada automáticamente.
7. Prueba `Mío` con la regla de destacado apagada: queda en revisión. Prueba una
   pregunta y una negación: quedan como comentarios, sin reserva.
8. Para competir sobre una pieza libre, usa **Dos compradores simultáneos** con un
   código habilitado. Dos solicitudes pueden quedar pendientes; solo una aceptación
   puede consumir la pieza. El registro manual mantiene la misma protección.
9. Los controles `viewers`, `like`, `gift`, `follow`, `disconnect`, `reconnect` y `error`
   simulan sus eventos. Los datos acumulados se distinguen del número de eventos de likes.
10. Finaliza con el control original o `end`. El proveedor se limpia. Las reservas
    persisten en Mongo y aparecen en solicitudes del vendedor por la funcionalidad
    existente de Pedidos y apartados. No se pagan ni vinculan por username.

`dev:demo:live:prepare` nunca borra ni reactiva reservas de ensayos anteriores. Si una
pieza base ya está asignada, crea un código con sufijo y lo informa; los códigos vigentes
se guardan en `.local/cabina-demo-data.json`. Puede crear otro LIVE si el anterior terminó.
No ejecutar `dev:reset` para repetir esta prueba: se perderían fixtures de demostración.

## Resultados medidos

Resultado final: **188 registros backend aprobados, 0 fallidos y 0 omitidos**
(45 unitarios, 33 del runner Mongo/identidad/relaciones, 82 del runner interno de
reservas/inventario/carrito/Cabina y 28 de credenciales). Angular: **90/90**.
Build de producción correcto, conservando ocho avisos CSS anteriores. Las nuevas
comprobaciones HTTP de Cabina pasan **11/11**; la regresión HTTP anterior pasa **8/8**.

- [tests-7.4.json](docs/integracion/tests-7.4.json): regresión Node completa, Mongo
  local real con transacciones y sockets reales; Angular y build de producción.
- [smoke-7.4.json](docs/integracion/smoke-7.4.json): 11 verificaciones HTTP DEV,
  incluida finalización y persistencia tras reiniciar realmente los servicios.
- [smoke-regression-7.4.json](docs/integracion/smoke-regression-7.4.json): las ocho
  comprobaciones HTTP de login, manuales, reservas e inventario anteriores.
- [dependencies-7.4.json](docs/integracion/dependencies-7.4.json): auditoría agregada.

Comandos:

```powershell
npm run dev:test
npm run dev:smoke:cabina
# El smoke anterior finaliza su LIVE y guarda referencias privadas para:
npm run dev:stop
npm run dev:start
npm run dev:smoke:cabina -- --verify-restart
npm run dev:demo:live:prepare
```

La suite conserva pruebas anteriores y añade reglas, proveedor, contexto destacado,
captura sin registro, duplicados, revisión, aceptación/rechazo, competencia manual,
políticas, aislamiento, sesiones revocadas, sockets, reconexión, retención visual y
limpieza. Los conteos del runner incluyen contenedores y subpruebas; no equivalen
a otros tantos escenarios comerciales independientes.

Se encontró un cierre nativo en la caché local Angular en Windows (sin error TS).
`ngc` y pruebas pasaban; al ejecutar con `CI=true` se omite esa caché y pasan tanto
el perfil de integración como el build de producción. El runner y supervisor web
usan ese ajuste; no se desactivan AOT, optimizaciones, tipos ni presupuestos. Los ocho
avisos CSS preexistentes continúan. Una pestaña abierta antes del reinicio puede
requerir recarga por módulos HMR antiguos; se comprobó la navegación tras recargar.

Auditoría npm actual: frontend 48 avisos (2 bajos, 22 moderados, 21 altos y 3 críticos),
**los mismos 48 al auditar el lockfile de 7.3 con los avisos actuales**; no hay nombres
de paquetes vulnerables nuevos en la comparación. No deben confundirse con el
conteo histórico de avisos de una fecha anterior. Backend con dependencias de
producción: cero avisos en esta consulta. No se ejecutó `audit fix --force` ni se
actualizó Angular como parte de esta integración. Requiere revisión separada antes
de habilitar entornos públicos; estos resultados no certifican ausencia de riesgos.

## Límites, operación y reversión

- Solo proveedor simulado y datos ficticios; ningún resultado acredita TikTok real,
  OAuth real, identidad oficial ni permiso comercial del conector.
- Un proceso API; hasta 50 proveedores y 100 sockets; 20 eventos/segundo por LIVE,
  cola de hasta 20 simulaciones, 100 comentarios, 5,000 IDs recientes en memoria.
  Observaciones comerciales tienen índice persistente de evento. No existe dedup
  durable de comentarios generales ni de contadores no comerciales después de reiniciar.
- Hasta 100 productos habilitados, 200 productos del vendedor, 200 observaciones
  recientes y 500 solicitudes por snapshot. Catálogos grandes requieren paginación.
  No se borran reservas al alcanzar esos límites.
- Estadísticas de conexión y chat se reinician al desconectar host/proveedor; políticas,
  evidencia comercial y reservas se reconstruyen desde Mongo. No hay archivo con
  datos de espectadores reales ni log de tokens.
- Snapshot cada dos segundos y consultas por producto: es reconciliación experimental,
  no un ensayo de carga. Optimizar consultas y paginar antes de ampliar escala.
- Aislamiento de un solo host DEV, sin coordinación multiproceso/outbox. Instalar un
  conector real exige autorización, resolver licencia/condiciones, verificación de
  identidad y adaptar el host de recepción del proveedor. El motor de inventario,
  solicitudes y reservas continúa independiente de esa integración.
- Desactivar permiso/flags, reiniciar host y conservar datos/índices para revertir.
  No restaurar índices antiguos incompatibles con emisores sin comprador. No borrar
  reservas para deshabilitar la captura.

Archivos principales: `backend/src/live/`, `models/lives.js`, `observacionLive.js`,
servicios de solicitudes/origen/lifecycle, arranque privado y scripts DEV; en Angular,
`live-activo` y `cabina-eventos` con `CabinaService`. No se cambia otra página pública
ni se importa el frontend/store experimental de Antigravity.
