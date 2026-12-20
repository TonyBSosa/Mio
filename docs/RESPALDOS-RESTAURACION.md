# Respaldos y restauración — operación y evidencia M10

Actualizado en M10-C6, 19/12/2026. Se separa el mecanismo programado de las
herramientas de simulacro DEV. No ejecutar contra producción o paquetes reales
sin un procedimiento concreto y autorización. No copiar claves/configuraciones al
repositorio, chat, Angular, capturas o argumentos de una URL.

## Mecanismos existentes

| Mecanismo | Alcance | Restauración acreditada |
| --- | --- | --- |
| `scripts/dev/backup.cjs`, formato 1 | Fuentes/destinos sintéticos guardados, loopback, copias y archivos privados fuera de Git | C5: 33 documentos, 70 índices, tres archivos y 12 comprobaciones API. |
| `scripts/backup/real.cjs`, formato 2 | Mongo + objetos privados, manifest cifrado, archivos por bloques y copia local gestionada después por Drive Desktop | C6: paquete sintético producido por real.run, dump/restore reales y archivo recuperado en DEV. No paquete real ni sincronización remota. |

El ejecutor programado ofrece `run`, `verify` y `probe`; **no ofrece un comando
operativo de restauración**. No cambiar su configuración para apuntarlo a una DB DEV
ni reutilizar el restaurador formato 1 con un paquete formato 2.

## Qué se comprobó en C6

`scripts/dev/backup-v2-drill.cjs` es un harness de ensayo sin argumentos. Valida
el worktree/perfil propio y usa exclusivamente las herramientas portables 100.20.1
ya autorizadas bajo `.local`. Sanea variables, comprueba puerto libre y crea una
réplica Mongo loopback en `127.0.0.1:27189` con dbPath aleatorio y privado fuera de Git.
Antes de operar comprueba dbPath, bindIp y replica set; no acepta URI, paquete,
clave o destino proporcionados por el usuario.

El namespace fuente se llama `mio_staging` **solo dentro de esa réplica desechable**,
para reproducir exactamente la etiqueta/namespace del formato programado. No es
Atlas ni el staging real. El destino es nuevo, aleatorio y se llama
`mio_pruebas_m10_v2_restore_*`; no utiliza `--drop`. Todos sus datos son sintéticos.

Se reutilizó `real.run` con el cliente Mongo propietario y un adaptador Storage
privado simulado, sin configurar proveedores reales. `real.dump` ejecutó mongodump
real; el empaquetador generó el formato 2 original, incluyendo manifest/snapshot y
una imagen WebP. Una copia independiente se verificó por completo antes de escribir
el destino. El harness lee los bloques con la función de apertura existente,
comprueba bytes/hash y suministra el archivo recuperado a mongorestore con remapeo
del namespace al destino desechable. No modifica la implementación del formato.

Resultado [m10-c6-restauracion-formato2.json](integracion/m10-c6-restauracion-formato2.json):

- 22 colecciones de los modelos existentes y una sonda técnica BSON: 23 en el
  simulacro, **no 23 entidades de negocio**.
- Siete documentos y 70 índices idénticos al snapshot; índice único efectivo.
- Tipos BSON y hashes conservados, referencias de tienda y total sintético de 125.
- Una imagen privada restaurada con bytes iguales.
- Paquete dañado y clave incorrecta rechazados antes de escribir el destino.
- Segundo intento sobre destino no vacío rechazado; réplica detenida al terminar.

El primer ensayo se detuvo al guardar la imagen porque el fixture no añadía el
prefijo `private/` que exige safeAsset. Se corrigió la ruta del harness y se repitió
todo el simulacro, sin relajar la guarda o cambiar el formato. El resultado final
aprobado no oculta ese ajuste de preparación.

## Repetir el simulacro

Con el perfil DEV propio y las herramientas portables previamente autorizadas:

```powershell
npm run dev:backup:drill:v2
```

No requiere iniciar la aplicación o el DEV habitual. Solo un runner de integración
puede usar los puertos compartidos. Los temporales privados de este ensayo usan
prefijo `mio-m10-v2-*`; no borrar carpetas de otros trabajos ni directorios calculados
sin verificar su ruta. El resultado público contiene agregados, no claves o rutas
de recuperación privadas. El harness no es una herramienta para recuperar paquetes
del usuario: no añadirle argumentos o bypasses por conveniencia.

Para pruebas dirigidas: desde backend, `node --test test/backup-safety.test.js
test/real-backup.test.js`. C6 obtuvo 20/20, cero fallos/omisiones, con proveedores
simulados. [Evidencia](integracion/m10-c6-pruebas-respaldo.json).

## Operación programada y limitaciones

La configuración real mantiene restricciones de host/base/bucket, secretos
separados y herramientas privadas. El manifest incluye colecciones/índices y objetos;
la ejecución vuelve a comparar la fuente para detectar cambios durante el respaldo.
Eso no es un snapshot transaccional global entre Mongo y Storage; una fuente que
cambia puede impedir completar el paquete. No se escribe ni borra la fuente.

La retención conserva el paquete más reciente por cada uno de siete días distintos,
solo en directorios propios reconocidos. Un resultado `LOCAL_VERIFIED` acredita
integridad de la copia local. `DESKTOP_CLIENT_PENDING` **no prueba carga, acceso o
descarga desde la nube**. C6 no inició tareas programadas ni conectó Drive.

No se han fijado RPO/RTO comprometidos: los segundos del fixture no estiman el
tiempo de recuperación de datos reales. Falta un procedimiento/ejecutor operativo
revisado para paquetes formato 2, verificación de disponibilidad remota y un ensayo
autorizado con una copia real en un destino nuevo aislado. Esa brecha se mantiene
en la matriz aunque el roundtrip sintético del formato haya pasado.

## Guía de incidente pendiente de autorización

Ante un incidente, identificar el paquete y su procedencia, la clave de recuperación
separada y el entorno destino, sin exponerlos. Comprobar integridad y disponibilidad
de una copia independiente antes de planificar escrituras. La recuperación real
debe preservar el origen, rechazar destinos no vacíos y validar BSON, índices,
referencias, totales, archivos y permisos antes de considerar un cambio de servicio.
Si no existe procedimiento aprobado, detenerse y decidirlo con el responsable;
el simulacro DEV no autoriza sobreescrituras, cambios de proveedor o despliegues.

[Matriz](M10-MATRIZ-CUMPLIMIENTO.md), [seguridad](seguridad.md) y
[decisión técnica](decisiones/004-cierre-fase-i.md).
