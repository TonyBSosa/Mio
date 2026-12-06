# Desactivación temporal de roles — versión comercial

Fecha: 03/12/2026 (America/Tegucigalpa). Checkout existente mio-saneamiento/MIO,
rama develop, base da072dc. Commit y publicación en origin/develop autorizados;
main y producción quedan excluidos. También se autorizaron los tres commits previos
a44f46d, b7b9885 y da072dc. Sin nuevas ramas ni cambios adicionales de implementación.

## Comprobación previa de cuentas multirrol

Consulta de solo lectura sobre MongoDB DEV local, base mio_pruebas_integracion7,
validando réplica, directorio de datos y marca de propiedad con las guardas existentes.
Colecciones usuarios y sesiones: **6 cuentas, ninguna multirrol**, una sesión vigente
sin activeRole (usa rol histórico). No se consultó producción.

En 7.8, User.rol conserva el rol histórico; roles contiene capacidades y
Sesion.activeRole selecciona una por sesión. El login local crea una sesión sin
activeRole y devuelve el rol histórico; el middleware exige que ese rol esté autorizado.
Si existieran capacidades de comprador y vendedor en una cuenta, quitar el cambio
impediría alcanzar el otro espacio después de volver a iniciar sesión. En DEV no hay
cuentas en esa situación: no hace falta migrar ni elegir un rol automáticamente.
Antes de aplicar esta decisión a otra base, repetir esta comprobación; si aparecen
cuentas multirrol, detener la desactivación allí y resolver la política de acceso
con producto. Este trabajo no autoriza modificar ni consultar producción.

## Cambios mínimos reversibles

- Único flag nuevo: ACCOUNT_ROLE_SWITCHING_ENABLED=false. Ausente o inválido también
  deshabilita. Los flags existentes son experimentales y no controlaban roles.
- accountService.switchRole rechaza con HTTP 403 habilitación y alternancia antes
  de leer/escribir capacidades o sesiones. La ruta conserva autenticación y límites.
- GET /api/auth/role-policy expone solo enabled, con Cache-Control: no-store.
- La navegación oculta los tres accesos a /cuenta, incluidos «Roles y TikTok».
  La URL directa redirige a dashboard, cliente/inicio o admin/usuarios según el rol.
  La pantalla existente y sus acciones quedan protegidas; una consulta fallida de
  política mantiene los accesos ocultos.
- Se conserva el registro independiente, la emisión de sesiones, el rol histórico,
  las capacidades y permisos, los propietarios, relaciones y vínculos TikTok.
  No se modifican modelos, índices ni datos mediante migraciones.
- La arquitectura 7.8 y sus pruebas permanecen: la suite de compatibilidad habilita
  el flag expresamente solo durante sus casos y restaura el entorno al terminar.
- Captura real, OAuth real, carrito y demás restricciones experimentales intactos.

Reactivación futura: configurar ACCOUNT_ROLE_SWITCHING_ENABLED=true en el entorno
backend autorizado, reiniciar la API y recargar el frontend. No requiere recompilar
Angular, cambiar datos ni activar flags experimentales. Esta instrucción no autoriza
reactivación, despliegue ni cambios en otro entorno.

## Pruebas y límites

- Backend dirigido: 3/3. Configuración, rechazo HTTP/servicio sin escrituras,
  sesión histórica y registros/login comprador-vendedor sin capacidades inyectadas.
- Angular dirigido: 11/11. Pantalla, ausencia de acciones, retorno a cada espacio,
  fallo cerrado y reactivación. La regresión añade comprobación de los tres enlaces.
- Regresión dev:test: suites Node, MongoDB real desechable, Angular y build aprobadas.
  El grupo unitario se repitió tras añadir el caso de registro; resultados finales
  en tests-roles-comercial.json. Sin fallos ni omisiones. Build: 11 avisos de tamaño
  (presupuesto inicial y CSS); no se cambiaron estilos ni dependencias.
- API DEV real: política enabled=false, login comprador/vendedor y POST /auth/role
  devuelven los roles correctos y 403 respectivamente; /auth/me permanece igual.
- Smoke comercial: 8/8, MongoDB/HTTP locales y proveedores simulados. Primer intento
  detenido por fixture sin LIVE activo; segundo aprobado con LIVE sintético nuevo,
  finalizado al terminar. No se reinicializó la base ni se alteró un LIVE previo.
  El smoke crea/cancela una reserva y crea/elimina un pedido de prueba por la API;
  su historial DEV se conserva. No se activó demo ni funciones experimentales.
- Cuentas: mismo resumen criptográfico antes/después de IDs, roles, estado, modo de
  autenticación y documentos de identidades externas; 6 cuentas y 0 multirrol.
  No se alteraron identidades ni vínculos. Ver cuentas-roles-comercial.json.
- Los reportes históricos sobrescritos por los runners fueron restaurados.
  DEV queda activo en http://127.0.0.1:4207 con flags experimentales apagados.

## Aceptación manual confirmada por el usuario (7 comprobaciones)

1. En http://127.0.0.1:4207/register-vendedor registrar correo DEV nuevo, aceptar
   documentos legales, verificar con el buzón simulado (npm run dev:mailbox) e iniciar
   sesión. Debe abrir /dashboard con acceso a su tienda.
2. Repetir desde /register-cliente con otro correo DEV. Debe abrir /cliente/inicio.
3. Cerrar y volver a iniciar sesión en ambas cuentas; visitar sus rutas y comprobar
   que cada una mantiene su espacio y que las rutas del otro rol siguen restringidas.
4. Revisar navegación de escritorio y móvil: sin «Roles y TikTok» ni cambio de modo.
   Escribir /cuenta directamente: debe volver al espacio del rol actual.
5. Con token vigente, enviar POST http://127.0.0.1:3007/api/auth/role con
   Authorization: Bearer <token>, Content-Type: application/json y cuerpo
   {"rol":"cliente","confirmar":true,"password":"<contraseña vigente>"} desde vendedor;
   repetir como comprador solicitando vendedor. Esperado: 403 y mismo /auth/me.
6. Ingresar con cuentas DEV anteriores: comprobar catálogo, clientes, pedidos,
   compras e historial según su rol. No deben cambiar IDs, capacidades ni vínculos.
7. Crear cliente/producto/pedido y comprobar reserva, inventario, pago registrado y
   catálogo con fixtures DEV. El carrito y las funciones experimentales conservan
   sus restricciones; no activarlas para esta aceptación.

El usuario confirmó la validación manual satisfactoria el 03/12/2026.
OAuth real y producción quedan fuera de esta validación.
Métricas de IA/cache y tiempo de localización: N/D.

## Cierre de reversibilidad autorizado

Ciclo apagado -> habilitado -> apagado aprobado con MongoDB y HTTP reales en una
instancia desechable del wrapper de identidad; 41 registros aprobados, 0 fallos y
0 omisiones. Con el flag ausente se rechazó habilitar un rol sin escribir datos;
con true se habilitó el rol y se alternó conservando el mismo usuario/token;
al retirar el flag volvieron los 403, sin eliminar capacidades, cambiar el rol
histórico ni alterar la sesión. La suite 7.8 también siguió aprobada.

Pruebas existentes del bloqueo: 3/3. Angular: 11/11, incluyendo transición
false -> true -> false, controles, rutas y reactivación. No se cambió código
para esta comprobación. Evidencia agregada en tests-roles-comercial.json.
El flag de DEV permanece ausente (default false); /api/auth/role-policy devuelve
200 con enabled=false. Ambos .env.example mantienen false y todos los flags
experimentales continúan apagados. Log de la comprobación aislada, no versionado:
.local/reversibilidad-roles.log. Publicación y GitHub Actions se verifican sobre
el commit resultante; no se modifica el workflow ni se realiza despliegue.
