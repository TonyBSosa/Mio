# Contratos internos de identidad — 7.1

Estos contratos preparan adaptadores posteriores. No describen endpoints públicos.
Ninguna ruta instancia `createIdentityService` en 7.1. Su configuración por defecto
rechaza operaciones con 503. No hay autenticación simulada en el servidor DEV.

## Identificadores

| Concepto | Identificador | Autoridad |
|---|---|---|
| Cuenta global | `usuarios._id` | MIO, permanente |
| Identidad de acceso | proveedor + namespace aplicación + Open ID | Proveedor verificado |
| Unión entre apps | proveedor + namespace desarrollador + Union ID | Proveedor; no fusiona automáticamente |
| Sujeto LIVE | plataforma + namespace emisor + ID externo | Conector; requiere prueba independiente para vincular |
| Observación comercial | `emisores_externos._id`, vendedor, LIVE opcional | MIO |
| Contacto por tienda | vendedor + usuario global | MIO; índice actual de `clientes` |

Username y nickname son atributos. Ni una coincidencia actual ni un historial
permiten devolver reservas candidatas o asociarlas a una cuenta.

## Adaptador de acceso

`authenticate(assertion)` entrega una credencial opaca al adaptador interno
`verifyLoginAssertion`. Solo un adaptador futuro del servidor podrá validar el
proveedor y producir este resultado, nunca un body HTTP:

```text
proveedor, namespace, openId
unionId? + unionNamespace? (ambos o ninguno)
username?, nombre?
evidence: {method: provider_verified, reference: UUID interno, verifiedAt: fecha}
```

La referencia de evidencia es un identificador de auditoría, no un access token,
authorization code, JWT ni texto de desafío. No se guardan secretos en estos modelos.
La evidencia debe ser reciente (máximo cinco minutos). El adaptador es responsable
de verificar autenticidad, audiencia, app, vigencia y protección contra replay antes
de devolver claims. Esta validación de proveedor no está implementada en 7.1.

Reglas:

- Primer acceso: crear cuenta global externa cliente + identidad + auditoría en
  una transacción. No usar email ni usernames para localizar otra cuenta.
- Mismo sujeto: devolver misma cuenta y actualizar username/historial con evidencia.
- Sujeto duplicado o unión contradictoria: conflicto 409; no reasignar ni fusionar.
- Identidad revocada: 403; conserva reserva de su identificador.
- Cuenta no vigente: 403. Cambiar nombre de usuario no cambia usuarioId ni relaciones.
- `usuarioId` o `rol` como instrucciones de alta: 403.
- Resultado: usuario público MIO y token en formato plano, compatible con login local.
- Sesión: `sesiones` actual, credentialVersion y expiración existentes; se añade
  referencia/revisión de identidad para revocación independiente.

`revokeIdentity(identityId, actorId)` solo permite al dueño autenticado revocar su
identidad. No transfiere propiedad, no borra cuenta, reservas ni contactos.

## Emisor sin cuenta y contrato comercial para 7.3

`observePurchaseSender(data, actorId)` debe llamarse **solo después de detectar
una solicitud comercial**, nunca para registrar todos los espectadores/comentarios.
El `actorId` vendrá de la autenticación de MIO; `data` contiene únicamente plataforma,
namespace, ID externo estable, username observado y LIVE opcional. La observación
usa el reloj del backend y no crea usuario MIO ni cliente automáticamente.

El futuro incremento 7.3 podrá referenciar:

```text
buyerReference = { kind: mio_user, usuarioId }
              | { kind: external_sender, emisorId, vendedorId }
```

El backend deberá comprobar propiedad del emisor y vendedor, origen del evento y
deduplicación. Esta unión es un contrato, no un cambio en `solicitudApartado` ahora.
Un `external_sender` no autentica a un usuario y no autoriza leer reservas.

`getSender(senderId, actorId)` limita lectura al vendedor activo dueño del contexto.
`linkSender(senderId, actorId, assertion)` verifica ese ámbito antes de procesar
evidencia. `verifySenderLink` debe devolver, tras verificación real:

```text
senderId, vendedorId, usuarioId (de una sesión MIO auténtica)
plataforma, namespace, externalId
evidence: { method: verified_challenge | manual_verified,
            reference: UUID interno de evidencia, verifiedAt }
```

La coincidencia exacta de todos los campos de contexto es obligatoria. El comprador
debe existir y estar activo. La guardia global impide contradicciones entre tiendas.
No se crea una ruta que permita enviar ese objeto para autodeclararse verificado.
Los tests usan adaptadores inyectados; no validan desafíos ni asistencia manual reales.

Una asociación exige una transacción con guardia global y auditoría. No transfiere
pedidos ni altera reservas. `revokeSender` permite al vendedor revocar su propia
observación, audita y conserva la titularidad global; no afecta observaciones ajenas.

## Lecturas y auditoría

Nunca exponer al vendedor las identidades OAuth, historial global, datos de otra
tienda ni candidatos de reserva por username. En nuevas APIs se usarán DTOs por
recurso. Las serializaciones del modelo ocultan Open ID, Union ID, ID externo,
historial de usernames de acceso y evidencia; no sustituyen autorización ni DTOs.

Auditoría almacena acción, entidad, comprador, actor/vendedor cuando corresponda,
método, referencia opaca de evidencia y fecha. Los errores devuelven códigos genéricos,
sin incluir los valores que colisionaron. No hay endpoints de auditoría en 7.1.

## Condiciones previas a habilitar un proveedor

- Aprobación del incremento posterior y contratos HTTP con CSRF/origin/transportes.
- Adaptadores oficiales y configuración de namespaces por servidor.
- Política de cuenta mixta, consentimiento, vinculación y corrección sin apropiación.
- Prueba de identidad emisor/comprador autorizada, sin asumir puente Open ID/Webcast.
- Feature flags y límites por entorno, sin reutilizar verificadores de tests.
- Aprobación de retención y acceso a auditoría; pruebas contra replay y sesiones reales.

Los seis flags de 7.0 siguen apagados. No se implementan carrito, OAuth real,
conector LIVE, migración de reservas ni nuevas políticas de inventario.
