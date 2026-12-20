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

| Commit | Contenido y decisión |
| --- | --- |
| 6bd36652a1be3b4edf5e038b1d0512fbd8a8ebb9 | Corrección confirmada de bitácora y pruebas. Se acepta la guarda ODM y el cierre administrativo CAS; no se afirma protección frente al operador Mongo. |
| 34a5cb2f05fc67e5675caf7b358b39727d42a584 | Exportador, guardas de pruebas, smokes/simulacro y HTML aprobado intacto. Se conserva el modelo; se rechaza crear colecciones por cuota. |

Ambos son commits reales creados con asistencia de Codex y revisión de la candidata
aprobada; no se fabrica actividad académica. Los commits documentales siguientes
conservan manual/evidencias/decisiones y registran resultados de publicación.

La regresión completa C8 permanece válida para el código revisado: 185 unitarias,
94 wrappers Mongo, 167 internas de reservas, 28 credenciales y 272 Angular,
sin fallos/omisiones; build con 11 avisos CSS. C9 no cambia ese código. CI remoto
debe comprobarse por SHA y su alcance; un job genérico con Mongo omitido no acredita
otra regresión completa contra bases reales.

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

## Integración y despliegue pendientes de aprobación

Se publicará exclusivamente la rama autorizada y se preparará PR borrador a develop,
sin tocar main. Se fijarán enlaces de PR, commits y CI reales en la evidencia C9.
No se cambiará la rama de Render, se habilitará auto-deploy ni se usará un deploy hook.

La propuesta es desplegar el SHA revisado primero en mio-api y después en mio-web,
con las configuraciones vigentes, sin migración, cambio de bases o flags. C5 añade
protección de auditoría al backend; C8 añade el HTML estático al frontend. La decisión
concreta de integración/deploy se solicita por separado, no se infiere del push.

Rollback: detener publicación, volver al artefacto Live registrado de cada servicio
afectado, sin restaurar/borrar datos o modificar identidades/reservas. Revertir la
API también retiraría la guarda ODM C5 y requiere revisar esa consecuencia. Ver
[plan previo](M10-C8-DESPLIEGUE-ROLLBACK.md).

## Ejecución posterior, condicionada

Solo después de autorización y despliegue se verificará el HTML público y se
prepararán tres cuentas demo con datos ficticios. No reutilizar cuentas privadas
ni elevar un comprador/vendedor a admin. Aplicar mecanismos existentes y registrar
credenciales solo por canal privado, no en Git o evidencias.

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
