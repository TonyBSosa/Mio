# Contratos Cabina 7.4 y preparación 7.5

Estado: implementados exclusivamente en host DEV privado con proveedor simulado.
7.5 no está implementado. No instalar el conector real por seguir este documento.

## HTTP privado

Prefijo `/api/cabina/:liveId`. Sesión MIO Bearer vigente, vendedor autorizado,
loopback/origen DEV y propiedad comprobados en servidor; respuestas `no-store`.

| Método / sufijo | Entrada | Efecto |
|---|---|---|
| GET `/` | Sin sellerId | Snapshot autorizado |
| PATCH `/config` | Subconjunto de políticas descritas abajo | Persiste configuración del LIVE activo |
| POST `/connect` | `{}` | Inicia proveedor simulado; no crea LIVE ni inventario |
| POST `/disconnect` | `{}` | Libera proveedor y chat; no cancela reservas |
| POST `/simulate` | `type`, `id?`, `content?`, `username?`, `value?` | Normaliza evento artificial; ignora identidades autodeclaradas |
| POST `/reviews/:id` | `accion: revisar/rechazar`, `productoId?` | Resolver observación; revisar crea solicitud pendiente |
| POST `/requests/:id` | `accion: confirmar/rechazar` | Delega al servicio de solicitudes existente |

Estados HTTP: 400 contrato inválido, 401 sesión, 403 rol/origen, 404 recurso ajeno
o no disponible, 409 estado/concurrencia, 429 volumen y 503 flag/límite/infraestructura.
Ante timeout no suponer fallo de la transacción: consultar snapshot antes de repetir.

Configuración: `handle`, `catalogo: completo|progresivo|oculto`,
`canales: chat|chat_vitrina`, booleanos `mostrarAgotados`, `codigoSolo`,
`usarDestacado`, `captura`; `productosIds` propios (hasta 100) y `destacadoId`
habilitado o vacío. `publicadosIds` y revisión son mantenidos por backend.
Cambiar configuración no modifica precios, stock ni plazos de reservas existentes.

Snapshot v1: `liveId`, `estadoLive`, `source: SIMULATED`, `config`, `catalogo`,
`productosVendedor`, `solicitudes` (observación con referencia comercial opcional),
`connection`, `startedAt`, `comments` limitados y `stats`.
Importe reservado: `stats.reservadoCentavos`, entero HNL; no ingreso pagado.
El DTO no incluye subject externo, Open/Union ID, credenciales ni hashes de evento.

## Socket.IO

Path `/cabina-socket`; `auth.token` nunca en query. `cabina:join({liveId}, ack)`
autoriza la sesión y recurso actuales, abandona sala anterior y devuelve
`{ok:true,state}` o error genérico. Sala derivada en servidor por vendedor y LIVE.
`cabina:state` lleva snapshot v1 autorizado, tras invalidación post-commit y cada
dos segundos. Revalidación de sesión por envío; revocar/cerrar sesión desconecta.
No se acepta nombre de sala ni propietario del frontend. Al reconectar se vuelve
a unir y reconciliar. No depender de `socket.id` para identidad o deduplicación.

Es un transporte de proyección: emisión comercial tras commit; caída antes de
emitir se resuelve leyendo Mongo. No hay outbox persistente ni garantía exactly-once.
Los cambios de rutas anteriores y pedidos manuales se reconcilian con el mismo snapshot.

## Contrato del proveedor

El normalizador simulado produce `id`, `type`, `content`, `username`, `nickname`,
`receivedAt`, `value`, `source: SIMULATED` y `sender` interno (plataforma, namespace,
sujeto artificial). Tipos: comment, like, gift, follow, viewers, disconnect,
reconnect, error, end. Métodos: start/stop/status/send; evento interno `event`.
El host traduce el input a evidencia/solicitud; el motor comercial no conoce sockets
ni SDKs de proveedores. Solo hay fábrica simulada instalada.

Para proveedor real futuro: adaptador de confianza debe proporcionar sujeto estable,
no username como identidad; conectar la recepción asíncrona al host, definir
verificación, retención y límites y resolver licencia/condiciones antes de habilitar.
La interfaz del simulador nunca podrá elegir una identidad real ni crear su vínculo.

## Vitrina 7.5 (pendiente)

Usar la vitrina existente y la cuenta global MIO, no otra app ni inventario local.
Construir presentación desde la configuración persistida y disponibilidad central:

- Completo: todos los productos habilitados para esa transmisión.
- Progresivo: solo los habilitados que el backend registra como publicados.
- Oculto: sin exposición del catálogo LIVE.
- Agotados: visibilidad opcional, sin permitir reservarlos.
- Solo chat: botón de solicitar desde vitrina deshabilitado; backend ya rechaza.
- Chat y vitrina: solicitud sujeta a habilitación/publicación y disponibilidad.

7.4 valida la creación de solicitudes de vitrina con estas políticas en DEV, pero
no oculta todavía la presentación pública integral. La lista de publicados no es
stock ni orden comercial. Un producto oculto no pierde reservas ni propiedad.

Conservar rutas 7.3 de carrito para el comprador autenticado y verificado. No entregar
reservas candidatas por username; no copiar el login/store de MIO-Buyer-Experience.
Mostrar solicitud, reserva aceptada, confirmación del comprador, pago y entrega como
etapas distintas. Persistencia de reservas independiente del ciclo de vida del LIVE.
No implementar 7.5 hasta revisión y aprobación posteriores.
