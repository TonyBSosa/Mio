# Propuesta de acceso remoto temporal — 7.7

Estado: PROPUESTA, SIN APROBAR NI ACTIVAR. Prioridad: demostración académica de dos actores. No se cambió el túnel OAuth existente.

## Cambio concreto que requerirá aprobación

Durante una ventana máxima de dos horas, servir una compilación estática de MIO
por un gateway HTTPS con rutas explícitas, destinada a un vendedor invitado y al
comprador autorizado. Sustituir el upstream del dominio ngrok autorizado por este
gateway temporal; no apuntarlo a Angular dev-server, API general, MongoDB ni control.
No se presupone que el plan gratuito admita un segundo endpoint simultáneo.
La URI TikTok callback conservará su ruta exacta; cualquier cambio de dominio/origen
requerirá revisar Sandbox. No desplegar en nube ni contratar planes.

## Aislamiento y acceso

- Perfil DEV separado, base temporal exclusiva con marca de propiedad, datos de prueba
  ingresados por el vendedor y ninguna copia de producción, POC o vínculos de fixtures.
  Mongod solo loopback; el gateway no tiene ruta hacia comandos de base de datos.
- Un vendedor invitado habilitado explícitamente, rol vendedor sin privilegios admin.
  Invitación de un uso y 15 minutos, almacenada como hash. Entrega privada por el usuario;
  no enviar invitaciones automáticamente ni incluir secretos en URLs/logs.
- Autenticación MIO existente, rate limits y expiración de sesión. El gateway valida rol,
  cuenta habilitada, origen exacto y ámbito de cada operación; la API conserva propiedad,
  precio, concurrencia e idempotencia como autoridad. No basta una cookie de invitación.
- Frontend remoto compilado con API relativa /api; nunca localhost desde el teléfono.
  El popup OAuth debe ligar el origen exacto autorizado al flujo del navegador. La
  configuración local fija de 7.6 no se puede reutilizar sin adaptar y probar ese origen.
- Socket de Cabina con sesión revalidada, vendedor/LIVE propios y sin recuperación de
  salas privadas no autorizadas. No eliminar el filtro loopback existente para abrir
  el transporte completo: requiere un montaje remoto específico y acotado.

## Superficie propuesta

| Grupo | Operaciones mínimas permitidas |
| --- | --- |
| Archivos | HTML de rutas conocidas y assets de un manifiesto de build, sin source maps privados |
| Sesión | Login del invitado, perfil propio y logout; Login Kit del comprador autorizado |
| Vendedor | Productos/LIVE propios, configuración, conectar/desconectar, estado y destacado |
| Solicitudes | Listar y aceptar/rechazar exclusivamente solicitudes del LIVE propio |
| Vitrina | Catálogo/QR público sanitizado del vendedor habilitado |
| Comprador | Desafío emitido a identidad OAuth propia, estado propio, carrito/revisión/confirmación propios |
| Eventos | Namespace de Cabina propio con validación de sesión y contexto |

Denegar por defecto métodos, rutas y vendedores fuera de la lista. No proxy genérico.
Denegar expresamente /simulate, /__dev, control, MongoDB, registro público, usuarios,
admin, comparación POC, logs, credenciales, subida de comprobantes y pago real.
Los servicios de negocio existentes se reutilizan; no se crean reglas comerciales paralelas.

## Consentimiento y cierre

Tokio Connector 0.2.2 MIT ya está aprobado como dependencia técnica. Para una demo
remota CONTROLADA solo se solicitará aprobar la exposición restringida; eso no
habilita captura externa. Para capturar un LIVE real se requiere además vía de
acceso permitida/condiciones del proveedor resueltas, permiso
expreso del dueño del LIVE y del invitado, Target User Sandbox vigente y Full Capture
OFF sin exports sensibles. La declaración de handle es configuración, no titularidad
verificada. No solicitar cookies de TikTok ni entregar OAuth del comprador a Euler.

Expiración dura: cerrar captura, invalidar acceso invitado y cerrar gateway/túnel temporal;
comprobar que no quedan listeners externos. Restaurar el upstream OAuth anterior solo
si su habilitación sigue vigente. Mantener datos de prueba para revisar persistencia;
no purgar cuentas o datos reales automáticamente. El usuario decide su eliminación.

## Prueba de aceptación posterior a implementación y autorización

1. Invitado entra por HTTPS con su cuenta acotada y configura el handle autorizado.
2. Inicia el LIVE desde TikTok y conecta Cabina cuando la transmisión ya está activa.
   Crear/configurar MIO antes es válido; conectar no inicia una transmisión en TikTok.
3. Comprador comenta un código de producto. Cabina recibe comentario e ID estable.
4. Solicitud pendiente, aceptación por vendedor y reserva mediante servicios existentes.
5. Comprador accede a vitrina, hace Login Kit y solicita desafío de un uso para el
   emisor previamente observado, sin revelar reservas ni tomar username como prueba.
6. Comenta el desafío desde ese emisor. Copia desde otro ID no vincula ni consume
   el desafío válido. Verificación repetida con asociación vigente no exige otro código.
7. Recupera únicamente sus reservas, revisa total y confirma. Vendedor ve confirmación;
   producto sigue reservado, pendiente de pago, sin crear cobro real.
8. Desconectar/reconectar y finalizar LIVE; comprobar reservas, confirmación y vencimientos
   persistentes. Registrar por separado eventos reales, fallos, omisiones y datos mock.

Esta propuesta no implementa todavía la superficie remota ni autoriza su exposición.

## Aplicación al escenario académico actual

Primera opción propuesta: amigo como vendedor remoto y comprador en el equipo local.
La captura/control de eventos sigue etiquetada CONTROLADA; no requiere fingir que se
leyó un LIVE real. El comprador local conserva el origen OAuth 127.0.0.1 y la URI
Sandbox actual. Si también se admite comprador remoto, debe adaptarse y probarse
el origen del popup, no relajar su comprobación. No compartir .local/dev-access.json:
crear una cuenta invitada dedicada y acotada después de la aprobación.
La captura real seguirá apagada aunque se apruebe este acceso remoto controlado.
