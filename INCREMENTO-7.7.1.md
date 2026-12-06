# Incremento 7.7.1 — Reservas automáticas y vinculación diferida

Fecha: 01/12/2026 (America/Tegucigalpa). Base: 86494d3.
Rama: codex/7.7.1-reservas-vinculacion-diferida. Commit local: git log -1.

## Comportamiento implementado

- Las solicitudes LIVE y sus reservas no requieren un usuario MIO. El emisor externo
  tiene ID interno propio y Webcast User ID string exacto, separado del usuario MIO.
- OAuth obtiene open_id, union_id autorizado y username. La cuenta conserva usuarioId
  permanente por sujeto OAuth; un cambio de username actualiza su historial, no la propiedad.
  Se reutiliza Login Kit 7.6; no se cambian permisos ni se activan proveedores.
- Perfil del vendedor: aceptacionLive manual (predeterminado) o automatica;
  reclamacionHoras 12/24/48 (24 predeterminado). Se configura desde Cabina, durante el LIVE.
- Solo una detección clara y con inventario disponible se acepta automáticamente. Ambigüedades
  siguen a revisión; cambiar a automática no acepta pendientes anteriores.
- La misma confirmarReserva y la misma transacción de inventario atienden ambos modos.
  Se conserva aceptacionModo, confirmadoEn, reclamacionHoras, reclamableHasta y venceEn.
  reclamableHasta = min(aceptación + horas, vencimiento comercial). No hay TTL que libere stock.
- comentarioId exacto y comentadoEn se conservan en la solicitud. Emisor, LIVE, vendedor,
  username observado e historial del emisor quedan relacionados con la identidad OAuth.
  IdentidadExterna conserva openId, username autenticado e historial; no se duplican secretos.
  Evidence conserva método, confianza y fecha de vínculo. Todas las fechas Mongo son UTC;
  la interfaz usa la zona del navegador (por ejemplo America/Tegucigalpa).

## Recuperación automática y límite de seguridad

Al abrir Mis compras en la vitrina después de OAuth se busca automáticamente en ESA tienda,
con LIVE y emisor de cada reserva, durante o después de la transmisión. No hay input de username.
Solo se usa el username ACTUAL exacto autenticado, reserva confirmada comercialmente vigente,
plazo de reclamación vigente y ausencia de conflictos de identidad/titularidad. Los usernames
históricos de otra cuenta impiden tratar una reutilización como candidato normal.

Una coincidencia nueva crea ReclamacionReserva PROVISIONAL, única por identidad/reserva.
La respuesta solo comunica estado genérico: no expone IDs de reservas, productos, precios,
comportamiento de terceros ni habilita consultar, cancelar, confirmar o pagar la reserva.
No se crea TitularEmisor ni se consolida un Webcast global por username y fecha.

Una titularidad estable previamente VERIFICADA, no revocada y sin contradicciones se reutiliza
entre observaciones del MISMO identificador proveedor/namespace/Webcast ID. Se bloquean
identidad, testigo y titularidad durante la transacción; no importa que termine el plazo inicial
ni cambie el username. El carrito mantiene su filtro de propiedad y sus bloqueos transaccionales.

**Límite funcional explícito:** un primer acceso sin prueba previa puede localizar una coincidencia,
pero no gestionarla automáticamente. OAuth open_id y Webcast User ID son identificadores distintos;
con los datos disponibles no hay una prueba segura que los iguale. Dar acceso por username violaría
la restricción de propiedad. Se conserva excepcionalmente el desafío (candidato derivado de OAuth,
sin username escrito, código temporal y comprobación automática), o revisión asistida del vendedor.
No se presenta una coincidencia provisional como compra propia verificada.

## Revisión asistida y gestión tradicional

Mis compras permite solicitar revisión incluso después del LIVE o del plazo de reclamación,
siempre sin liberar stock. La solicitud explícita puede usar el historial OAuth para localizar
candidatos de revisión, sin autorizar ninguno. La tienda abre Lives > Historial > Revisar reservas.
Para aprobar debe registrar evidencia independiente del username y atestar que verificó al emisor.
Se reutiliza externalIdentityService.linkSender: guardas globales, auditoría y contradicciones.
No aprobar por mera coincidencia de etiquetas. Una revisión rechazada no se reactiva automáticamente.
Si no hay candidato con los datos OAuth, el comprador contacta a la tienda para gestión tradicional.

El vendedor puede cancelar una reserva sin comprobantes/pedido y conservar historial; o registrar
un cobro externo confirmado explícitamente, sin cuenta del comprador. Se crea/reutiliza Cliente
por emisor, no un User, y un único pedido pagado mediante ventaReservaService compartido también
por comprobantes. Inventario.confirmarVenta mantiene la asignación. La entrega usa Pedidos existente.
Registrar cobro no ejecuta un pago ni acredita identidad OAuth/Webcast. En esta demostración todo
cobro es ficticio. Reserva, confirmación del comprador y pago son estados independientes.

## Validación automatizada

Regresión final aprobada: 237 registros Node y 116 Angular, sin fallos/omisiones; build
aprobado con ocho avisos CSS heredados. Smoke vitrina 14/14 incluido reinicio real.

- npm run dev:smoke:academic: arnés Mongo desechable, HTTP/protocolo controlados y OAuth MOCK.
  Incluye 18 subcasos 7.7.1: manual/default24h, automática/12h, ambigüedad, cambio de modo/48h,
  registro durante/después, sin registro, dentro/fuera de plazo, username cambiado/reutilizado,
  asociaciones previas, concurrencia entre instancias y reclamaciones, aislamiento, rechazo de
  acceso provisional, UTC, expiración comercial, cobro ficticio idempotente, entrega y cancelación.
- npm run dev:test: regresión completa; evidencia docs/integracion/tests-7.7.1.json.
- npm run dev:smoke:vitrina y su verificación tras reiniciar servicios: regresión histórica SIMULADA.
- Evidencia dirigida: docs/integracion/deferred-flow-7.7.1.json. No confundir MOCK con login real.
- Graphify local AST actualizado, excluyendo privados, dependencias, documentos y licencias.
  Consultas verificadas con rg y hashes; métricas de chat/tokens/cache/tiempo N/D.

## Guion manual exacto (DEV local)

Desde C:/Users/Tony_/.codex/worktrees/mio-dev/MIO:

1. npm run dev:demo:academic
2. npm run dev:stop
3. npm run dev:start
4. npm run dev:demo:academic:prepare

La habilitación dura ocho horas y no cambia defaults .env.dev. No usar dev:reset ni preparar
mientras un proveedor esté conectado. Abrir http://127.0.0.1:4207 con dos perfiles de navegador.
Credenciales ficticias de sellerA: .local/dev-access.json, privado, no compartir el archivo.

**Vendedor, sin registro previo del comprador:**

1. Iniciar sesión sellerA > /live-activo > Conversación y reservas > reglas.
2. Seleccionar Manual y recuperación 24 horas. Elegir producto/código disponible.
3. Conectar Ensayo Webcast controlado. Emitir un evento controlado con ID de emisor numérico
   ficticio NUEVO, username no registrado y texto Mío seguido del código exacto.
4. Ver solicitud pendiente, aceptar; comprobar reserva e inventario sin User ni pago.
5. Cambiar a Automática y 12 o 48 horas; emitir otro código disponible con otro emisor.
   Debe reservarse inmediatamente. Repetir el mismo evento/sujeto: no duplicar ni sobrevendérselo.
6. Emitir Mío sin código: revisión manual. Cambiar modo no acepta pendientes ni altera plazos viejos.
7. Con comprador que nunca se registra, desplegar Gestión tradicional: cancelar una pieza o
   marcar cobro ficticio recibido y registrarlo; repetir no duplica pedido. En Pedidos programar
   entrega ficticia y marcar entregado. No ejecutar pagos reales.

**Comprador OAuth y localización diferida:**

1. Usar vendedor con reserva vigente y un evento controlado cuyo username sea EXACTAMENTE el
   de la cuenta Sandbox autorizada (no1.specific); solo el panel de eventos del vendedor lo emite.
   El comprador nunca escribe su username. Usar un ID ficticio nuevo evita conflictos con ensayos viejos.
2. En el otro perfil abrir /catalogo/507f1f77bcf86cd799439101 > Mis compras > Continuar con TikTok.
   OAuth debe estar vigente: npm run dev:oauth:status. Si venció, verificar primero Target User y
   Full Capture OFF; solo entonces npm run dev:oauth:prepare -- --capture-confirmed y reiniciar DEV.
   Esto reutiliza el gateway OAuth ya autorizado, sin ampliar rutas ni túnel.
3. Al regresar se localiza automáticamente la coincidencia provisional. No se muestran sus reservas
   ni se permite confirmarlas por username. Solicitar revisión si se necesita verificar propiedad.
4. Durante LIVE, el mecanismo excepcional puede emitir un código sin pedir username. Publicarlo
   desde el MISMO ID ficticio controlado; el panel comprueba el vínculo automáticamente.
5. Alternativa posterior al LIVE: finalizarlo, volver a entrar a la vitrina, solicitar revisión;
   vendedor: /lives > Historial > Revisar reservas. Solo aprobar con evidencia independiente real;
   en el ensayo se usa evidencia ficticia claramente identificada. No basta el username.
6. Ya verificado, Mis compras recupera las reservas; confirmar compra las deja pendientes de pago.
   El vendedor ve la confirmación. Reingresar no repite desafío para esa asociación válida.
7. Cambiar el username en un ensayo OAuth controlado conserva ID interno y compras. Los casos de
   reutilización, reclamación vencida y expiración se reproducen sin esperar horas mediante el test
   aislado; no alterar el reloj de DEV ni editar reservas reales para probarlos.
8. Desconectar/finalizar y reiniciar DEV: comprobar inventario, reservas y pedidos persistentes.

Para cerrar habilitación: npm run dev:demo:live -- --off y reiniciar DEV. npm run dev:stop cierra todo.

## Pendientes reales

Captura TikTok externa sigue apagada: falta vía de acceso permitida. No se amplió ngrok ni se
contrató servicio, desarrolló firmador, modificó POC/producción/main o inició incremento 8.
No hay nueva validación personal OAuth ni prueba integral LIVE real en 7.7.1.
La propuesta remota de 7.7 sigue pendiente de aprobación e implementación.

## Auditoría y cierre — 01/12/2026, base 79a3f07

El usuario comunicó validación manual satisfactoria de reservas automáticas, prevención de
sobreventas, múltiples reservas, OAuth REAL TikTok Sandbox, recuperación, persistencia,
cancelación, cobro tradicional FICTICIO y entrega. Es aceptación personal reportada; no
prueba captura LIVE real, que permanece deshabilitada.

Auditoría de solo lectura sobre Mongo DEV validado: 17 solicitudes/reservas, 31 productos,
7 pedidos, 9 emisores y 7 confirmaciones de sellerA/sellerB. No se ejecutaron expiraciones, reparaciones,
resets ni escrituras sobre esos datos. Evidencia sanitizada: docs/integracion/audit-7.7.1.json.

La reserva de sellerB no usó un Webcast ID distinto: cambió el emisor._id interno por
contexto vendedor/LIVE, pero el sujeto plataforma=controlled / namespace=webcast-controlled /
externalId fue EXACTAMENTE el mismo ya observado en sellerA. La prueba inicial del
01/12/2026 03:46:18 UTC es verified_challenge, con auditoría coincidente y titularidad
TitularEmisor del mismo usuario MIO autenticado por OAuth. SellerB guardó
known_stable_subject, confidence=verified, el 01/12/2026 14:42:24 UTC; su referencia apunta
a ESA titularidad global. No se usó username para autorizar la recuperación.

Los fixtures históricos simulados permanecen asociados a otro usuario y en otro namespace:
no entran en el filtro del comprador OAuth. No se encontraron contradicciones de titularidad
ni relaciones cruzadas vendedor/LIVE/producto. Sí hubo reutilización del sujeto CONTROLADO
del ensayo anterior; por ello el ensayo de sellerB no demostró una vinculación nueva ni
control real de una cuenta Webcast. Para probar un comprador nuevo usar un ID ficticio nuevo,
sin borrar asociaciones anteriores ni tratar el ID interno del emisor como Webcast ID.

SellerB tiene LIVE formalmente finalizado. El filtro REAL de buyerOwnershipService, en modo
lectura, devuelve sus dos reservas como historial (cancelada y pagada), sin fixtures ajenos
ni emisores no vinculados. La pagada mantiene pedido único, precio coherente, producto
asignado, auditoría de cobro tradicional y entrega realizada. La cancelada no conserva su
bloqueo ni pedido. Las restantes relaciones de inventario/reservas/pedidos son coherentes
en el alcance inspeccionado. No se detectó problema funcional o de seguridad que requiera
modificar código de negocio ni datos existentes.

Pruebas añadidas: otro vendedor + MISMO username + ID estable DISTINTO no recupera
compras ni autoriza revisar/confirmar/cancelar; mismo sujeto previamente probado recupera
solo sus propias reservas después de finalizar formalmente el LIVE, aunque cambie su etiqueta.
Pruebas dirigidas y regresión de cierre aprobadas: 237 registros Node y 116 Angular,
sin fallos ni omisiones; build aprobado con ocho avisos CSS heredados.

AGENTS.md documenta: Codex se limita a lógica/arquitectura/backend/integraciones/seguridad/
pruebas; Antigravity asume diseño/UX/UI/presentación frontend. UX-BACKLOG.md enumera
mejoras, componentes y contratos; dependencias de API/lógica quedan para coordinación
posterior. No se implementó rediseño ni se modificaron archivos Angular.

Consolidación local autorizada en feature/tiktok-live-integration por fast-forward de 7.7,
7.7.1 y su cierre, condicionada a regresión satisfactoria y verificada en Git. Sin main, push,
producción, cambios POC, captura externa, ampliación ngrok o incremento 8.
