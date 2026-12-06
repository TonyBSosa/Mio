# Incremento 7.1 — Identidad global y compradores externos

Fecha: 29 de noviembre de 2026. Entorno exclusivo MIO-DEV. Base aprobada: `3353f83`.
Rama de revisión: `codex/7.1-identidad-global`, nacida de `feature/tiktok-live-integration`.
No fusionar antes de revisión. No push, despliegue, OAuth real ni conector TikTok.

## Qué se implementó

El `_id` de `usuarios` sigue siendo el identificador interno permanente. No se crea
otra tabla de compradores ni otro sistema de sesiones. Un comprador puede tener
contactos independientes en `clientes` de distintos vendedores.

Se añaden identidades de acceso, observaciones comerciales de emisores y una
guardia global contra titularidades contradictorias. Todos los accesos nuevos son
contratos internos: **no existen endpoints de login ficticio ni rutas de asociación**.
El servicio falla cerrado por defecto. Ningún código de arranque lo habilita o le
inyecta los verificadores de prueba.

### Usuarios históricos y cuentas locales

- `authenticationMode` ausente equivale a cuenta local histórica. No se rellena el
  campo en documentos existentes ni se modifica su `_id`, rol o verificación.
- Correo y contraseña siguen siendo obligatorios en registro convencional y en
  el modelo local. Los controladores no aceptan un modo externo enviado por el cliente.
- `telefono` es opcional. Los contactos de vendedor ya tenían teléfono opcional.
- Una cuenta exclusivamente externa puede carecer de email y password. No se
  inventan correos ni claves; tampoco se marcan email o términos como verificados.
- El alta externa siempre fija `rol: cliente`. Los campos `rol` y `usuarioId`
  enviados como instrucciones de asociación se rechazan. El correo de un claim
  externo no se usa para localizar ni fusionar cuentas.
- Los cambios administrativos de email, password o rol de cuentas externas se
  rechazan en el repositorio actual. Convertir una cuenta externa en mixta requiere
  un flujo futuro explícito; recuperación y verificación de correo no lo hacen.
- Inicio de sesión, recuperación y verificación locales preservan sus controles.

### Colecciones nuevas

| Colección | Propósito | Clave / ámbito |
|---|---|---|
| `identidades_externas` | Identidad de acceso verificada, usuario MIO, Open ID, Union ID opcional, username e historial, vinculación y revocación | Único proveedor + namespace de aplicación + Open ID |
| `emisores_externos` | Emisor observado al detectar una solicitud comercial, contexto de vendedor/LIVE, username observado, fechas y vínculo opcional | Único vendedor + plataforma + namespace de emisor + ID externo + LIVE |
| `titulares_emisor` | Impedir que el mismo sujeto externo se asocie a distintos usuarios desde tiendas diferentes | Único plataforma + namespace + ID externo |
| `auditorias_identidad` | Altas, observaciones verificadas, asociaciones y revocaciones | Referencia de entidad, actor, comprador y vendedor cuando corresponde |

El namespace de Webcast y el de Login Kit son dominios distintos. No se compara
Open ID con Webcast User ID ni se presume que son intercambiables. Los usernames
no son índices de titularidad, credenciales ni mecanismos de búsqueda de reservas.

Union ID tiene unicidad adicional por proveedor + namespace de desarrollador.
Si aparece en otra aplicación ya registrada, se responde conflicto: no se crea
otra cuenta ni se fusionan cuentas automáticamente. Resolver ese caso queda pendiente.

Las identidades revocadas conservan la clave única. Revocar una observación de
emisor tampoco libera la titularidad global. Una corrección de titularidad requerirá
un procedimiento posterior con evidencia y auditoría; no se puede reasignar con username.

### Verificación y sesiones

La verificación por proveedor vive en la identidad externa (`verifiedAt`, método y
estado), separada de `usuarios.emailVerifiedAt`. No acredita la posesión de un correo.
La vigencia de la cuenta, sus roles y su `credentialVersion` siguen comprobándose
desde MongoDB, no desde roles enviados en el JWT.

`sessionService.generarToken` centraliza el emisor antes contenido en `authService`.
Utiliza los mismos JWT HS256 de 30 minutos y la misma colección `sesiones`. Las
sesiones externas añaden referencia y revisión de identidad. El middleware comprueba
además que esa identidad siga verificada y pertenezca al mismo usuario. Revocación,
expiración, baja y cambios de credenciales siguen invalidando el acceso.

El resultado del contrato externo mantiene el formato plano de login MIO: campos
del usuario y `token`. Angular admite email opcional en `PerfilUsuario`; no se agrega UI.
La política existente que exige verificación de correo en operaciones sensibles no
se relaja: decidir la política equivalente para identidades externas queda pendiente.

## Contratos y frontera de confianza

Detalle en [CONTRATOS-IDENTIDAD-7.1.md](docs/integracion/CONTRATOS-IDENTIDAD-7.1.md).

`createIdentityService` requiere adaptadores internos de verificación. Los tests
inyectan verificadores sintéticos explícitos; **no son pruebas de Login Kit ni de
correspondencia real entre identidades**. El valor `enabled` no debe venir de una
petición. Los flags actuales permanecen apagados.

El actor de las operaciones futuras debe proceder exclusivamente de `req.usuario`
tras el middleware existente; nunca del body, query ni un vendedor proporcionado
por el frontend. Las operaciones de emisor comprueban el vendedor activo y el dueño
del LIVE. Lecturas y modificaciones ajenas responden 404, sin exponer candidatos.

Asociación, guardia global y auditoría se escriben en una transacción MongoDB.
Un fallo de auditoría revierte el alta/vínculo; las restricciones únicas resuelven
carreras. No se modifica ninguna solicitud, reserva, pedido o inventario al asociar.

## Preparación de índices en DEV

```powershell
cd D:\VANGUARDIA\MIO-DEV
npm run dev:identity-indexes
npm run dev:test
```

El primer comando valida la conexión mediante las guardas de 7.0: URI exacta local,
replica set `mioDev7`, dbpath propio y marca de instalación. Solo entonces prepara
las nuevas colecciones e índices en `mio_pruebas_integracion7`.

El índice único antiguo `email_1` solo admite un usuario sin email. El preparador:

1. Comprueba que el índice antiguo tenga la definición esperada y que los emails
   existentes sean textuales; ante anomalías falla, sin corregir documentos.
2. Crea `email_present_unique`, único parcial para email de tipo string.
3. Solo después retira el índice antiguo equivalente de esa conexión DEV.
4. Crea índices aditivos en las cuatro colecciones nuevas.

No usa `syncIndexes`, no borra colecciones y no reescribe documentos. Es idempotente.
La primera ejecución real en DEV informó reemplazo del índice y **0 documentos
modificados**. El test reproduce un documento histórico real en MongoDB y comprueba
igualdad completa antes/después y mantenimiento de la unicidad de correo.

No hay migración automática para producción. Volver al código 7.0 no exige borrar
datos: se pueden conservar las colecciones y el índice parcial. Reinstalar el índice
antiguo solo sería posible tras revisar todos los documentos sin email; nunca se
borrarán compradores para hacerlo encajar. No hay script de reversión destructivo.

## Verificación y ejecución

Resultados medidos finales: [tests-7.1.json](docs/integracion/tests-7.1.json).
Backend: 43 registros unitarios, 33 del runner Mongo/aislamiento, 25 del runner
interno de reservas y 28 de credenciales/recuperación/verificación: 129 registros
aprobados, 0 fallos y 0 omitidos. Incluyen suites padre y subpruebas, no equivalen
a 129 escenarios comerciales independientes. La suite nueva aporta 24 subpruebas
y su contenedor. Angular: 83/83. Build aprobado con los mismos ocho avisos previos
de presupuesto CSS; no se aumentaron los límites ni se actualizaron dependencias.
Las pruebas usan MongoDB local real en directorios y puertos exclusivos, con
identidades, compradores y pruebas de proveedor **simulados**. No se accede a TikTok.

La suite nueva prueba: índices históricos, login heredado, credenciales locales
obligatorias, varias cuentas sin email, cambios de username, unicidad de Open ID,
Union ID y namespaces, altas concurrentes, ausencia de fusión por username,
evidencia insuficiente, escalamiento de roles, recuperación local bloqueada para
cuentas externas, emisores pendientes, aislamiento de LIVE y vendedor, asociación
y revocación auditadas, contradicciones entre tiendas, concurrencia de titularidad,
rollback ante fallos de auditoría, contactos por vendedor y revocación durante login.

Las pruebas anteriores de registro, recuperación, verificación, credenciales,
reservas, comprobantes, pedidos, vencimientos y entregas se mantienen. Los mocks de
tres pruebas HTTP se adaptan de `Sesion.exists` a `Sesion.findOne`, pues ahora se
necesita leer el método de autenticación de la sesión. No se elimina ningún caso.

Después de reiniciar los servicios con este código, la comprobación HTTP pasó
8/8 controles: login de cuatro cuentas, Cabina/productos/clientes/LIVE comercial,
reserva transaccional existente, aislamiento comprador/vendedor, pedido manual,
prevención de doble venta, exclusión de piezas reservadas en catálogo y rechazo
de acceso anónimo. Informe: [smoke-7.1.json](docs/integracion/smoke-7.1.json).
Los datos usados son ficticios y las solicitudes/pedidos de la prueba se limpian
mediante las API existentes. MongoDB y HTTP son reales locales; TikTok está apagado.

```powershell
npm run dev:start
npm run dev:status
npm run dev:smoke -- --increment=7.1
npm run dev:stop
```

Interfaz: http://127.0.0.1:4207. API loopback: puerto 3007. Credenciales ficticias
locales ya existentes: `.local/dev-access.json` (privado, no versionar ni compartir).
La etiqueta de instalación `MIO-DEV-7.0` se conserva como identificador del perfil
aislado, no como versión de funcionalidad. No utilizar `backend/server.js` en este worktree.

## Archivos y módulos cambiados

- `backend/src/models/users.js`, `sesion.js`: evolución compatible del usuario/sesión.
- `identidadExterna.js`, `emisorExterno.js`, `titularEmisor.js`, `auditoriaIdentidad.js`:
  modelos independientes, sin datos reales ni tokens.
- `backend/src/services/externalIdentityService.js`: contratos internos transaccionales.
- `sessionService.js`, `authService.js`, `authMiddleware.js`: emisor común y revocación.
- `recuperacionService.js`, `verificacionService.js`, `userRepository.js`: protección
  de cuentas exclusivamente externas frente a conversión o privilegios implícitos.
- `identityIndexes.js`, `scripts/dev/identity-indexes.cjs`: preparación explícita DEV.
- `backend/test/identidad-global-mongo.test.js`: suite nueva MongoDB aislada.
- `auth-permisos.test.js`, `indicadores.test.js`, `solicitudes-apartado.test.js`:
  adaptación de mocks al acceso de sesión.
- `frontend/src/app/services/auth.service.ts`: contrato tipado compatible sin UI nueva.
- `package.json`, `scripts/dev/test.cjs`: comandos y regresión sin omisiones.
- `scripts/dev/smoke.cjs`: opción de informe 7.1 para conservar el reporte de 7.0.
- Este documento, contratos, README y reporte agregado de pruebas.

## Límites y decisiones pendientes para 7.2

1. Elegir contrato de proveedor real: configuración de namespaces, validación OAuth,
   state, PKCE donde corresponda, secretos, sesiones de navegador y consentimiento.
   Este incremento no implementa OAuth ni Google.
2. Resolver una prueba autorizada de correspondencia Login Kit/Webcast: coincidencia
   de username, nickname, correo no verificado o WhatsApp no la resuelve.
3. Diseñar vinculación de cuentas locales existentes con reautenticación reciente,
   cuenta mixta y revinculación/corrección tras revocación. Hoy se rechazan; no hay fusión.
4. Aprobar requisitos legales y política de verificación para operaciones sensibles
   sin correo; no marcar aceptación ni email como verificados por conveniencia.
5. Retención de emisores sin cuenta, auditoría e historial de usernames. No se
   capturan espectadores pasivos; la retención y eliminación comercial deberán
   acordarse antes de incorporar datos reales. La auditoría es transaccional, no
   un registro criptográficamente inalterable ni una configuración de permisos Mongo.
6. El identificador de un emisor debe ser estable y acompañado de su namespace.
   Si el conector no lo proporciona, no sustituirlo por username.
7. El futuro verificador debe consumir evidencia temporal de un solo uso y vincularla
   al comprador autenticado, vendedor, emisor y contexto; no basta `verified: true`.
   No hay verificador manual o de desafíos listo para producción en esta entrega.
8. Las reservas para personas sin cuenta se incorporarán en 7.3 mediante referencia
   al emisor; el modelo actual de solicitud no se hace nullable en 7.1.
9. Historial de usernames embebido: si crece mucho, trasladarlo a una colección de
   historial con paginación, después de aprobar retención. Nunca usarlo para reclamos.
10. Continúa el bloqueo comercial del conector no oficial por licencia/condiciones.
    No se añadió esa dependencia ni se habilitó captura real.

MIO original, ambas POC y producción quedan fuera de este incremento. La revisión
de esta rama precede cualquier fusión con la rama central. No comienza 7.2.
