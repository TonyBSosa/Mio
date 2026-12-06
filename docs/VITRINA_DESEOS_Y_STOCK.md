# Vitrina, deseos y evaluación de existencias

Aplicado el 04/12/2026 en mio-saneamiento, rama codex/cabina-captura-saneamiento.

## Disponibilidad corregida

La vitrina utilizaba listarDisponibles, pensado para seleccionar piezas vendibles. Por eso desaparecían las reservadas. Ahora emplea un listado en lote que incluye piezas publicables y sus pedidos/reservas activos, calculando la disponibilidad con la misma función del inventario central, sin consultas individuales por producto.

Una pieza vinculada a un pedido pendiente se muestra Reservada y no permite solicitar otro apartado. Si el pedido está pagado, la disponibilidad es Vendida. Las vendidas quedan ocultas por defecto en la interfaz; el filtro existente Mostrar vendidos permite consultarlas expresamente. Las inactivas siguen ocultas. Cancelación/liberación utiliza las reglas actuales; no se actualizan documentos históricos ni se infieren vínculos por nombres de prendas.

## Lista de deseos

El comprador autenticado puede guardar/quitar una pieza y consultar Mi lista de deseos dentro de la tienda. Se conserva al recargar. En Mi perfil → Mi lista de deseos consulta sus artículos de todas las tiendas con paginación de diez, enlace a la tienda y opción de quitar. La consulta usa exclusivamente al comprador de la sesión. Artículos retirados u ocultos se presentan como no disponibles, sin detalles ni enlace; también pueden quitarse. Guardar no crea solicitud, no bloquea existencias y no crea pedidos.

El vendedor encuentra Listas de deseos junto a Jornadas y rutas en Pedidos y apartados, incluso cuando no tiene pedidos. Se muestran artículos propios, conteo de personas y paginación de diez artículos. Por petición expresa, el vendedor ve nombres de quienes guardaron cada artículo propio. La API privada devuelve hasta 50 nombres por artículo y la interfaz indica si hay más personas o nombres no disponibles. No devuelve identificadores de compradores, correos ni teléfonos.

La nueva colección deseos relaciona comprador, vendedor y producto. Tiene índice único comprador/producto y otro vendedor/producto. El guardado es idempotente bajo concurrencia; los índices se aseguran antes de la primera escritura. El vendedor se deriva del producto y el comprador de la sesión. Cambios requieren comprador con verificación conforme al middleware existente. Se validan tienda activa/verificada, artículo publicable y las políticas de visibilidad vigentes; la consulta privada se aísla por rol y propietario. No hay migraciones ni población de deseos ficticios en Atlas.

## Precios y WhatsApp

En Perfil público → Opciones de la vitrina se pueden activar/desactivar Mostrar precios y Mostrar contacto directo de WhatsApp. Los valores anteriores conservan el comportamiento visible por defecto. Se validan booleanos estrictos y cada vendedor modifica solo su perfil.

Al ocultar precios, la API pública omite precio de los productos y del destacado. No se modifica el precio comercial ni se ocultan importes necesarios en las operaciones privadas del comprador. Al ocultar contacto, WhatsApp se omite tanto de la vitrina como del directorio público de tiendas. El número permanece en la configuración privada del vendedor.

El enlace Preguntar por WhatsApp incorpora nombre y código del artículo. Solo se construye para dominios HTTPS de WhatsApp permitidos. El usuario abre y envía el mensaje por su cuenta; MIO no envía mensajes ni notificaciones automáticamente.

## Cantidades: evaluación, todavía no implementadas

Es viable, pero el modelo actual asigna una pieza a una reserva/pedido y exige cantidad uno cuando hay productoId. Añadir un campo de cantidad sin adaptar estas reglas permitiría sobreventa o descontar unidades dos veces.

Propuesta:

1. Mantener piezas únicas como modalidad predeterminada y añadir una modalidad de existencias por SKU/variante. Talla/color distintos deben poder tener unidades separadas.
2. Definir existencias disponibles, reservadas y vendidas con movimientos auditables. Reservar exige disponibilidad suficiente mediante actualización condicional y transacción; confirmar/pagar transforma una reserva en venta sin un segundo descuento.
3. Cancelar o vencer devuelve la cantidad exacta una sola vez. Reintentos, comprobantes y devoluciones deben conservar idempotencia.
4. Adaptar cantidades y subtotales de solicitud, carrito, comprobante y pedido; conservar el precio histórico por unidad.
5. Acordar cómo inicializar y reconciliar las piezas existentes antes de migrar. No aumentar cantidades ni reasignar obligaciones actuales automáticamente.

El stock sigue siendo de piezas únicas en esta entrega. No se alteraron las políticas transaccionales para simular cantidades.

## Verificación

- 54 pruebas dirigidas de frontend aprobadas: vitrina, solicitudes y consumidores de la aplicación.
- Cuatro pruebas unitarias de backend aprobadas: preferencias estrictas y consistencia.
- 20 pruebas aprobadas con MongoDB local real mediante el wrapper existente: inventario central, reserva/venta/liberación, deseos concurrentes, aislamiento, conteos y privacidad de preferencias; cero omisiones.
- Build aprobado con las advertencias de presupuesto existentes. No se ejecutó regresión completa, conforme a la restricción vigente del usuario.
- Chrome real y API simulada: reservada visible, vendida oculta por defecto, persistencia de deseos, pestaña de vendedor sin pedidos, configuración de precios/contacto y enlace de artículo a WhatsApp. Cero errores JavaScript.

Evidencias locales: output/vitrina-deseos/ (capturas, verificacion.json y registros de pruebas/build). API local reiniciada, salud 200, deseos sin sesión 401 y clave de sesión conservada. Comercio permanece activo exclusivamente en mio_staging; experimentos apagados. No se crearon ventas, reservas, deseos ni comprobantes reales para esta verificación. Main/Render/producción intactos. Consumo N/D.

## Archivos principales

Inventario y proyección: backend/src/services/inventarioService.js, backend/src/repositories/catalogoPublicoRepository.js, backend/src/services/catalogoPublicoService.js y explorarPublicoService.js.

Preferencias: backend/src/models/perfilVendedor.js, backend/src/services/perfilVendedorService.js y frontend/src/app/pages/perfil-vendedor/.

Deseos: backend/src/models/deseo.js, repositories/deseoRepository.js, services/deseoService.js, controllers/deseoController.js, routes/deseoRoutes.js, expressApp.js; frontend/src/app/services/deseos.service.ts y shared/deseos-vendedor/.

Integración de interfaz: frontend/src/app/pages/catalogo-publico/ y pages/pedidos/. Pruebas dirigidas: backend/test/vitrina-deseos-mongo.test.js, vitrina-preferencias.test.js, inventario-mongo.test.js y los consumidores Angular afectados. Los runners existentes incluyen la nueva suite Mongo sin clasificarla como unitaria.

## Seguimiento de reservas y perfil (04/12/2026)

Las solicitudes pendientes quedan arriba. Al confirmarlas pasan a una fila de la misma tabla inferior que los pedidos manuales, con pago y entrega pendientes. Gestionar reserva conserva las acciones de comprobantes y cobro tradicional. En móvil se muestran como tarjetas de esa misma lista. La paginación incluye reservas y pedidos; filtros de cobro/entrega y contadores son coherentes y la conversión no duplica filas ni importes. No se crea anticipadamente un Pedido ni se modifican cobros, transacciones, inventario o aprobación.

Una reserva aceptada muestra Reserva confirmada hasta la confirmación del comprador y luego Pendiente de pago. El plazo configurado de 3 o 7 días se conserva como fotografía al confirmar y aparece junto a la fecha completa de vencimiento en las vistas del comprador y vendedor. Se reutiliza el selector existente Plazo vitrina de Pedidos y apartados; cambiarlo afecta solo futuras confirmaciones. No se alteran vencimientos anteriores ni la protección de comprobantes en revisión.

Verificación de esta ampliación: 46 pruebas Angular dirigidas aprobadas (perfil/solicitudes, aplicación y los dos casos nuevos del vendedor); las 11 de vitrina también pasaron en la primera ejecución. Wrapper Mongo existente: 20 casos aprobados, cero omisiones. Build aprobado con advertencias de presupuesto existentes. Chrome con API simulada: perfil, nombres, separación de estados y plazo visibles, cero errores JavaScript. Evidencia local: output/deseos-perfil/. Sin regresión completa ni herramientas nuevas. API de staging local reiniciada: salud 200, nueva ruta privada sin sesión 401 y clave conservada. Producción intacta. Consumo N/D.

## Tabla unificada, cancelación y teléfono opcional (04/12/2026)

El vendedor ve las reservas confirmadas como filas de Pedidos y reservas confirmadas, no como tarjetas iniciales separadas. Pendiente de entrega expresa que la pieza todavía no se entregó: programar y confirmar entregas continúa utilizando el pedido generado por el flujo comercial vigente. No se crean documentos de pedido al aceptar la solicitud.

La cancelación desaparece de la vista activa al actualizar; su historial y las restricciones por comprobantes/pagos se conservan. La interfaz consulta cada 15 segundos solo mientras está visible y actualiza también al recuperar el foco. No se agregaron canales Socket ni se eludieron controles de cancelación.

Mi perfil → Teléfono de contacto permite guardar o quitar el campo User.telefono ya existente. PATCH /api/auth/me/telefono exige sesión y verificación actuales, acepta exclusivamente telefono y modifica al usuario de la sesión. Formato internacional normalizado (+ y 8–15 dígitos); no verifica titularidad ni habilita acceso, identidad o roles. Nunca se guarda req.usuario, cuya proyección de rol puede ser temporal.

La vitrina reutiliza el modal existente al solicitar un apartado, incluido el regreso desde login. Consulta el teléfono privado del perfil y ofrece continuar sin teléfono. Compartir está desmarcado en cada solicitud. Si se autoriza, primero guarda cualquier cambio del número y envía compartirTelefono:true; la API toma el número únicamente del perfil autenticado, nunca de compradorTelefono aportado por el cliente. La solicitud guarda número y fecha de consentimiento como fotografía inmutable. Se excluye de consultas Mongoose ordinarias; solo las consultas privadas por propietario lo seleccionan. La vitrina pública y los deseos no reciben teléfonos. El número se muestra al vendedor de esa solicitud con enlace para llamar. No se enviaron mensajes ni se activaron proveedores de telefonía.

Quitar o editar el número del perfil no altera fotografías ya autorizadas. Apartados anteriores sin consentimiento no reciben teléfonos retroactivamente. No se migraron datos ni se generaron operaciones ficticias en Atlas.

Verificación: 59 casos Angular dirigidos aprobados por archivo (26 perfil/solicitudes, 20 aplicación, 11 vitrina y 2 vendedor); tres Node para teléfono, HTTP de solicitudes e índices; 20 Mongo locales mediante el wrapper existente, sin omisiones. Comprobados normalización/eliminación propia, rechazo de campos extra, consentimiento opcional, teléfono suplantado ignorado, selección privada del número y preservación de roles. Build aprobado con advertencias existentes. Chrome con API simulada verificó escritorio/móvil, filtros y contadores de entrega, retirada tras cancelación, modal y guardado del perfil; cero errores JavaScript. Evidencia: output/reservas-contacto/. Sin regresión completa ni herramientas adicionales. API local reiniciada: salud 200, PATCH privado sin sesión 401, clave preservada; producción y experimentos intactos. Consumo N/D.

## Comprobante como siguiente paso de la ventana (04/12/2026)

Mi bolsa y mis compras presenta todas las reservas aceptadas por la tienda en Pendientes de pago, aunque no exista compradorConfirmadoEn. Se retiraron de esta interfaz la selección/cotización y segunda confirmación de intención: la API de comprobantes ya permite subir en estado confirmada y conserva su validación de propiedad, plazo, versión comercial y bloqueo de inventario. Los endpoints históricos de carrito siguen disponibles para sus consumidores; no se modificaron reglas ni estados del backend.

Siguiente: enviar comprobante cambia el contenido del mismo modal, mostrando producto, tienda e importe del servidor y reutilizando ComprobantesReserva. No navega a Mi perfil. Con varias piezas se elige una reserva por carga; no se mezclan tiendas ni se reparte un comprobante entre artículos. Subir comprobantes abre directamente el siguiente paso si solo existe una opción; de lo contrario muestra Pendientes de pago para elegir.

Durante la carga quedan bloqueados Volver y el cierre del modal. Después del envío se conserva la ventana con historial y estado pendiente de revisión; la respuesta del servidor controla la carga y los errores. Volver actualiza el listado. Reabrir o cambiar tienda limpia la pieza seleccionada. FormData, formatos/tamaño, correcciones, URLs privadas temporales y almacenamiento real Supabase usan el componente y servicio existentes sin cambios.

El vendedor ve Comprobante en revisión y el botón Revisar comprobante, que abre el historial directamente. La actualización visible existente de 15 segundos también avisa con un toast al detectar la transición desde una reserva ya conocida, sin repetir el aviso en cada consulta. Las respuestas antiguas no reemplazan consultas nuevas. Aprobar pago continúa usando la revisión del comprobante y su transacción: crea un único pedido pagado, entrega pendiente y conserva inventario. Se mantienen rechazo, vencimiento y privacidad. No se añadió un cambio de estado manual que eluda la aprobación.

Entregas: sin cambios. El pulido visual del componente y la definición del recorrido para punto común, local o envío personalizado quedan pendientes de una decisión posterior; no se inició ese incremento.

Validación: 38 pruebas Angular dirigidas aprobadas (compras, carga/revisión, aviso de vendedor, retorno desde login y aplicación). 15 casos de comercio convencional con Mongo local desechable y storage simulado, sin omisiones, mediante el wrapper existente. Caso añadido: aceptación de tienda → carga sin confirmación de carrito → revisión del propietario → pedido pagado y entrega pendiente. Build aprobado con advertencias de presupuesto existentes. Chrome y API simulada verificaron multipart, misma URL/modal, aviso, imagen privada, aprobación y ausencia de duplicación de filas; cero errores JavaScript. Evidencia: output/comprobantes-en-ventana/. Sin regresión completa, herramientas nuevas ni escrituras de prueba en Atlas/Supabase. Frontend de staging actualizado; no fue necesario reiniciar la API porque no cambió código de backend. Producción y flags intactos. Consumo N/D.
