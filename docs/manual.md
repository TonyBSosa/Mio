# Manual de MIO por rol

Versión documental M10-C6, 19/12/2026. Las capturas son reales del DEV local con
cuentas y operaciones ficticias. No son producción ni validan seis recorridos
completos de interfaz. Las funciones disponibles dependen del perfil y sus banderas.

## Antes de empezar

El operador prepara el [DEV aislado](../README.md#ejecutar-en-dev-aislado). Acceso:
`http://127.0.0.1:4207/login`. Las credenciales se entregan de forma privada;
no se incluyen contraseñas en este manual. Elegir la cuenta correspondiente al rol.
Si el correo requiere verificación, completar su proceso antes de acciones sensibles.
«¿Olvidaste tu contraseña?» solicita recuperación sin revelar si existe la cuenta.

Un visitante puede explorar tiendas sin sesión; para solicitar apartados necesita
cuenta de comprador. Los pagos se realizan fuera de MIO entre comprador y tienda.
Un comprobante es evidencia para revisión, no pago ejecutado ni prueba de identidad.

## Administrador

### Consultar cuentas

1. Iniciar sesión con una cuenta administradora previamente autorizada. Se abre
   `/admin/usuarios`, «Administración de usuarios».
2. Buscar por nombre, correo o ID exacto; combinar capacidad, estado y verificación
   de correo, y pulsar «Buscar». Usar «Anterior»/«Siguiente» cuando haya más páginas.
3. Pulsar «Consultar» en la cuenta pertinente. Revisar su identificación, capacidades,
   estado y modo de acceso antes de elegir una acción.

![Administración DEV: listado y filtros con cuentas ficticias](evidencias/m10-c6/administrador-dev.jpg)

### Acciones e historial

La ficha ofrece las acciones permitidas: revocar sesiones, enviar recuperación o
verificación y restringir acceso mediante bloqueo, suspensión o baneo, según estado
y protección de la cuenta. Revisar la acción y justificarla con un motivo real;
seguir la confirmación que muestre MIO. No utilizar cuentas reales para un ensayo.
Las cuentas administradoras están protegidas; no se crea otro admin mediante
registro público ni se cambia el rol arbitrariamente desde esta pantalla.

Después, consultar el historial administrativo de la ficha. «Aceptado» indica
aceptación del proveedor, no recepción en el buzón. «Pendiente» o «desconocido»
requieren revisar estado antes de repetir. Restringir una cuenta no cancela sus
reservas ni libera inventario. El administrador no opera los pedidos, reportes o
comprobantes privados de las tiendas.

![Ficha administrativa DEV, sin ejecutar acciones de restricción](evidencias/m10-c6/administrador-ficha-dev.jpg)

Las capturas solo acreditan consulta: en C6 no se aplicaron restricciones ni se
enviaron correos. Terminar con «Cerrar sesión».

## Vendedor

### Entrar y preparar catálogo

1. Iniciar sesión como vendedor. `/dashboard` muestra el resumen de su tienda.
   En pantallas estrechas, «Abrir menú de secciones» reúne las opciones.
2. Abrir «Catálogo de productos» (`/productos`). «+ Nuevo producto» recoge código,
   nombre, precio y demás datos del formulario. Guardar solo datos correctos;
   el código no puede duplicarse dentro de la misma tienda.
3. Buscar por nombre/código, filtrar categoría y disponibilidad. La paginación y
   «Elementos por página» permiten recorrer resultados. La captura busca `VT002`.
4. Usar «Editar» para datos permitidos. Una pieza vinculada a reserva/pedido tiene
   restricciones: no forzar disponibilidad o eliminarla para liberar un compromiso.

![Búsqueda de producto ficticio en el catálogo DEV](evidencias/m10-c6/vendedor-productos-dev.jpg)

### Clientes, LIVE y apartados

El «Directorio de clientes» conserva fichas de la tienda; no crea cuentas compradoras
ni acredita titularidad por coincidencia de nombre. En «Eventos Live» se registran
eventos; «Cabina Live activo» (`/live-activo`) opera el evento correspondiente.
Un LIVE registrado no implica conexión externa. Para cualquier conexión permitida,
leer el estado y confirmar el consentimiento; no introducir handles para atribuir
compras. La simulación académica no demuestra eventos TikTok reales.

Abrir «Pedidos y apartados» (`/pedidos`) y revisar solicitudes recibidas. Una
solicitud pendiente no bloquea inventario. Aceptarla requiere disponibilidad y la
política del entorno; al aceptarse, la reserva compromete su pieza de forma atómica.
Rechazar/cancelar exige el estado y las condiciones permitidas. Un plazo de
reclamación de identidad no autoriza liberar stock ni cambia reservas previas.

### Comprobantes, cobro y entrega

Si la función está habilitada, revisar el comprobante de la reserva propia. Aprobar
solo tras comprobar el pago por el medio acordado fuera de MIO. La aprobación
idempotente crea un único pedido pagado; rechazar requiere motivo y puede abrir una
corrección limitada. No alterar el precio o el pago por otra ruta para eludir estados.

En el pedido, revisar modalidad/destino y registrar la entrega cuando ocurra. Pago
y entrega son independientes: entregar no implica cobrar y marcar cobrado no
demuestra entrega. Las ventas manuales existentes conservan su política; un pedido
vinculado a reserva impone protecciones adicionales. El cobro tradicional solo
registra un hecho externo a MIO.

### Métricas y CSV

Abrir «Resumen de ventas» (`/resumen`). Elegir toda la tienda, ventas directas o un
LIVE propio; fijar el periodo y pulsar «Actualizar». El periodo corresponde a
creación de pedidos en hora de Honduras; pago y entrega muestran su estado actual.
Una venta de vitrina local sin LIVE pertenece a ventas directas.

El embudo acumula condiciones sobre la misma población: pedidos vigentes, pagados
y pagados/entregados. No mide una conversión histórica ni el orden temporal de los
hechos. La distribución de reservas usa otra población: no sumar ambas como ventas.
«Exportar pedidos (CSV)» respeta el alcance y la tienda; comprobar filtros antes de
compartir el archivo. Los importes de la captura son exclusivamente ficticios.

![Resumen DEV con importes sintéticos, filtros y embudo del estado actual](evidencias/m10-c6/vendedor-resumen-dev.jpg)

Terminar desde el menú con «Cerrar sesión».

## Comprador

### Explorar y solicitar

1. Iniciar sesión como comprador. `/cliente/inicio` permite buscar tiendas o
   transmisiones y entrar a una vitrina. También se puede abrir su enlace público.
2. En la vitrina, buscar producto/código, consultar precio y disponibilidad y pulsar
   «Solicitar apartado» si la pieza está disponible. La tienda debe aceptar:
   solicitar no garantiza exclusividad ni confirma pago.
3. Consultar «Mi perfil» (`/cliente/perfil`) y desplegar «Mis apartados» para revisar
   estado, tienda, precio confirmado, plazo y, cuando exista, pago/entrega.

![Inicio DEV del comprador con tiendas ficticias](evidencias/m10-c6/comprador-dev.jpg)

«Consultar mis compras» abre la bolsa y compras agrupadas. En el perfil DEV capturado
informa que las reservas experimentales no están habilitadas; los apartados locales
siguen en «Mi perfil». No activar banderas o vincular un username para recuperar
compras por cuenta propia. «Mi bolsa» por sí sola no reserva inventario.

### Comprobante y seguimiento

Cuando una reserva propia y el entorno lo permiten, abrir «Comprobantes de pago»
y seleccionar una imagen legible del comprobante, de hasta 5 MB. Revisar la reserva
y tienda antes de enviarla. Esperar la respuesta: el vendedor debe aprobarla o
indicar corrección; no reenviar repetidamente ante una demora.

El acceso al archivo requiere sesión y autorización; el enlace vence a los 60 s.
Si caduca, volver a solicitar acceso desde la pantalla. No compartir enlaces ni
capturas con información privada. Un estado «pagada» en el ejemplo es resultado
de un ensayo: no usar cuentas DEV para realizar pagos reales.

Consultar la entrega desde el apartado cuando exista pedido asociado. Cancelar
únicamente si MIO ofrece la acción y el estado lo permite; comprobantes en revisión,
pagos o compromisos posteriores pueden impedirlo. Contactar a la tienda ante un
desacuerdo, sin intentar cambiar IDs o folios para acceder a otra compra.

![Apartados ficticios pagados y entregados en el perfil DEV](evidencias/m10-c6/comprador-apartados-dev.jpg)

Terminar con «Cerrar sesión»; la sesión actual deja de autorizar peticiones.

## Mensajes y resolución de problemas

| Situación | Acción |
| --- | --- |
| Sesión inválida/vencida (401) | Iniciar sesión otra vez; revisar recuperación si corresponde. |
| Acción no permitida (403) | Revisar cuenta/rol y habilitación; no modificar almacenamiento local para elevar permisos. |
| Recurso no encontrado (404) | Comprobar enlace y pertenencia; puede ocultar un recurso ajeno o un enlace de archivo vencido. |
| Pieza reservada/conflicto (409) | Actualizar y elegir otra pieza; no repetir a ciegas una confirmación. |
| Demasiados intentos (429) | Esperar el plazo indicado; no abrir cuentas para eludirlo. |
| Archivo rechazado | Usar imagen válida dentro del límite; renombrar la extensión no cambia el tipo real. |
| Servicio externo no disponible | Conservar contexto y consultar estado antes de reintentar; no asumir pago o correo entregado. |

Ayuda existente: `/ayuda`, guías de vendedor/comprador y [matriz de permisos](permisos.md).
Para la demostración: [guion y cuatro pasos](DEMO-M10.md).

## Procedencia y límites de las capturas

[Manifiesto](integracion/m10-c6-capturas.json): ocho JPEG sin alterar obtenidos en
DEV, con fecha, ruta y SHA256. El ancho del navegador usado no acredita un teléfono
físico ni instalación/offline PWA. C6 navegó, consultó y cerró sesión por rol;
las operaciones de escritura descritas se apoyan en código y pruebas C5 y requieren
su entorno habilitado. Los seis flujos en producción siguen pendientes.
