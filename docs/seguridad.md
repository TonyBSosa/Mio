# Seguridad de MIO — cierre Fase I

Revisión documental 19/12/2026, M10-C6, candidata local base `1602ee7`.
Distingue código, pruebas DEV y operación productiva pendiente. No es certificación
legal ni autorización de despliegue, captura externa o uso de datos privados.

## Activos y límites de confianza

Se protegen cuentas/sesiones, identidad externa, inventario único, reservas/precios,
pedidos, contactos, comprobantes privados y bitácoras. El navegador es entrada no
confiable: ni un rol, vendedorId, precio, handle o folio enviado por él acredita
permiso o titularidad. MongoDB y Storage no comparten una transacción; los servicios
mantienen estados de carga, compensación y limpieza de archivos fallidos.

| Control | Implementación comprobable | Evidencia y límite |
| --- | --- | --- |
| Sesión | authMiddleware.js verifica JWT HS256, sid, cv, vencimiento, cuenta/identidad vigentes y sesión persistida | auth-permisos.test.js; F1/C5. JWT de 30 minutos; TTL no sustituye validar expiresAt. |
| Rol activo | Sesion.activeRole proyecta rol en req.usuario; accountRoles conserva capacidades e identidad permanente | account-policy y admin-account en regresión C5. Multirrol permanece apagado. |
| Propiedad | Repositorios/servicios filtran tienda o comprador; IDs ajenos no amplían acceso | F2/F4/F5: 403/404, precio adulterado rechazado y stock protegido. |
| Inventario/pago | Transacciones, índices y condiciones de estado/idempotencia | Reservas, carrito y comprobantes Mongo aprobados; MIO registra cobros, no los ejecuta. |
| Imagen | validarComprobante.js + Sharp: tipo real, decodificación, límite 5 MB/píxeles y WebP; clave generada por servidor | comprobante-imagen-storage.test.js y F5; no usar nombre original como clave. |
| Archivo privado | comprobanteStorage.js exige bucket privado; autorización previa a createSignedUrl(..., 60) | F5: acceso ajeno rechazado, no-store, vencimiento real y renovación; adaptador DEV en memoria. No revalida Supabase real. |
| Administración | Motivo, revalidación admin/sesión, transacción, cuentas protegidas; CRUD anterior 405 | userRoutes.js y adminAccountService.js; admin-account.test.js. Sin permisos generales sobre tiendas o comprobantes. |
| Bitácora | appendOnlyAudit protege tres modelos; cierre administrativo pendiente→terminal CAS acotado | Cuatro casos reproducidos/corregidos en C5. No protege contra un operador con escritura directa Mongo ni acredita cobertura de todos los hechos financieros. |
| Salidas | DTO públicos sanitizados, CSV con fórmulas neutralizadas, salas Socket.IO privadas | F3/F6 y regresión C5. Evitar logs de tokens, archivos o documentos. |
| Proveedores | Adaptadores de correo/Storage/OAuth y manejo de fallos; flag separado por capacidad | C5 simulado. Login OAuth no concede control Webcast ni propiedad por username. |

## Credenciales y recuperación

Contraseñas con bcrypt, sin exponer hashes. Recuperación almacena solo el resumen
del token; uso único y revocación de sesiones se comprueban en servidor. El TTL
configurado por recuperacionConfig.js es 30 minutos por defecto (1–120 configurables),
con límites adicionales por cuenta. El texto del correo usa la misma configuración.
No mantener la afirmación histórica de 15 minutos como regla actual fija.

Las rutas de login/registro tienen límite 20/15 min por IP y proceso; recuperación
10/15 min, restablecimiento 20/15 min, además de sus políticas propias. No constituyen
un limitador distribuido. El proxy confiable exige topología explícita; CORS no
sustituye autenticación. Angular conserva el token en localStorage: una vulnerabilidad
XSS podría acceder a él; no se ha migrado ese contrato durante C6.

## Archivos y alcance de acceso

Solo el comprador propietario y el vendedor de la reserva reciben acceso al
comprobante, tras autorizar estado y pertenencia. Admin no obtiene acceso por su rol.
La clave privada no se publica en el catálogo o DTO público. Un enlace firmado puede
ser compartido durante su vigencia; no equivale a revocación instantánea. El acceso
se renueva volviendo a autorizar en servidor. No incluir enlaces firmados en capturas.

## Entornos, red y secretos

DEV utiliza scripts dev:*, perfil propio, loopback, replica/dbPath y marcador de
instalación. Los proveedores son simulados y las cuentas/archivos ficticios. No
heredar secretos a subprocesos de pruebas. `.env*`, `.local`, bases, respaldos,
comprobantes y grafos quedan fuera de Git. El token académico del README es público,
no una credencial. Las claves de respaldo se conservan separadas de sus copias.

Render tiene cabeceras declaradas en render.yaml (nosniff, DENY, no-referrer, CSP
acotada y HSTS); eso es configuración de repositorio, no una observación HTTP nueva.
La CSP declarada no demuestra prevención completa de XSS. Revisar dominio/headers,
HTTPS, proxy y rutas privadas sobre el entorno de entrega autorizado.

## Respaldo, retención y auditoría operativa

[Procedimiento](RESPALDOS-RESTAURACION.md): C6 ensayó un paquete formato 2 generado
por real.run con Mongo desechable y Storage simulado. Coinciden BSON, índices,
relaciones, totales y archivo. No se procesaron credenciales/paquetes reales ni se
comprobó sincronización remota. La herramienta operativa de restauración sigue
pendiente; el simulacro no acepta entradas privadas del usuario.

La retención programada conserva la copia más reciente de siete días distintos,
solo paquetes propios reconocidos. No elimina la fuente. Los eventos administrativos
pendientes/desconocidos no justifican reenviar correo automáticamente. La pantalla
admin muestra historial administrativo por cuenta; no es un explorador global de
las bitácoras comercial/identidad. Esa pantalla global continúa fuera del alcance.

## Verificaciones realizadas y pendientes

[Pruebas C5](integracion/m10-c5-regresion.json), [flujos](integracion/m10-c5-flujos.json),
[pruebas de respaldo C6](integracion/m10-c6-pruebas-respaldo.json),
[restauración formato 2](integracion/m10-c6-restauracion-formato2.json) y
[capturas ficticias](integracion/m10-c6-capturas.json). Navegación por rol en C6
no equivale a seis E2E completos ni a revisión de seguridad independiente.

Pendientes: prueba integral con proveedor real autorizado, privilegios efectivos
Mongo/Storage, restauración operativa de paquetes reales, necesidad/retención de
cada dato, responsable/contacto de privacidad y reconciliación del texto legal con
las funciones habilitadas. La política publicada se considera borrador; no se
atribuye conformidad normativa. [Matriz de entrega](M10-MATRIZ-CUMPLIMIENTO.md).
