# Incremento 7.5 — Vitrina pública y experiencia del comprador

Fecha: 30 de noviembre de 2026 (America/Tegucigalpa).
Base revisada: `358dc6d`. Rama: `codex/7.5-vitrina-publica`.
Solo MIO-DEV; pendiente de revisión. No push, main, despliegue ni incremento 7.6.

## Revisión de 7.4

Se revisaron diff/documentación, middleware MIO aplicado a Socket.IO, salas por
vendedor/LIVE, comprobación de propiedad, captura transaccional y delegación en
inventario/solicitudes existentes. Los resultados 7.4 acreditan persistencia tras
cierre y reinicio; la regresión actual vuelve a ejecutar esas pruebas. No se identificó
un bloqueo crítico para continuar **dentro del entorno DEV aislado y simulado**.
Se consolidó 7.4 localmente por fast-forward en `feature/tiktok-live-integration`
y se creó esta rama. La central permanece en 7.4; este incremento no está fusionado.

Los ocho avisos CSS son presupuestos de tamaño: bienvenida, pedidos,
entrega-dialog, resumen, catalogo-publico, live-activo, productos y dashboard.
No son errores de compilación ni pruebas de vulnerabilidad; implican revisión de
peso/mantenibilidad. No se aumentaron los presupuestos ni se ocultaron avisos.

Los 48 avisos npm del frontend se clasificaron por su ubicación en el lockfile:
6 paquetes de ejecución Angular y 42 de desarrollo. Los tres críticos (`piscina`,
`proxy-addr`, `tar`) pertenecen al árbol de herramientas de desarrollo; no se puede
inferir que sean inocuos si se expone ese entorno. Los avisos Angular de ejecución
incluyen escenarios de XSS, formato de fechas y SSR/hidratación; no todos corresponden
a funcionalidades usadas por esta SPA, pero no se declaran resueltos. Requieren
evaluación y actualización selectiva antes de producción. No `audit fix --force`
ni actualización masiva. Backend de producción después de añadir QR: cero avisos
en la consulta efectuada. Ver [clasificación](docs/integracion/dependencies-7.5.json).

## Análisis y selección de Buyer-Experience

Se consultó `D:\VANGUARDIA\MIO-Buyer-Experience` exclusivamente en lectura:
catálogo, store, consulta de compras, modal de bolsa, QR y mapa de integración.
Es un prototipo Angular, no un backend comercial verificado.

| Pieza del prototipo | Evidencia y decisión |
|---|---|
| Encabezado compacto, acciones, categorías y tarjetas | Implementados visualmente; se adaptan sobre la vitrina existente y tokens MIO |
| Banner LIVE | Implementado con datos del store y fallback de espectadores; se descartan números y enlaces inventados |
| Modal por vendedor y separación de etapas | Patrón reutilizable; se adapta a SolicitudApartado/ConfirmacionCompra existentes |
| Mis compras | Interfaz implementada; sus reservas/pedidos de demostración no prueban persistencia ni autorización real |
| Login TikTok/personas de prueba | Simulado mediante handles; se descarta por completo |
| Store y localStorage | Simulación comercial; no se importan stock, pedidos, cuentas ni comprobantes |
| QR | Generación implementada con librería; se adapta a SVG servido localmente, sin `bypassSecurityTrustHtml` |
| Asistencia WhatsApp | Patrón de enlace/explicación; se utiliza solo si existe contacto configurado |
| Imágenes y datos de ejemplo | No se copian; se muestran únicamente fotos disponibles en MIO o fallback sin foto |
| Documento de integración del prototipo | Es una propuesta, no evidencia de compatibilidad automática del 100% |

No se modifica el prototipo ni la POC TikTok. No se crea otra vitrina. La ruta sigue
siendo `/catalogo/:vendedorId`, con `CatalogoPublico`, componentes compartidos MIO
y los servicios comerciales existentes. No se adopta el slug ficticio casa-nomada.

## Arquitectura y políticas públicas

`catalogoPublicoService` genera una proyección explícita: perfil público, productos
autorizados, eventos con campos públicos, URL canónica y contexto comercial sanitizado.
No devuelve `Live.cabina`, listas internas de IDs ocultos, revisión interna, emisores,
comentarios, compradores, claves de deduplicación o tokens.

Con el flag de políticas habilitado en DEV:

- **Completo:** productos propios habilitados en el LIVE.
- **Progresivo:** habilitados y publicados por el servidor. Destacar agrega a los
  publicados; cambiar de destacado conserva anteriores que sigan habilitados.
- **Oculto:** cero productos y destacado nulo; conserva tienda, consulta y asistencia.
- **Mostrar agotados:** opcional; se mantiene estado comercial y solicitud deshabilitada.
- **Solo chat:** no crea solicitudes desde vitrina; consulta/confirmación existentes siguen.
- **Chat y vitrina:** ambas entradas usan el mismo inventario y aceptación del vendedor.
- **Pausa:** conserva restricciones de publicación. Se diferencia de finalización.
- **Corte del proveedor:** no termina el LIVE comercial ni cambia reservas/políticas.
- **Finalización:** se restaura la publicación normal de MIO, conservando stock asignado,
  precios y vencimientos. Una transmisión pausada aún vigente puede conservar su política;
  si hay varias, se prioriza activa y luego la pausada actualizada más recientemente.

Las restricciones se aplican en backend, también por llamada directa. Al crear una
solicitud de vitrina se revalida la política dentro de una transacción y se bloquea
la revisión del LIVE frente a cambios concurrentes. La aceptación continúa decidiendo
la disponibilidad final mediante el inventario central; una solicitud pendiente no reserva.
Los campos de precio/cantidad del cliente no controlan los importes reservados.

Sin flag/política LIVE se conserva el catálogo normal y la autenticación convencional.
No hace falta usar TikTok para vender o solicitar apartados.

## Interfaz y actualización

Se conserva la vitrina existente con sus modalidades de entrega, categorías, filtros,
fotos, contactos y solicitudes. Se añaden acciones de compras, bolsa y QR; banner con
contexto destacado y etiqueta experimental; estados de disponible/reservado y piezas
presentadas anteriormente. No se inventan espectadores, cuentas o enlaces LIVE.
Si no hay logo público configurado en el modelo actual, se usa el monograma existente.
Las fotos ausentes de fixtures se identifican como tales; no se importan assets del prototipo.

La vitrina consulta el endpoint público cada **cinco segundos**, solo en pestaña visible,
sin solicitudes superpuestas, y se limpia al destruir la página. Una actualización
fallida retira los productos previos en vez de seguir mostrando un catálogo potencialmente
restringido. Cambiar de tienda descarta respuestas tardías de la anterior.
No se conecta a salas privadas Socket.IO del vendedor. La autorización y disponibilidad
final nunca dependen de que el visitante haya recibido la última actualización.

`ComprasTienda` reutiliza `ModalComponent` (foco, cierre y teclado). Distingue:

1. **Bolsa de visita:** únicamente IDs públicos en memoria por tienda. No precios,
   inventario, pedidos ni reservas en localStorage. Se conserva al navegar al login
   dentro de la SPA; una recarga completa pierde esta selección no comercial.
2. **Solicitudes pendientes:** aún no reservadas.
3. **Reservas aceptadas:** cantidad por pieza, precio fijado, fecha y vencimiento.
4. **Confirmadas por comprador:** pendientes de pago; no Pedido pagado.
5. **Histórico:** cancelaciones, vencimientos y pagos/entregas cuando existen.

Los datos privados se agrupan por vendedor y pueden proceder de distintos LIVE.
La consulta se actualiza al abrir el modal y mediante **Actualizar mis compras**.
No hay sincronización privada continua de ese modal: después de otra aceptación,
actualizarlo para ver las nuevas reservas. La vitrina pública sí actualiza automáticamente.

## Identidad y confirmación

Se mantiene el login convencional. TikTok se muestra deshabilitado, sin un modal de
autenticación ficticia. Se corrigió el retorno del login para admitir únicamente
`/catalogo/<ObjectId>?compras=1`, además del retorno por producto existente. Destinos
externos, usernames y parámetros adicionales continúan rechazados.

Las reservas externas se consultan con `buyerOwnershipService`: vínculo vigente,
verificado, contexto de vendedor y sesión del comprador. No se reclaman por username,
folio ni IDs enviados sin autorización. No se crean cuentas al capturar el comentario.

El nuevo `POST /api/carrito/revisar` reutiliza el carrito 7.3 para validar titularidad,
selección de un vendedor, inventario reservado, estados y vencimientos, y devuelve
el total en centavos calculado por backend. La interfaz no suma un precio de compra
ni envía importes/cantidades como autoridad. Revisar no reserva ni paga.

Confirmar/cancelar siguen siendo los servicios existentes. Confirmar no vuelve a
descontar stock, no crea un pedido pagado ni modifica vencimientos; repetir el conjunto
devuelve la confirmación existente. Una consulta de una confirmación histórica no
se presenta como reserva reactivada. Cancelaciones/comprobantes mantienen sus protecciones.
Mi perfil y comprobantes siguen disponibles; no hay comprobantes agrupados o pagos nuevos.

El DTO privado añade fechas, origen LIVE, estado de pago y entrega derivado del Pedido
vinculado a la reserva propia. No expone URL de comprobantes ni identificadores externos.

## QR y asistencia

Única dependencia añadida: `qrcode@1.5.4` en backend, para generar QR válidos sin
servicios externos. `GET /api/public/catalogo/:id/qr` codifica el origen configurado
en `APP_URL` y la ruta canónica existente. No toma Host/redirect del visitante ni
incluye identidad del comprador. SVG se muestra en `<img>`, sin HTML confiado manualmente.
En DEV la URL loopback **solo funciona en el mismo equipo**, no desde otro teléfono.
No se abre un túnel ni se publica la POC para hacer escaneable esa URL remotamente.

La asistencia explica cuenta equivocada, solicitud pendiente, vencimiento o falta de
vinculación. Ofrece enlace al vendedor/WhatsApp cuando está configurado, con mensaje
genérico sin IDs, candidatos ni datos de compras. WhatsApp no prueba titularidad.
No se envían mensajes automáticamente ni se crea un buzón de soporte paralelo.

## Demostración con sesiones independientes

Desde `D:\VANGUARDIA\MIO-DEV` (alias del worktree administrado):

```powershell
npm run dev:start
npm run dev:demo:live
npm run dev:stop
npm run dev:start
npm run dev:demo:live:prepare
```

Permiso privado ligado a la instalación y válido ocho horas. `.env.dev` conserva
valores predeterminados apagados. Login TikTok y vinculación comercial continúan apagados.
No ejecutar `dev:reset` para repetir el ensayo: conservar reservas anteriores.

**Sesión A, vendedor:** http://127.0.0.1:4207/live-activo, cuenta `sellerA`.
**Sesión B, comprador:** http://localhost:4207/catalogo/507f1f77bcf86cd799439101,
cuenta `buyerA`. Estos dos orígenes tienen almacenamiento de sesión del navegador
independiente; se probaron simultáneamente en dos pestañas. También se pueden usar
ventanas/perfiles de navegador independientes. Dos pestañas con el mismo origen
comparten el login existente de MIO, por lo que no sirven para aislar esos roles.

Las contraseñas ficticias están solo en `.local/dev-access.json`. No se publican.
`buyerB` es la cuenta de control sin acceso a las reservas del emisor de prueba.
URL canónica pública de tienda: http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101.

1. En A, conecta el simulador y selecciona una pieza de la preparación. Sus códigos
   vigentes están en `.local/cabina-demo-data.json` y en el selector de Cabina.
2. En B, abre la vitrina. Cambia completo/progresivo/oculto desde A y comprueba B
   en primer plano. No se debe mostrar un producto oculto ni un destacado restringido.
3. En A usa emisor ficticio **ana.demo**, comenta `Mío <código>` y acepta. Repite con
   otra pieza del mismo comprador. Son reservas persistentes sin pago.
4. Para vincular exclusivamente este fixture mediante infraestructura privada:

```powershell
npm run dev:demo:buyer:link
```

5. Ese script no recibe usernames ni titulares arbitrarios: solo emisores de
   plataforma `simulated`, namespace `mio-dev-cabina`, sujeto artificial ana.demo,
   vendedor sellerA y comprador buyerA. Usa el servicio auditado 7.1; no endpoint HTTP.
   No constituye verificación de una cuenta real TikTok.
6. En B pulsa **Consultar mis compras**, inicia sesión convencional si hace falta y
   selecciona las dos reservas recién creadas, no las históricas de otros ensayos.
7. **Revisar selección de esta tienda** muestra el total de backend. Confirma y
   comprueba pendiente de pago, fechas intactas y sin movimiento adicional de stock.
8. La cuenta buyerB no debe verlas ni reclamarlas por IDs. Una pieza reservada no
   admite otra aceptación ni una solicitud disponible desde vitrina.
9. Finaliza el LIVE desde A. La publicación normal se restaura, pero las compras
   propias siguen disponibles. Reiniciar servicios tampoco debe eliminarlas.

La preparación crea códigos con sufijo si los originales ya están asignados. No borra
reservas ni vuelve disponible una pieza comprometida. Los ensayos previos permanecen
en el historial; el total de la tienda puede superar el de las dos piezas seleccionadas.

La prueba visual realizada aceptó BLUSA-01 y VT002 por L 1,000.00 en A, vinculó el
contexto con la herramienta privada y confirmó esas dos reservas en B. Se verificó el
retorno automático desde login, QR cargado, cierre Escape y navegación Tab. Capturas:
[escritorio](docs/integracion/vitrina-7.5-desktop.jpg) y
[móvil](docs/integracion/vitrina-7.5-mobile.jpg). Vitrina y modal sin desbordamiento
horizontal en los anchos verificados de 320 y 1440; no es una auditoría WCAG completa.

## Pruebas y resultados

- [tests-7.5.json](docs/integracion/tests-7.5.json): **199 registros Node aprobados**,
  0 fallidos/omitidos (45 unitarios, 33 wrapper Mongo/identidad, 93 runner interno de
  reservas/inventario/carrito/Cabina/vitrina, 28 credenciales). Incluye contenedores
  y subpruebas; no son 199 escenarios comerciales independientes.
- Angular: **108/108**. Build de producción correcto, ocho avisos CSS conservados.
- [smoke-7.5.json](docs/integracion/smoke-7.5.json): **14/14 verificaciones HTTP**
  contra MongoDB DEV real, incluyendo reinicio real de servicios.
- [browser-7.5.json](docs/integracion/browser-7.5.json): observaciones agregadas
  de las dos sesiones, modalidades públicas, confirmación, QR y tamaños de pantalla.
- Se conserva toda la suite anterior. Se agregan políticas completas/progresivas/
  ocultas, pausa/finalización, privacidad de DTO, canales directos, QR, propiedad,
  vínculo privado, dos LIVE, cotización, precio manipulado, idempotencia, cancelación,
  vencimiento, aislamiento y flujos frontend de bolsa/login/confirmación.

```powershell
npm run dev:test
npm run dev:smoke:vitrina
npm run dev:stop
npm run dev:start
npm run dev:smoke:vitrina -- --verify-restart
npm run dev:demo:live:prepare
```

El smoke usa piezas ficticias nuevas y finaliza su LIVE. El segundo comando de smoke
verifica las referencias privadas guardadas después del reinicio. No se deben borrar
sus reservas para repetirlo. SMTP/almacenamiento, captura e identidad de fixture son
simulados; MongoDB, HTTP, login convencional y transacciones fueron reales locales.
No hay evidencia nueva de TikTok real, OAuth real, pago real o identidad oficial.

## Riesgos, límites y reversión

Continúan los límites de 7.3/7.4: piezas únicas, selección de hasta 50 reservas por
confirmación, 500 solicitudes por consulta, 200 contextos de identidad y catálogo
LIVE de hasta 100 habilitados. Publicación LIVE consulta disponibilidad por producto:
optimizar/paginar antes de ampliar carga. Polling cinco segundos puede mostrar estado
visual atrasado; el servidor rechaza cualquier intento incompatible con el estado actual.
Las pestañas en segundo plano no consultan continuamente.

No hay outbox ni transporte público push, logo nuevo configurable, asistencia con
ticket persistente o persistencia de bolsa de visita. Los mecanismos de comprobantes
existentes conservan su validación y privacidad; no se certifica operación de pagos real.
Las vulnerabilidades npm pendientes y políticas de identidad/verificación bloquean
considerar esto preparado para producción. TikTok real continúa bloqueado por sus
condiciones/licencia y por la falta de una correspondencia oficial de identidades.

Para revertir: desactivar permiso `npm run dev:demo:live -- --off` y reiniciar;
conservar reservas, campos, asociaciones auditadas e índices compatibles. No hay
migración destructiva ni nueva colección comercial. No restaurar stock o índices
antiguos para deshabilitar una interfaz.

Ver [requisitos 7.6](docs/integracion/REQUISITOS-7.6.md). No se implementa ese incremento.
