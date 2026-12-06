# Contratos técnicos — propuesta v0.1

Fecha: 29/11/2026. Documento de diseño; no introduce colecciones, migraciones ni endpoints comerciales. La referencia es MIO `046e105`, más las versiones saneadas de ambas POC en `referencias.json`.

## Autoridad y límites

Los servicios comerciales de MIO son la única autoridad. Cabina Live, vitrina, captura manual y cualquier adaptador llaman a los mismos casos de uso. Un conector no acepta reservas, no calcula precios, no autentica compradores ni modifica inventario. Las vistas no deciden disponibilidad mediante localStorage.

Una cuenta global se identifica por el ID interno MIO. `Cliente` representa la relación de esa cuenta con un vendedor, o un contacto manual ya existente, y no crea otra credencial. No fusionar contactos históricos por teléfono, nombre o username.

Los contratos públicos usan referencias opacas, importes enteros en centavos y moneda explícita, timestamps ISO8601 UTC y una versión. Los contratos internos de identidad tienen datos privados que jamás se serializan al navegador. Toda consulta y mutación resuelve actor, permisos y pertenencia desde la sesión del servidor.

## Contratos propuestos

| Contrato | Campos principales | Responsabilidad y restricciones |
|---|---|---|
| Identidad externa (solo servidor) | `id`, `usuarioMioId`, `provider`, `appNamespace`, `developerNamespace`, `openId`, `unionId?`, `usernameActual`, `usernameHistory[]`, `authenticatedAt` | Unicidad de Open ID por aplicación y Union ID por desarrollador cuando exista. No persistir tokens en este contrato ni enviarlos a Angular. |
| Vínculo de emisor (solo servidor) | `emitterRef`, `usuarioMioId?`, `provider`, `providerUserId`, `evidenceRef?`, `assurance`, `verifiedAt?`, `revokedAt?`, `version` | El nombre no autentica. Rechazar asociaciones contradictorias; vinculación experimental separada de aprobación comercial. |
| Solicitud | `id`, `sellerRef`, `liveRef?`, `source`, `mode`, `eventRef?`, `emitterRef?` interno, `buyerRef?`, `productRef?`, `productCode?`, `quantity`, `classification`, `reason`, `receivedAt`, `receptionOrder`, `status`, `version` | Permite emisor sin cuenta. General/pregunta/negación no se convierten en reserva. La revisión resuelve producto/cantidad explícitamente. Deduplicación persistente por proveedor/ámbito/evento. |
| Reserva | `id`, `requestRef`, `sellerRef`, `buyerRef?`, `productRef`, `quantity`, `unitPriceCents`, `currency`, `acceptedAt`, `expiresAt`, `buyerConfirmedAt?`, `status`, `version` | Aceptación e inventario atómicos. La titularidad no se devuelve al comprador hasta verificarla. Confirmación del comprador no borra `expiresAt`. |
| Inventario | `productRef`, `sellerRef`, `inventoryMode: unique|quantity`, `available`, `reserved`, `committed`, `version` | Proyección conceptual de una sola autoridad, no otra colección obligatoria. Una pieza equivale a una unidad. No deducir stock de pedidos libres históricos. |
| Carrito | `buyerRef`, `groups[{sellerRef, lines[], subtotalCents, currency}]`, `calculatedAt` | Proyección de reservas y selecciones autorizadas. Añadir a una bolsa visual no implica reservar; los artículos de vitrina requieren el mismo caso de uso del backend. No extender vencimientos al agrupar. |
| Pedido | `id`, `sellerRef`, `buyerRef/clienteRef`, `lines[{reservationRef?,productRef?,description,quantity,unitPriceCents}]`, `totalCents`, `currency`, `commercialStatus`, `paymentStatus`, `deliveryStatus`, `schemaVersion` | Evolución futura compatible con pedidos de una línea y descripciones manuales. No copiar `confirmed_experimental` de la POC como pago. La escritura definitiva queda pendiente de diseño/migración aprobados. |
| Comprobante | `id`, `reservationRef` actual o aplicación futura aprobada, `status`, `mime`, `size`, `receivedAt`, `reviewedAt?`, `correctionUntil?` | Reutilizar validación de imágenes, límites, privacidad, permisos y revisión existentes. No exponer clave del objeto. URL temporal solo después de autorizar. Comprobante no equivale automáticamente a pago. |
| Evento en tiempo real | `id`, `schemaVersion`, `sellerRef`, `liveRef`, `type`, `mode`, `sequence`, `occurredAt`, `payload` mínimo | Sala autorizada por servidor. Publicar después del commit, deduplicación y recuperación por cursor/snapshot. Brecha de secuencia exige resincronización; no afirmar entrega exactamente una vez. |
| Política de catálogo | `sellerRef`, `liveRef?`, `visibility: full|progressive|hidden`, `reservationChannels: chat_only|chat_and_catalog`, `publishedProductRefs[]`, `activeProductRef?`, `version` | Filtrar en backend, no con CSS. Los IDs publicados pertenecen al vendedor. La reserva verificada de un comprador sigue consultable con catálogo oculto. |
| Auditoría | `id`, `actorRef`, `actorRole`, `sellerRef?`, `action`, `resourceRef`, `at`, `reason?`, `evidenceRef?`, `correlationId`, `beforeVersion?`, `afterVersion?` | Append-only con retención definida. Sin tokens, secretos, mensajes generales de espectadores ni copias de documentos personales. Registrar conflictos sin divulgar candidatos. |

`source` distingue `manual`, `catalog`, `external_live`. `mode` distingue `REAL` y `SIMULATED` durante ensayos; nunca mezclarlos en inventario comercial de producción. La visualización de nombres es un atributo, no una autorización.

## Invariantes

1. El comprador puede solicitar antes del registro y sin teléfono; una reserva no exige crear una cuenta ficticia.
2. Una solicitud aceptada crea como máximo una reserva. Idempotencia debe abarcar solicitudes repetidas y resultados de commit desconocidos.
3. Las entradas manual, chat y catálogo compiten sobre el mismo bloqueo o saldo. No hay inventario adicional por sesión, conector o frontend.
4. Aceptar valida propiedad, precio vigente, cantidad y disponibilidad en la misma transacción. Confirmar no descuenta nuevamente.
5. Cancelar/expirar libera una sola vez lo retenido por esa reserva; no libera otro bloqueo, una venta pagada o una reserva posterior.
6. No recuperar por username, nombre histórico, folio o contacto WhatsApp. La coincidencia sirve únicamente para localizar candidatos internamente.
7. Cambiar el catálogo, finalizar LIVE o reiniciar la API no elimina una reserva persistente ni altera su precio acordado.
8. El vendedor no puede consultar compras del comprador en otras tiendas ni asociar reservas ajenas.
9. La confirmación del comprador y el pago son transiciones distintas; entregar no confirma un pago.

## Responsabilidades y superficies futuras

Conservar `pedidoService`, `solicitudApartadoService`, políticas de expiración y comprobantes de MIO como punto de partida, extrayendo una autoridad común de inventario donde corresponda. No instalar `BuyerService`/`CommerceService` de la POC junto a ellos como segundo backend comercial.

Extender `/api/lives`, `/api/solicitudes-apartado`, `/api/pedidos` y `/api/public/catalogo`; diseñar consulta de carrito/identidad dentro de esa API. Las rutas nuevas exactas se aprobarán con las migraciones. Este incremento solo añade herramientas locales y health DEV, no estos endpoints.

Adaptadores futuros: `LiveCaptureAdapter` emite eventos normalizados; `ExternalIdentityAdapter` autentica ante el proveedor; transporte de eventos distribuye proyecciones autorizadas; SMTP/Storage mantienen sus puertos de integración. Un fallo del proveedor no impide capturar pedidos manuales.

## Diferencias que deben resolverse antes de implementar

- POC ESM frente a backend CommonJS/Mongoose de MIO: trasladar contratos y reglas, no copiar arranques ni conectar su documento único.
- Códigos como BL001 de la POC frente a BLUSA-01, HOG-001 y P-…: adaptar el detector al catálogo del vendedor.
- `SolicitudApartado.compradorId` obligatorio e inmutable: una futura vía interna de asociación auditada necesita un cambio explícito y pruebas; nunca habilitar un PATCH general de propietario.
- Email/password obligatorios e índice de email actual: la cuenta externa exige una migración compatible y métodos de acceso, sin correos inventados ni unión automática de cuentas.
- Pedido actual de una pieza y comprobante por reserva: definir agregación y aplicación de comprobantes antes de introducir pagos de varias líneas.

Ninguna de estas diferencias se modifica en 7.0.
