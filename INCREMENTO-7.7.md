# Incremento 7.7 — flujo académico con Tokio Connector

Actualizado 30/11/2026, America/Tegucigalpa. Base de esta continuación: 1f927b5.
Implementación y demostración automatizada CONTROLADAS aprobadas. Captura externa
apagada. La integración con un LIVE TikTok real todavía NO está validada.

## Implementación

Tokio Connector @tokioapp/connector 0.2.2 instalado con versión exacta y lockfile.
Solo se añadió ese paquete; ws compatible ya existía. Node requerido >=24, probado
con 24.14.0. Avisos MIT y terceros conservados en backend/licenses. Se reutiliza el
adaptador preparado: importación diferida, guardia de versión, opciones Tokio,
processInitialData:false, reconnect:false, timeouts y logger sin datos sensibles.
El constructor instalado se probó sin abrir conexiones. No se incorporó código AGPL
de la POC ni se modificaron las POC. No se construyó firmador ni se contrataron servicios.

Cabina tiene tres proveedores: simulador existente, protocolo controlado y Tokio.
Conectar/desconectar, estado, destacado, revisión y aceptación comparten Cabina.
La captura externa exige permiso interno y falla cerrado por defecto, incluso si
se solicita por HTTP. LIVE_CAPTURE_MODE=tiktok sigue rechazado. Seleccionar un
handle o proveedor no verifica titularidad; la UI lo indica. No hay comando público
para desbloquear acceso externo ni claves Euler en navegador.

Se extrajo una ingestión comercial común, sin duplicar detector, solicitudes,
inventario, reservas, precios, vencimientos, carrito o confirmación. Se conservan
colas acotadas, deduplicación persistida, salas privadas y propiedad por vendedor.
Los eventos se validan por vendedor, LIVE, sala y generación. IDs Webcast permanecen
como strings decimales exactos; Number inseguro se rechaza. Un cambio de sala exige
nuevo contexto MIO. Stop/cierre retiran listeners y esperan limpieza pendiente.

El proveedor controlado sustituye el transporte por mensajes ya decodificados con
formato Webcast; NO valida el decodificador contra tráfico TikTok real. Procedencia
TIKTOK_CONTROLLED, plataforma controlled y namespace webcast-controlled, separados
de TIKTOK_LIVE/tiktok/webcast-user-id. No puede acreditar un ID Webcast real.
El simulador mantiene su namespace anterior. No se mezclan canales de inyección.

## Identidad y compras

Compras de vitrina incorpora emisión y consulta del desafío. La emisión requiere
sesión MIO autenticada vía TikTok, identidad vigente y revisión coincidente; una
sesión de contraseña no basta. El handle solo localiza un candidato observado en
ese LIVE; no acredita propiedad ni permite consultar sus reservas. Si hay cero o
varios candidatos, se rechaza sin mostrar sus IDs o compras.

El código aleatorio se guarda como hash y vence en tres minutos. El puente acepta
solo eventos internos del proveedor y contexto vigente. Consumir desafío, comprobar
identidad y asociar sujeto siguen siendo transaccionales mediante los servicios
existentes. Copia desde otro emisor, replay, revocación y contradicciones fallan
cerrado. Una asociación propia vigente no exige otro desafío. Después se consultan
y confirman únicamente reservas propias; Cabina muestra confirmación del comprador
pendiente de pago. Confirmar no registra cobro ni crea una venta pagada.

Rutas nuevas SOLO en arranque DEV loopback:
- GET /api/buyer-live-link/:vendedorId: disponibilidad y estado propios.
- POST /api/buyer-live-link/:vendedorId/challenge: emisión con Origin exacto y rate limit.
- POST /api/cabina/:liveId/controlled: entrada privada del vendedor para el ensayo.

Todas exigen sesión/rol; el canal controlado requiere habilitación académica. La
API habitual de producción no las monta. El gateway OAuth público continúa admitiendo
solo salud e inicio/callback; no se amplió ngrok para estas rutas.

## Evidencia de validación

| Comprobación | Resultado | Qué acredita |
| --- | --- | --- |
| SDK/proveedor/detector dirigido | 10/10 | SDK importable, constructor sin conexión, mocks y normalización |
| Cabina dirigida | 15 registros + wrapper aprobado | Mongo/HTTP/Socket locales reales, eventos simulados/controlados |
| UI Cabina/compras | 21 + 10 dirigidas | Renderizado, desafío, errores y vínculo reutilizable |
| Regresión completa | 218 registros Node, 114 Angular, 0 fallos/omitidos | Proveedores externos simulados, MongoDB exclusivo real |
| Build | Aprobado | Ocho avisos CSS preexistentes |
| Smoke académico | 16 comprobaciones aprobadas | Protocolo controlado + OAuth MOCK, HTTP/Mongo aislados reales |
| Smoke vitrina | 14/14 | Regresión SIMULADA, incluye persistencia tras reinicio real de servicios |
| Navegador | Vitrina muestra CONTROLADO y piezas preparadas | Verificación visual pública, sin login personal nuevo |
| TikTok LIVE integral | PENDIENTE | No se abrió ninguna conexión externa de captura |

El escenario automatizado crea identidad mediante una respuesta OAuth mock, no una
asociación manual de fixtures. Comenta un código, crea dos solicitudes para una pieza,
acepta una, rechaza sobreventa, emite desafío vía HTTP con sesión OAuth, rechaza la
copia de otro ID, vincula al emisor correcto, recupera carrito, revisa total, confirma
idempotentemente sin pago y verifica confirmación del vendedor, reconexión, fin del
LIVE, inventario reservado y recursos liberados. Rechaza también conexión externa,
sesión local insuficiente, campos inyectados, origen ajeno y cambio de proveedor activo.

Evidencia: docs/integracion/tests-7.7.json, academic-flow-7.7.json y
smoke-vitrina-7.7.json. El smoke histórico de vitrina usa su verificador de fixtures;
NO es evidencia del desafío académico ni de una vinculación TikTok real.
7.6 conserva la aceptación personal reportada por el usuario en aceptacion-7.6.json.

## Demostración reproducible sin TikTok externo

Desde C:/Users/Tony_/.codex/worktrees/mio-dev/MIO:

1. npm run dev:smoke:academic — ejecuta el escenario completo con MongoDB desechable
   exclusivo y devuelve el informe. No toca la base interactiva ni requiere abrir LIVE.
2. npm run dev:test — regresión completa con wrappers aislados.

Para practicar manualmente en la interfaz, ya preparada y activa:

1. Si se necesita preparar de nuevo: npm run dev:demo:academic, npm run dev:stop,
   npm run dev:start, npm run dev:demo:academic:prepare. La habilitación dura ocho horas;
   no cambia flags base de .env.dev. No repetir prepare durante una captura conectada.
2. Abrir dos perfiles/ventanas de navegador separados para no sustituir sesiones.
   Vendedor: http://127.0.0.1:4207/login, cuenta ficticia sellerA de
   .local/dev-access.json (archivo privado: no compartirlo completo). Ir a
   http://127.0.0.1:4207/live-activo.
3. En Catálogo, reglas y productos habilitados seleccionar Ensayo Webcast controlado,
   guardar si fuera necesario y pulsar Conectar controlado. Verificar CONTROLADO y
   estado connected. El destacado ya está preparado; el código actual se ve en pantalla
   y en .local/cabina-demo-data.json. No hace falta iniciar TikTok para este ensayo.
4. En Eventos controlados, usar ID ficticio 7700000000000000002, usuario comprador.acad
   y comentario Mío seguido del código exacto del destacado. Enviar evento controlado.
5. En Solicitudes y revisión, Aceptar reserva. Confirmar que la pieza ya no está disponible.
6. Comprador, en el otro perfil: abrir
   http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101 y Consultar mis compras.
   Elegir Continuar con TikTok y usar personalmente la Target User Sandbox autorizada.
   No compartir contraseña, OTP, callback, cookies ni tokens. Si la habilitación OAuth
   venció, revisar Sandbox/Full Capture y seguir los comandos de 7.6; no sustituir el
   login por username ni por el script privado de vínculos de fixtures.
7. En Verificar mis compras del LIVE escribir comprador.acad como usuario observado y
   Generar desafío. Volver al vendedor e introducir ese código en Eventos controlados,
   conservando exactamente el mismo ID ficticio. Esta acción sigue siendo CONTROLADA.
8. En comprador, Comprobar vínculo y actualizar compras. Debe aparecer solo la reserva
   propia. Revisar total y confirmar. No presentar comprobante ni realizar pago real.
9. En vendedor, Actualizar estado: debe verse Compra confirmada por el comprador ·
   Pendiente de pago. Probar desconectar/conectar sin duplicar una solicitud existente.
10. Finalizar el LIVE mediante su gestión habitual y volver a consultar compras; la
    reserva/confirmación persisten. Para comprobar reinicio: dev:stop, dev:start y
    volver a consultar. No ejecutar dev:reset: borraría fixtures del ensayo.

Si se usa otro comprador en una nueva práctica, elegir otro ID controlado: una
identidad estable ya vinculada no se libera para apropiación por otra cuenta.
Si no aparece el desafío, comprobar captura conectada, habilitación académica y
que la sesión actual sea de TikTok. La sesión local de vendedor no sirve como comprador.
Para deshabilitar: npm run dev:demo:live -- --off y reiniciar DEV; para cerrar todo,
npm run dev:stop. No se borran automáticamente reservas ni identidades.

## Prueba real y acceso del amigo: pendientes concretos

La licencia de Tokio ya fue aprobada; no es el bloqueo actual. Falta una vía permitida
para acceder a TikTok/Euler y validar tráfico real. El uso académico no sustituye
ese permiso. No se contrató servicio, creó firmador, compartió cookies ni habilitó
captura. Falta demostrar IDs reales, desafío OAuth/Webcast y circuito integral en
un LIVE autorizado. No se declara completada esa aceptación.

Propuesta remota actualizada en docs/integracion/PROPUESTA-ACCESO-7.7.md: acceso temporal
HTTPS, vendedor acotado, base DEV aislada, allowlist y expiración. Está pendiente de
aprobación e implementación del gateway remoto; no basta compartir el ngrok OAuth,
que aún no expone Cabina, carrito o administración. Una aprobación para la demo
controlada remota no desbloqueará automáticamente la captura externa.

Graphify AST actualizado y verificado con rg y hashes. Índice local ignorado, sin
node_modules, datos privados o avisos de licencia. AST sin IA; métricas de chat
entrada/salida/cache, archivos abiertos y tiempo de localización: N/D.
Sin main, push, producción, cambios POC, contratación ni incremento 8.
