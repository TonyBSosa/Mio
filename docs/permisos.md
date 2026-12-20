# Permisos de MIO — cierre Fase I

Revisión M10-C6, 19/12/2026. Contratos de servidor de la candidata local; no certifica
permisos desplegados. [Manual por rol](manual.md) y [seguridad](seguridad.md).

## Identidad, capacidades y modo de trabajo

User._id es permanente. `rol` persistido conserva el valor histórico; `roles` contiene
capacidades, con herencia de rol cuando falta. `Sesion.activeRole` define el rol
activo validado contra esas capacidades; authMiddleware proyecta req.usuario.rol,
sin guardar esa proyección en User. `accountRoles.hasRole/roleFilter` consulta las
capacidades persistentes; roleMiddleware y propiedad autorizan la acción actual.

`ACCOUNT_ROLE_SWITCHING_ENABLED=false` conserva apagado el autoservicio multirrol;
no reasignar cuentas para ensayarlo. Admin nunca se obtiene mediante registro público
o autoservicio. DEV tiene un preparador propio, no un endpoint de elevación de rol.
La ficha comercial Cliente y la cuenta User compradora son objetos distintos.

## Matriz de acciones

| Acción | Visitante | Comprador (cliente) | Vendedor | Administrador | Condición del servidor |
| --- | --- | --- | --- | --- | --- |
| Explorar tiendas/catálogo público | Sí | Sí | Sí | Sí | DTO público, sin contactos internos, pedidos o claves de archivos. |
| Registrar cuenta pública | Cliente/vendedor | Igual | Igual | Igual | Nunca admin; no concede otro rol por enviar campos. |
| Perfil de sesión/logout | No | Propio | Propio | Propio | JWT, sid, cv, sesión/cuenta vigentes. |
| Productos, clientes, lives y perfil de tienda | No | No | Solo su tienda | No | Vendedor desde sesión; IDs ajenos 404. Código único por tienda. |
| Solicitar apartado | No | Sí | No | No | Cuenta verificada y producto/tienda disponibles; pendiente no reserva stock. |
| Consultar apartados | No | Propios | Recibidos de su tienda | No | Filtro por comprador/vendedor; sin acceso global. |
| Aceptar/rechazar apartado | No | No | Propio | No | Estado válido, disponibilidad y política del entorno. Aceptación transaccional. |
| Cancelar apartado | No | Propio según estado | Propio según política comercial | No | Reutiliza servicio; no equivale a borrar historial ni permite liberar una pieza ajena. |
| Cotizar/confirmar selección | No | Propia, si habilitada | No | No | API calcula precios, pertenencia e idempotencia; no ejecuta pago. |
| Subir comprobante | No | Reserva propia y estado/plazo válidos | No | No | Política de entorno, imagen validada y clave interna. |
| Acceso a comprobante | No | Reserva propia | Reserva de su tienda | No | Autorizar cada concesión temporal de 60 s. |
| Aprobar/rechazar comprobante | No | No | Reserva de su tienda | No | Estado actual, motivo al rechazar, aprobación idempotente. |
| Pedidos, pago y entrega | No | No, salvo proyección propia del apartado | Propios | No | Referencias de la misma tienda. Pedidos vinculados protegen importe, pago y borrado; pago y entrega independientes. |
| Resumen y CSV | No | No | Propios | No | Filtro de tienda/origen/periodo; LIVE ajeno 404. |
| Listar/detallar cuentas e historial administrativo | No | No | No | Sí | userRoutes.js; no acceso comercial por ser admin. |
| Acción administrativa con motivo | No | No | No | Sí, con restricciones | Sesión/rol revalidados en transacción; cuentas admin protegidas. |
| CRUD histórico de usuarios | No | No | No | No | Métodos retirados responden 405; usar ADM-01. |
| Editar/eliminar bitácoras por API | No | No | No | No | No rutas de edición; protección adicional ODM en los tres modelos. |

## Estados y banderas

Una cuenta autorizada no puede saltarse la disponibilidad comercial del entorno.
Confirmación, carrito, comprobantes y funciones LIVE conservan sus políticas;
mostrar un botón no acredita que la API permita la operación. C6 no cambia flags.
En el DEV capturado, «Consultar mis compras» informa que las reservas experimentales
están apagadas; «Mi perfil → Mis apartados» conserva las solicitudes locales.

No aceptar nombres de usuario escritos, WhatsApp, nombres iguales o folios como
prueba de titularidad. La vinculación TikTok conserva consentimiento, sesión local,
contraseña y pruebas de callback/complete; observación/reservas LIVE tienen guardas
separadas. Simulación de fixtures no acredita sujetos externos reales.

Administración permite las acciones existentes de bloquear/desbloquear, suspender,
banear, revocar sesiones y solicitar correo de recuperación/verificación conforme
al servicio. No cambia roles arbitrariamente ni elimina cuentas por CRUD. Las
restricciones no cancelan reservas, liberan inventario o transfieren vínculos.

## Evidencia y operación

C5 F1/F2/F4/F5/F6 comprobó 401/403/404 y pertenencia con vendedores/compradores A/B.
Admin-account.test.js verifica cuentas protegidas, acciones y auditoría; los modelos
no admiten edición/borrado por ODM salvo cierre administrativo CAS limitado.
[Regresión C5](integracion/m10-c5-regresion.json).

C6 inició sesión, consultó y cerró sesión por los tres roles con cuentas ficticias;
[capturas](integracion/m10-c6-capturas.json). No ejecutó restricciones administrativas,
ventas o envíos de correo para obtenerlas. Cuentas de demo se comparten por canal
privado, nunca en Git; no usar cuentas de usuarios reales. Queda pendiente repetir
la demostración y el aislamiento de archivos entre cuentas en el entorno de entrega
autorizado. El mínimo de 20 entidades no se acredita mediante roles o sesiones.
