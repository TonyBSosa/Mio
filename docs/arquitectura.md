# Arquitectura de MIO

Revisión: 20 de noviembre de 2026. Describe la base `ea396b5` y el incremento local de programación de entregas; no certifica que cada función esté habilitada en producción.

## Contexto

MIO organiza clientes, piezas únicas, lives y pedidos de tiendas que venden por redes. La captura es manual: no transmite video, lee comentarios automáticamente ni procesa dinero.

```mermaid
flowchart LR
  V[Vendedor] -->|Gestiona su tienda| M[MIO]
  C[Comprador] -->|Consulta catálogo y sus solicitudes| M
  A[Administrador] -->|Administra cuentas autorizadas| M
  M -->|Recuperación y verificación de correo| E[Proveedor SMTP]
  M -->|Imágenes privadas de comprobantes en pruebas| S[Supabase Storage]
  R[Red social externa] -.->|Transmisión y conversación fuera de MIO| V
  R -.-> C
```

El vendedor opera exclusivamente sus datos. El comprador consulta sus propias solicitudes; el administrador no recibe acceso general a comprobantes. Los permisos efectivos se validan en la API, no solo en las pantallas.

## Contenedores

```mermaid
flowchart TB
  U[Usuario en navegador] -->|HTTPS| W[Angular 21: sitio estático en Render]
  W -->|HTTPS y JSON; sesión JWT| B[Node.js y Express 5: API en Render]
  B -->|Mongoose 9| D[(MongoDB)]
  B -->|TLS| E[SMTP]
  B -->|SDK desde servidor; función restringida a pruebas| S[Supabase Storage privado]
```

La interfaz y la API se despliegan por separado. `backend/server.js` exige configuración privada y conecta MongoDB antes de escuchar; `backend/src/expressApp.js` monta rutas, CORS y errores. `PUBLIC_API_URL` configura la URL pública de la API al construir Angular. La conexión MongoDB, JWT, SMTP y credenciales de Storage permanecen en servidor. Las URLs firmadas para imágenes expiran a los 60 segundos.

## Las tres capas en este stack

| Capa | Archivos reales | Responsabilidad |
|---|---|---|
| Presentación | `frontend/src/app/pages/`, `shared/`, servicios HTTP; `backend/src/routes/`, `controllers/`, `middlewares/` | Mostrar, recoger datos, autenticar/autorizar peticiones y traducir HTTP a llamadas de servicio. |
| Negocio | `backend/src/services/pedidoService.js`, `solicitudApartadoService.js`, `comprobanteService.js`, políticas y demás servicios | Validar estados, propiedad, disponibilidad, plazos y casos de uso. |
| Datos e integraciones | `backend/src/repositories/`, `models/`, `config/db.js`; adaptadores SMTP y Storage | Consultar/persistir documentos y acceder a proveedores externos. |

Ejemplo: Pedidos → servicio HTTP Angular → ruta/controlador Express → `pedidoService` → `pedidoRepository` → MongoDB. Las comprobaciones de interfaz ayudan al usuario; la API debe repetir las validaciones que protegen datos.

**Límite actual:** no es una arquitectura limpia con inversión completa de dependencias. Algunos servicios importan Mongoose y otros adaptadores viven en `services/`. El negocio depende de detalles de infraestructura. La regla del módulo de dirigir dependencias hacia el negocio es una meta de mejora; no se declara cumplida completamente.

## Estructura actual de carpetas

```text
backend/
  server.js
  src/
    expressApp.js
    config/        # conexión y configuración
    routes/        # endpoints por recurso
    controllers/   # traducción HTTP
    middlewares/   # sesión, permisos y límites
    services/      # casos de uso, políticas y algunos adaptadores
    repositories/  # persistencia
    models/        # esquemas e índices
    scripts/       # administración y mantenimiento
  test/
frontend/src/app/
  pages/           # clientes, productos, pedidos, lives, perfil, etc.
  services/        # clientes HTTP
  shared/          # componentes reutilizables
docs/
  decisiones/
  bitacora/
```

Angular agrupa pantallas por funcionalidad; el backend conserva carpetas por tipo. No se renombraron masivamente como parte de esta entrega documental. Una evolución por funcionalidad puede introducir `modules/pedidos/{controller,service,repository}` en una tarea acotada con pruebas, manteniendo políticas comunes y sin modificar reglas incidentalmente.

## Límites operativos

- MongoDB no aporta claves foráneas automáticas; los servicios e índices protegen relaciones y duplicados.
- Los flujos transaccionales necesitan una topología compatible. La confirmación de reservas y las escrituras de comprobantes conservan restricciones de entorno de pruebas; su existencia en código no acredita producción.
- Render puede suspender la API por inactividad. No se debe depender de temporizadores en memoria para vencimientos; consultar `PUBLICACION.md` para el barrido externo pendiente.
- Las pruebas con repositorios o Storage simulados no sustituyen recorridos contra MongoDB y proveedores reales.

## Decisiones relacionadas

- [ADR 001: interfaz y API separadas](decisiones/001-interfaz-api-separadas.md).
- [ADR 002: imágenes privadas fuera de MongoDB](decisiones/002-comprobantes-privados.md).
- [ADR 003: programación, entrega y pago separados](decisiones/003-programacion-entregas.md).

## Revisión de capas del 22 de noviembre de 2026 — primera parte

Los casos de uso de registro, login, emisión y cierre de sesiones y restablecimiento
de contraseña se extrajeron de `authController.js` a `services/authService.js`.
El controlador conserva la traducción HTTP y las respuestas públicas. El servicio
mantiene la comprobación de versión de credenciales, el vínculo de la sesión con
la contraseña verificada y el consumo de enlaces mediante actualización condicional.
Todavía usa modelos directamente: esta extracción no completa la separación de datos.

`services/verificacionPolicy.js` centraliza la decisión de exigir verificación en
operaciones sensibles, la clasificación de campos sensibles de pedidos y el estado
público de verificación. El middleware aplica esa decisión. Las reglas de identidad
y visibilidad pública conservan otras comprobaciones que deberán revisarse por separado.

Los controladores comerciales dejaron de devolver `error.message` en errores
inesperados. Los menús de lives, en escritorio y móvil, ya no ofrecen finalizar un
evento programado, de acuerdo con las transiciones permitidas por el servidor.

Validación local: backend 35 pruebas aprobadas y 8 omitidas por requerir configuración
de MongoDB aislado; frontend 73 pruebas aprobadas. No acredita despliegue ni pruebas
reales con usuarios. Se añadieron casos de campos sensibles vacíos, compatibilidad
histórica, configuración inválida, vencimiento y errores sin detalles privados.

Pendientes de la revisión: proteger unicidad de live activo y eliminaciones frente a
concurrencia; separar políticas de reservas de sus transacciones; centralizar las
decisiones de revocación de credenciales y los indicadores comerciales; extraer el
acceso a modelos de los servicios que todavía mezclan negocio y persistencia.

### Segunda parte — concurrencia

Se añadió el índice único parcial `live_activo_unico_por_vendedor`: un vendedor
puede tener varios lives, pero solo uno con estado activo. El repositorio espera
la construcción del índice antes de activar y devuelve conflicto ante una carrera.
Si datos históricos impiden construirlo, se bloquean activaciones con un error
controlado; no se pausa ni elimina ningún live automáticamente. Antes de publicar
hay que comprobar los duplicados y acordar su corrección si existen.

Los cambios de live incluyen el estado leído por el servicio en el filtro de
escritura. Una transición que usa un estado anterior no sobrescribe la actual.

Las eliminaciones de clientes, productos y lives bloquean el documento relacionado,
consultan sus pedidos y eliminan dentro de una transacción. La creación y el cambio
de referencias de pedidos escriben esos mismos documentos dentro de su transacción,
evitando la carrera entre comprobar la existencia y guardar el pedido. La aprobación
de comprobantes también escribe el cliente cuando crea su pedido. Se conserva el
bloqueo de productos con reserva y de lives activos. Estas operaciones necesitan
MongoDB con transacciones (replica set o topología compatible); fallan cerradas si
no están disponibles. Las escrituras directas ajenas a estos casos de uso no quedan
protegidas por este protocolo: MongoDB sigue sin imponer claves foráneas.

Validación: `backend/test/concurrencia-relaciones-mongo.test.js` inicia un replica set
temporal exclusivo en `127.0.0.1:27197`, verifica su ruta antes de operar y lo elimina
al terminar. Se ejecuta definiendo `MIO_CONCURRENCIA_MONGOD` con la ruta al ejecutable
mongod. Comprueba duplicados históricos, activaciones simultáneas, estado anterior y
carreras de eliminación contra creación/edición. No usa la base productiva.

Siguen pendientes la separación de reservas, revocación de credenciales e indicadores
comerciales descrita en la primera parte. Estas mejoras locales no acreditan despliegue.

### Tercera parte — reglas de reservas y vencimiento

`solicitudApartadoService` coordina la confirmación y cancelación de reservas dentro
de transacciones. Relee la solicitud en cada intento, comprueba estados, pedidos y
comprobantes, define el precio confirmado y calcula el vencimiento. El repositorio
expone operaciones de persistencia y conserva filtros condicionales y sesiones;
ya no llama al servicio de expiración ni calcula fechas de negocio.

`expiracionReservasService` conserva las decisiones sobre cuándo expirar y si se
puede liberar inventario; las consultas y escrituras están en
`expiracionReservasRepository`. Se mantienen los filtros de referencia, estado y
recepción de comprobantes, el reloj de pruebas y las restricciones a entornos aislados.
No se habilitan reservas ni comprobantes reales en producción con este cambio.

La prueba `reservas-aisladas.test.js`, activada mediante `MIO_RESERVAS_MONGOD`, inicia
un replica set temporal exclusivo en `127.0.0.1:27182` y comprueba su ruta antes de
operar. Ejecuta secuencialmente las suites existentes de reservas, vencimientos,
comprobantes y consistencia: 25 pruebas de integración aprobadas, sin omitidas.
El almacenamiento externo permanece simulado. Esta evidencia no certifica proveedores
reales ni despliegue. La prueba de rollback de confirmación ahora usa el servicio
público del caso de uso en lugar de invocar negocio desde un repositorio.

Quedan pendientes la unificación de indicadores comerciales y la separación de las
decisiones de revocación de credenciales señaladas en la revisión.

### Cuarta parte — indicadores comerciales

`services/metricasPolicy.js` define el importe de un pedido, totales de venta,
cobrado y pendiente, conteos de pago/entrega, porcentajes y ticket promedio. No
persiste resultados derivados ni cambia la representación monetaria existente.
Los pedidos cancelados se excluyen de los indicadores. Los endpoints de pedidos
añaden `totalImporte` calculado por el servidor a las respuestas de lectura y escritura;
ese valor enviado por un cliente nunca sustituye el cálculo del servidor.

`GET /api/resumen/indicadores?finDia=<ISO>` devuelve resumen general, comparativa por
live, balances de hoy/7/30 días/acumulado y rankings. Solo admite vendedores con
sesión; la tienda se obtiene de su identidad, no del query. `finDia` es el límite
exclusivo de mañana a medianoche en la zona del navegador, enviado como instante ISO.
Así se conserva el criterio de día local previo; ventanas de 7 y 30 días incluyen
el día actual. La variación compara con la ventana anterior de igual duración.
Se conservan el redondeo de porcentajes y ticket y el cálculo por fecha de creación
del pedido: no son movimientos contables ni cobros por fecha de recepción.

Dashboard y comparativa de resúmenes consumen esos indicadores; los resúmenes por
live reutilizan la misma política. Las filas de pedidos y live activo muestran
`totalImporte`. La interfaz conserva formato, orden, filtros y sumas de importes
del servidor sobre filas filtradas. Los formularios sin guardar conservan una
previsualización cantidad × precio; la API recalcula al guardar.

Validación local de esta parte: frontend 75 pruebas aprobadas y build de producción
correcto con advertencias de tamaño existentes. Backend 46 pruebas aprobadas,
7 omitidas por configuración y 25 adicionales aprobadas en el runner de reservas
aisladas. Se verificaron importes, cancelados, venta directa, límites de día,
rankings, permisos, aislamiento, filtros de comparativa y respuesta ante fallos.
No se realizó verificación de estas pantallas en un navegador ni publicación.

Para desplegar, publicar primero la API compatible y después la interfaz que consume
`totalImporte` y `/resumen/indicadores`. Continúan pendientes la separación de las
decisiones de revocación de credenciales y la centralización completa de visibilidad
pública e identidad descritas en la revisión. No se declara inversión completa de
dependencias ni validación real con usuarios.
