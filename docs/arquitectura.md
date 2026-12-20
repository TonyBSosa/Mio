# Arquitectura de MIO

Revisión M10-C6, 19/12/2026. Candidata local `codex/m10-cierre`, base develop
`1602ee7`, con cambios C1/C2/C5 sin publicar. Describe código y contratos actuales;
no certifica habilitación o comportamiento actual en producción.

## Contexto y contenedores

MIO organiza tiendas, piezas únicas, clientes, eventos LIVE, apartados, pedidos,
comprobantes y entregas. El registro manual convive con adaptadores LIVE cuya
observación/captura comercial depende de flags, identidad, consentimiento y entorno.
MIO no transmite vídeo, no procesa pagos ni custodia dinero. Simulación y OAuth
no demuestran autorización Webcast ni identidad por username.

```mermaid
flowchart LR
  V[Vendedor] --> W[Angular 21]
  C[Comprador] --> W
  A[Administrador] --> W
  W -->|HTTP y sesión| B[API Express / Node]
  B --> S[Servicios de negocio]
  S --> R[Repositorios y modelos Mongoose]
  R --> M[(MongoDB)]
  S --> P[Storage privado / correo / OAuth]
  B <-->|Socket.IO y salas privadas| W
```

Angular se organiza en `frontend/src/app/pages`, `shared` y servicios HTTP.
`backend/src/expressApp.js` monta la API; rutas/controladores/middlewares traducen
peticiones y autorizan, servicios resuelven negocio y repositorios/modelos persisten.
No es una arquitectura limpia con inversión completa: algunos servicios importan
Mongoose y adaptadores en services. No se reorganizaron capas para una rúbrica.

| Responsabilidad | Ubicación / contrato |
| --- | --- |
| Entrada y seguridad | routes, controllers, middlewares: sesión, rol, validación y errores HTTP. |
| Reglas del producto | inventarioService, solicitudApartadoService, carritoService, comprobanteService, ventaReservaService, pedidoService y políticas existentes. |
| Persistencia | repositories y models; filtros de propiedad, sesiones transaccionales, índices y estados condicionales. |
| Integraciones | comprobanteStorage, servicios de correo/OAuth y adaptadores LIVE. Fallos y habilitación separados. |
| Actualización en vivo | Socket.IO y proyecciones sanitizadas; salas privadas no conceden acceso a otra tienda o comprador. |
| Operación | scripts/dev aislados, scripts/backup programados y scripts administrativos con guardas propias. |

## Flujos e integridad

Una solicitud de apartado pendiente no reserva stock. La aceptación permitida
vincula pieza y solicitud mediante transacción. Confirmar selección usa precios
calculados por servidor e idempotencia. La aprobación de un comprobante crea un
único pedido pagado y una ficha comercial vinculada a la cuenta, sin unir personas
por nombre. Inventario, cancelación y vencimiento conservan condiciones y referencias;
no se libera una pieza por vencer un plazo de reclamación de identidad.

Pago y entrega son estados independientes. Los pedidos ligados a reserva protegen
importe/pago/borrado frente a rutas heredadas. Los importes y resumen se calculan
en servidor; la interfaz no determina un precio legítimo. Los reportes separan
origen directo y LIVE, y periodo de creación del pedido. El embudo usa condiciones
acumulativas del estado actual, sin inferir conversión cronológica.

Mongo y Storage no comparten transacción. La imagen pasa por validación/recodificación,
clave propia, estados de carga y recuperación de fallos. Cada consulta de archivo
privado verifica propiedad antes de emitir una concesión de 60 segundos. El productor
de notificaciones se registra transaccionalmente y el envío se procesa posteriormente;
aceptación del proveedor no equivale a recepción.

## Identidad y permisos

User._id es permanente. `rol` persiste como histórico, `roles` conserva capacidades
y `Sesion.activeRole` proyecta el rol activo validado por authMiddleware. No guardar
esa proyección como nuevo rol histórico. JWT, sid, cv, vencimiento y estado se
comprueban en cada petición; propiedad y rol activo autorizan acciones concretas.

Admin gestiona cuentas mediante ADM-01, motivos y auditoría; el CRUD anterior está
retirado. No recibe acceso global a pedidos, reportes o comprobantes de tiendas.
Multirrol sigue apagado. Vínculos externos requieren las pruebas existentes;
username/folio/WhatsApp no acreditan titularidad. [Permisos](permisos.md).

## Modelo y trazabilidad

[Modelo actual](MODELO-DATOS-ACTUAL.md): 22 esquemas, 14 negocio, tres auxiliares y
cinco AUTH; once estructuras embebidas descritas sin contarlas como colecciones.
MongoDB/Mongoose fue aceptado por el docente. El mínimo de 20 entidades permanece
**NO ACREDITADO**; C3/C4 de nuevas colecciones se cancelaron.

Las relaciones son lógicas: Mongo no impone FKs. Servicios, transacciones e índices
protegen invariantes; no se observaron validadores Mongo en las 17 no AUTH exportadas.
El export C5 comprobó 205 referencias presentes sin hallazgos, con lecturas
secuenciales y sin snapshot global; no prueba referencias vacías o polimórficas.

Tres modelos de auditoría usan `models/plugins/appendOnlyAudit.js`: rechazan edición
/borrado por ODM, con única excepción de cierre administrativo pendiente→terminal
CAS acotado. No sustituyen privilegios Mongo ni registran automáticamente todo hecho
financiero. [Decisión de cierre](decisiones/004-cierre-fase-i.md).

## Despliegue y aislamiento

Frontend estático y API son servicios separados; Mongo conserva datos y Storage
los archivos privados. `PUBLIC_API_URL` es configuración pública de build;
credenciales y claves permanecen en servidor. `render.yaml` describe cabeceras,
reescritura SPA y despliegue automático apagado. C6 no consultó ni cambió Render,
Atlas, proveedor Storage, correo o tareas programadas.

DEV se inicia exclusivamente con scripts dev:*, perfil/instancia/dbPath propios,
loopback y proveedores simulados. Réplicas desechables de pruebas y del simulacro
no son ese DEV ni bases externas. Solo un runner de integración y una instancia
DEV comparten el host. Los smokes y captura de pantallas no autorizan flags externos.

## Respaldo y observabilidad

El respaldo programado formato 2 está separado del simulacro formato 1. C6 ensayó
su formato con real.run, mongodump/mongorestore reales, Mongo local propietario y
Storage simulado; no agrega un restaurador operativo ni acredita descarga remota.
[Procedimiento y brechas](RESPALDOS-RESTAURACION.md).

Logs operativos usan categorías/requestId y no deben contener tokens, documentos,
imágenes o claves. Salud 2xx no demuestra salud completa de proveedores. Revisar
latencia, errores, estado de avisos y último respaldo verificable sin exponer datos.
RPO/RTO, alertas externas y recuperación de paquetes reales siguen pendientes de
acuerdo operativo; no se inventa un SLA a partir de tiempos de fixtures.

[Pruebas](pruebas.md), [seguridad](seguridad.md), [matriz](M10-MATRIZ-CUMPLIMIENTO.md)
y [bitácora](bitacora/semana-10.md) distinguen resultados DEV de pendientes productivos.
Las decisiones anteriores se conservan en docs/decisiones y el historial Git.
