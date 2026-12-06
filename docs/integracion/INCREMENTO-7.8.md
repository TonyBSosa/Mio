# Incremento 7.8: cuentas multirrol y vinculación TikTok

Fecha: 02/12/2026, America/Tegucigalpa. Base develop: 47ffb0d.
Commit aprobado: 6569a8a de codex/7.8-multirrol-tiktok. Integración y publicación
de develop autorizadas explícitamente; despliegue y cambios en main no autorizados.

## Identidad y compatibilidad

El identificador permanente continúa siendo User._id. Se añaden roles opcionales y
activeRole por sesión. Los documentos y sesiones históricos funcionan sin migración:
ausencia de roles hereda rol; ausencia de activeRole utiliza el rol histórico.
No se cambian propietarios ni referencias comerciales. Los filtros de capacidad
persistente incluyen vendedores que iniciaron como compradores y viceversa. Los
servicios comerciales siguen comprobando el rol activo y el propietario exacto.
Administración reemplaza roles al cambiar rol e invalida sesiones por credentialVersion.

POST /api/auth/role solo permite cliente/vendedor. Habilitar otra capacidad requiere
confirmar=true y contraseña local vigente; cuentas externas requieren OAuth reciente,
identityRevision vigente y authenticatedAt de menos de cinco minutos. Sesiones externas
anteriores sin ese campo deben volver a iniciar sesión. No se crea contraseña local
para cuentas externas ni se ofrece admin por autoservicio. User y Sesion se bloquean
mediante escritura dentro de transacción: un logout, baja o cambio de credenciales no
puede dejar una habilitación parcial. Alternar capacidades autorizadas afecta solo
esa sesión; se conserva el token y el ID interno.

## Vinculación

La nueva ruta /cuenta contiene controles funcionales, etiquetas accesibles, estados
de error y consentimiento explícito; usa el sistema existente sin CSS ni rediseño.

1. Iniciar sesión local por correo. link/begin exige Bearer, Origin exacto,
   contraseña vigente y autorizar=true. El destino procede exclusivamente de la sesión.
2. OAuth reutiliza Login Kit, state/cookie, TTL y verificación de sujeto del proveedor.
   Se mantiene separado el propósito login del propósito vinculación. El callback
   prepara el claim verificado; todavía no escribe ni cambia titularidad.
3. link/complete exige secreto iniciador, prueba del popup, mismo usuario y misma
   sesión. Consume el flujo una sola vez. En transacción revalida versión de
   credenciales, estado, verificación y sesión local antes de auditar/escribir.
4. Los índices únicos de proveedor/namespace/openId y Union ID evitan dos titulares.
   Conflictos y revocaciones rechazan la operación. Username es metadato; nunca se
   usa para encontrar o fusionar cuentas. Un error revierte vínculo y auditoría.

Vincular devuelve linked=true y no sustituye la sesión local. Login TikTok posterior
resuelve la misma cuenta interna. No se modifica la titularidad Webcast ni se acredita
un comentario por haber hecho OAuth. No se consumen proveedores reales ni túneles.

## Pruebas

- Identidad Mongo real aislada: 40 registros con cero omisiones. Diez casos 7.8:
  roles por sesión, consentimiento y contraseña; OAuth reciente; rollback al vencer
  sesión y revocación administrativa; identidad/historial preservados; conflictos de
  username/sujeto/Union ID/revocación; concurrencia de dos titulares; logout/baja/clave/
  verificación; autenticación local y consentimiento HTTP; aislamiento por rol y
  propietario HTTP; rollback de auditoría. Proveedores exclusivamente simulados.
- OAuth dirigido: seis casos, incluyendo mismo actor/sesión, propósito, ambos secretos,
  replay y expiración. Autorización HTTP histórica también aprobada.
- Angular dirigido: cinco casos TikTok y cuatro de cuenta (identidad/token preservados,
  consentimiento, errores, borrado de contraseña y estado OAuth apagado).
- npm run dev:test final: 61 unitarios Node + 48 registros transaccionales + 113
  registros de reservas internos + 28 credenciales = 250 registros Node; 128 Angular.
  Cero fallos/omisiones locales y build correcto; ocho avisos CSS existentes.
- Smoke general 8/8 y vitrina 13/13 con Mongo/HTTP locales y perfil SIMULATED.
  Captura externa y OAuth reales permanecieron apagados. Reportes propios 7.8;
  los reportes históricos que reescribe el runner se restauraron.

## Operación, riesgos y pendientes

Cambios aditivos sin modificación de dependencias, índices, workflows, main ni
producción. Se reutilizaron dependencias existentes por enlaces locales ignorados.
MongoDB requiere las transacciones y los índices de identidad ya usados desde 7.6.
No hay fusión automática de cuentas duplicadas históricas ni liberación de sujetos
revocados: un procedimiento futuro debe conservar ambos historiales y acreditar
propiedad independiente. No se realizó OAuth real end-to-end; requiere autorización
Sandbox específica. La integración a develop fue aprobada y ejecutada por fast-forward.

Graphify y rg verificaron dependencias contra código; índice AST local ignorado.
Métricas de tokens/cache, llamadas, archivos abiertos y localización: N/D.

## Integración aprobada en develop — 02/12/2026

De 47ffb0d a 6569a8a por fast-forward; el árbol funcional integrado coincide exactamente
con el aprobado. Sin conflictos ni cambios de implementación, dependencias o workflows.
Regresión final ejecutada en el worktree de develop: 250 registros Node y 128 Angular,
cero fallos y cero omisiones locales; build correcto con ocho avisos CSS heredados.
Smoke de vitrina: 13/13, proveedor SIMULATED, Mongo y HTTP locales aislados.
Evidencia: tests-integracion-7.8.json y smoke-vitrina-integracion-7.8.json en este directorio.
Se restauraron reportes históricos del runner; las evidencias originales 7.8 se conservan.

DEV detenido y perfil de demo retirado; captura real de comentarios y OAuth reales
apagados. Publicación exclusivamente en develop. El workflow Pruebas MIO del SHA
publicado valida pruebas/build y conserva artefacto; no despliega. Resultado de GitHub
Actions comprobado al cerrar la entrega y enlazado en el informe de integración.

Pendientes expresos, sin iniciar: validación OAuth real end-to-end con autorización
Sandbox específica y resolución segura de duplicados históricos mediante un procedimiento
que acredite titularidad independiente y preserve ambos historiales. No hay fusión o
reasignación automática de sujetos ajenos/revocados. Main y producción permanecen intactos.
