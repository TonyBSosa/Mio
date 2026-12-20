# M10-C9 — publicación de rama e integración preparada

C8 aprobado por el responsable. C9 autoriza revisar/crear commits, publicar
codex/m10-cierre y comprobar CI. La integración se prepara mediante PR borrador
a develop. **No se autoriza todavía merge o despliegue productivo**: se solicitará
aprobación del SHA y servicios concretos tras completar la preparación.

## Revisión y commits

La revisión inicial verificó los 89 archivos del manifiesto C8 y el hash del HTML
aprobado. Sin cambios nuevos de producto, modelos, dependencias o arquitectura.
Los patrones de credenciales revisados no dieron hallazgos; .local, perfiles,
herramientas, bases, logs e índices no se agregan al índice Git.
[Comprobaciones del cierre documental](integracion/m10-c9-preparacion.json).

| Commit | Contenido y decisión |
| --- | --- |
| 6bd36652a1be3b4edf5e038b1d0512fbd8a8ebb9 | Corrección confirmada de bitácora y pruebas. Se acepta la guarda ODM y el cierre administrativo CAS; no se afirma protección frente al operador Mongo. |
| 34a5cb2f05fc67e5675caf7b358b39727d42a584 | Exportador, guardas de pruebas, smokes/simulacro y HTML aprobado intacto. Se conserva el modelo; se rechaza crear colecciones por cuota. |

Ambos son commits reales creados con asistencia de Codex y revisión de la candidata
aprobada; no se fabrica actividad académica. Los commits documentales siguientes
conservan manual/evidencias/decisiones y registran resultados de publicación.

La regresión completa C8 permanece válida para el código revisado: 185 unitarias,
94 wrappers Mongo, 167 internas de reservas, 28 credenciales y 272 Angular,
sin fallos/omisiones; build con 11 avisos CSS. C9 no cambia ese código.

Rama publicada sin force push. [PR #32](https://github.com/TonyBSosa/Mio/pull/32)
borrador, base develop, sin conflictos observados. CI del SHA
2d2c3bbc3c8a2cfb97989844f771995c85d4a6a2 aprobado tanto en
[push](https://github.com/TonyBSosa/Mio/actions/runs/50564985765) como en
[PR](https://github.com/TonyBSosa/Mio/actions/runs/50565049409): backend 227 casos,
203 aprobados, 24 omitidos y cero fallos; Angular 272/272 en 39 archivos;
build correcto con 11 avisos CSS. El backend genérico sin entorno Mongo no acredita
los wrappers locales. [Evidencia CI](integracion/m10-c9-ci.json).

El HTML descargado del artefacto Linux de CI conserva exactamente el SHA256
aprobado. El commit documental final se consulta con git log -1; sus checks deben
estar aprobados antes de integrar. develop no tiene protección de rama configurada
según GitHub; no se modificó esa política. No hay etiqueta/release semana-10 nueva.

El cierre documental ebd5b4a58ce05f7f2b251320e85b386911cf992a también tiene
[push CI](https://github.com/TonyBSosa/Mio/actions/runs/50566005236) y
[PR CI](https://github.com/TonyBSosa/Mio/actions/runs/50566006906) aprobados.
Solo modifica documentación/evidencias frente a 2d2c3bb. Live 35f0981 es ancestro
de develop 1602ee7: entre ambos solo hay tres commits documentales. Frente a Live,
los cambios de modelos de la candidata son únicamente las guardas de auditoría;
sin cambios de configuración ni lockfiles, sin migración de datos.

## Baseline real de Render, solo lectura

[Evidencia](integracion/m10-c9-render-baseline.json). Panel autenticado existente,
sin copiar credenciales ni cambiar configuración. Se comprobó visualmente Auto-Deploy
Off y PR Previews Off en los dos servicios antes del push.

| Servicio | ID | Versión Live y rollback observado |
| --- | --- | --- |
| mio-api | srv-dbjbr1p42hec73cilof0 | 35f09815024813f3751e42f029e28e7304692140; deploy dep-dcftqr8m7kps73fjnf1g |
| mio-web | srv-dbjc29fb9u1s73djso60 | 35f09815024813f3751e42f029e28e7304692140; deploy dep-dcftr8nf3r2c73a33qu0 |

Ambos siguen develop. API: backend/, npm ci y npm start, salud /api/salud.
Frontend: frontend/, npm ci && npm run build:deploy, publicación dist/mio/browser.
El menú de frontend ofrece desplegar un commit específico; no se ejecutó ninguna
opción. Se volverá a comprobar el baseline inmediatamente antes de un despliegue.

Se leyeron únicamente tres banderas no secretas: COMMERCE_ENABLED=true,
COMMERCIAL_RESERVATION_EMAIL_ENABLED=true y MIO_BETA_PROFILE=render-sandbox.
Se ocultaron de nuevo sin guardar cambios. No se leyeron credenciales o URIs.
La configuración vigente admite comercio activo; no sustituirla por plantillas
históricas que lo apagaban. Estos valores no prueban entrega real de correo.

## Integración y despliegue pendientes de aprobación

Se solicita autorización conjunta para integrar únicamente PR #32 en develop y
desplegar esa versión en los dos servicios existentes. No se ejecuta esa aprobación
por anticipado. La rama de Render permanece develop; Auto-Deploy y PR Previews Off.
main, deploy hooks y configuración de proveedores quedan fuera de esta operación.

Secuencia concreta después de la aprobación:

1. Confirmar HEAD remoto/local de codex/m10-cierre, CI del commit final, base develop
   sin cambios y ausencia de conflictos. Si la base avanzó, detenerse para revisar
   los cambios; no incorporar trabajo ajeno por inferencia. Conservar PR y SHA
   aprobados como referencias, sin una etiqueta académica inventada.
2. Marcar el PR listo e integrarlo en develop conservando los commits revisados.
   Registrar el SHA resultante, comprobar que su árbol coincide con el de la candidata
   y esperar su CI aprobado. No integrar main ni ramas antiguas.
3. Reconfirmar en Render los dos Live/IDs de rollback, acceso al artefacto y banderas
   vigentes. Si difieren del baseline, detenerse y revisar antes de publicar.
4. Despliegue manual del SHA integrado exacto en mio-api; esperar Live, salud 2xx y
   arranque sin errores de configuración/índices. Después desplegar el mismo SHA
   en mio-web y comprobar HTML, shell/login y conexión con API. Conservar builds,
   variables, datos, almacenamiento, flags y Auto-Deploy Off. No hay migraciones.
5. Registrar deploy IDs/SHA, fechas y resultados reales; ejecutar las comprobaciones
   posteriores de abajo solo con cuentas y datos ficticios. Un bloqueo se conserva
   como pendiente; no se relajan permisos para completar la evaluación.

C5 añade protección de auditoría al backend; C8 añade el HTML estático al frontend.
No subir el build QA local: Render construye con su configuración existente.

Rollback preparado, no ejecutado: detener la secuencia ante build/salud fallidos,
pérdida de sesión/aislamiento, error nuevo de API o HTML con hash distinto.
Si falla solo el frontend, volver únicamente mio-web al deploy
dep-dcftr8nf3r2c73a33qu0 / SHA 35f09815024813f3751e42f029e28e7304692140.
Si falla la API, no publicar el frontend; recuperar mio-api desde
dep-dcftqr8m7kps73fjnf1g / el mismo SHA 35f0981. Si ambos ya cambiaron, devolver
primero web y después API al par anterior. La reversión de API retira la guarda ODM
C5: registrarlo como regresión de protección y revisar antes de continuar operaciones.
No revertir API por un defecto exclusivamente estático.

Tras revertir, comprobar salud, login/guardas y shell/PWA con sesiones ficticias;
registrar IDs y versión realmente servida. El HTML puede desaparecer con la versión
anterior: una respuesta SPA 200 no acredita la presentación. Revisar actualización
del worker sin borrar datos del usuario. No restaurar/borrar bases, comprobantes,
auditorías, identidades o reservas; rollback de código no es recuperación de datos.
El mecanismo de vuelta al artefacto/SHA se reconfirma antes de ejecutar; no se afirma
que el rollback se haya ensayado en producción. [Plan C8](M10-C8-DESPLIEGUE-ROLLBACK.md).

Según la [política oficial de Render](https://render.com/docs/rollbacks), el rollback
requiere un despliegue anterior elegible y un artefacto retenido. En un servicio web
Free, un artefacto expira a los siete días salvo que siga Live: no asumir que un
Live antiguo conservará elegibilidad tras reemplazarlo. Comprobar disponibilidad
de la vuelta antes de publicar y justo después de cada despliegue. Si no está
retenido, la alternativa es Manual Deploy > Deploy a specific commit con el SHA
35f09815024813f3751e42f029e28e7304692140, conservando la configuración vigente;
requiere reconstrucción, no es reversión instantánea. No actualizar dependencias
para reconstruirlo. Render reutiliza variables/archivos de entorno del deploy en
un rollback nativo, por lo que también se reconfirma compatibilidad con el baseline
sin copiar secretos. El rollback no recupera datos ni cambia las reglas actuales
de redirects/headers de un sitio estático.

## Ejecución posterior, condicionada

Solo después de autorización y despliegue se verificará el HTML público y se
prepararán tres cuentas demo con datos ficticios. No reutilizar cuentas privadas
ni elevar un comprador/vendedor a admin. Aplicar mecanismos existentes y registrar
credenciales solo por canal privado, no en Git o evidencias.

Las tres cuentas corresponden a administrador, vendedor y comprador. Respetar la
allowlist del perfil render-sandbox y los mecanismos de alta existentes; no leer
contraseñas de otras cuentas ni modificar allowlists por inferencia. Si faltan
direcciones autorizadas o una bandeja para avisos, registrar el bloqueo y solicitar
el dato concreto. Correos ficticios sin bandeja no acreditan recepción de SMTP.

Se comprobarán los seis flujos y permisos, archivos privados, reportes y avisos
que permitan las guardas del entorno. No habilitar comercio o experimentos por
inferencia para completar el evaluador. Un recorrido bloqueado se documenta pendiente;
no se declara cumplido. El registro de pago en MIO no ejecuta una transferencia.

Cuatro URLs para la comprobación posterior:

1. Inicio: https://mio-web.onrender.com/bienvenida
2. Login: https://mio-web.onrender.com/login
3. Ruta privada: https://mio-web.onrender.com/dashboard
4. Salud JSON 2xx: https://mio-api-ahq2.onrender.com/api/salud

Presentación adicional: https://mio-web.onrender.com/presentacion-mio.html, con
comparación al SHA256 aprobado, no solo respuesta 200/fallback SPA.
Estas comprobaciones productivas no se han ejecutado en esta etapa.

Se mantienen mínimo 20 **NO ACREDITADO**, PWA física y demás brechas de la
[matriz](M10-MATRIZ-CUMPLIMIENTO.md). Datos DEV/C8 no se reclasifican como producción.
Consumo de entrada/salida/cache, llamadas, archivos y localización: N/D.
