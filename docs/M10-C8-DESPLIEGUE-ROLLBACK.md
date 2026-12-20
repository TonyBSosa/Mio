# M10-C8 — candidata, despliegue y rollback propuestos

Plan preparado para revisión. **No ejecutado**: no autoriza commit, push, merge,
etiqueta, cambio de variables o despliegue. El responsable debe aprobar el alcance
y el SHA concreto antes de publicar. Mantener independientes main y producción.

## Candidata local y cambios

Rama `codex/m10-cierre`, worktree `D:/VANGUARDIA/MIO/.worktrees/m10-cierre`,
base develop `1602ee77ae40fd3c64ccf0b4e739ecb0ad0e1058`. Conserva C1/C2/C5/C6.
C7 fue aprobado por el responsable; C8 copia su archivo a
`frontend/public/presentacion-mio.html` sin cambiar diseño o contenido.

SHA256 aprobado: `115eb7081c22d99a6e82562c3afb6ac1ba0acf915fdf279efd669617a32a7872`.
Tamaño: 388.100 bytes. `.gitattributes` marca solo ese archivo `-text` para evitar
que otro checkout normalice sus saltos de línea. No cambia estilos, rutas Angular,
modelos o banderas del producto. La copia se incluye mediante los assets existentes.

UX/UI 04C.5 está integrado: original `7c7d9ab`, traslado `38432cf` ancestro de la
base, patch-id estable idéntico y ocho archivos coincidentes. No se reaplica la
rama antigua de Antigravity. [Evidencia](integracion/m10-c8-ux04c5.json).

La candidata todavía no tiene un commit nuevo que pueda desplegarse. La referencia
de revisión es base + archivos locales + [manifiesto](integracion/m10-c8-candidata.json),
no una etiqueta o SHA inventado. La regresión y build se asocian a esos archivos.

## URLs y límites

- DEV sin autenticación: `http://127.0.0.1:4207/presentacion-mio.html`.
- Preview local del build: `http://127.0.0.1:4307/presentacion-mio.html`.
- URL propuesta después de aprobación/despliegue:
  `https://mio-web.onrender.com/presentacion-mio.html`.

«Pública en DEV» significa acceso sin sesión dentro del entorno local. No hay
túnel, nuevo hosting o publicación en Internet. La URL productiva propuesta no se
presenta como activa o comprobada. El HTML es un archivo estático independiente;
no un componente sujeto a guards de Angular. Su extensión también lo separa de
las navegaciones SPA atendidas por el service worker. La PWA de MIO conserva su
política de caché; no se amplía para almacenar datos de negocio o la presentación.

## Secuencia futura, solo tras aprobación explícita

1. Revisar diff completo y salvedades de la matriz. Acordar los commits locales y
   el destino de integración permitido; no fusionar ramas antiguas o main por
   inferencia. Incluir todos los archivos autorizados C1/C2/C5/C6/C8, excluyendo
   `.local`, configuraciones, bases, herramientas, caches e índices Graphify.
2. Crear los commits/PR únicamente con autorización; por defecto PR borrador.
   Confirmar el SHA resultante y su árbol contra la candidata revisada, sin
   autorreferenciar un hash en documentos. Ejecutar/verificar CI de ese SHA y sus
   omisiones; los resultados locales no sustituyen un check remoto nuevo.
3. Justo antes de cualquier publicación, registrar por separado los SHA/artefactos
   que están sirviendo frontend y API, configuración de build y flags aprobados.
   `35f0981` es un antecedente documental, no una comprobación del rollback actual.
   Confirmar acceso al artefacto anterior y que no cambió el entorno desde la revisión.
4. Acordar si se publica solo el frontend/presentación o también el backend C5.
   C8 no necesita una API nueva: si solo se autoriza frontend, no desplegar la API.
   Si se aprueba toda la candidata, revisar por separado los hooks de auditoría C5
   antes de fijar el orden de despliegue. No hay migración ni nuevas colecciones.
5. En los servicios existentes y solo para el SHA aprobado, conservar el despliegue
   automático apagado y las variables vigentes. No copiar `.env.dev`/`.local` ni
   habilitar comercio, multirrol, OAuth o captura externa. El build frontend real
   usa `build:deploy` y PUBLIC_API_URL ya aprobada; el build QA usa API relativa
   para hablar exclusivamente con DEV y no es un bundle para subir a producción.
6. Verificar después de publicar: HTML 200/text-html sin cookie/token, SHA256 igual
   al aprobado, título/token/anclas/imágenes, acceso directo/recarga y aislamiento
   de la SPA. Comprobar salud API, login, rutas privadas, catálogo, reportes y PWA
   conforme al alcance autorizado. No ejecutar smokes con escrituras sobre datos
   reales. Registrar proveedor/entorno y pendientes, no solo un HTTP 200.

## Condiciones de detención

Detener la publicación si falta aprobación/SHA, el artefacto no conserva su hash,
CI falla u omite comprobaciones necesarias, cambia la configuración de producción,
hay pérdida de acceso, errores de sesión/propiedad, PWA no carga su shell o se
necesita modificar el HTML aprobado. No desactivar pruebas, presupuestos o guardas
para completar el despliegue. Los 11 avisos CSS existentes se conservan como deuda;
un error nuevo de compilación no se declara tolerado por esa salvedad.

## Rollback futuro

Ante un fallo del frontend/presentación, detener los despliegues y volver al
artefacto/SHA frontend registrado inmediatamente antes, manteniendo API, variables
y datos. Verificar salud, acceso, rutas privadas y navegación con la versión
repuesta. La presentación puede dejar de existir con el artefacto anterior:
un fallback SPA 200 no debe confundirse con una presentación recuperada.

Comprobar el manifest/versiones del worker y el aviso de actualización existente.
No purgar datos de usuarios ni forzar recargas durante operaciones. La revisión
debe considerar clientes con una versión anterior del shell y recursos en caché.
La política actual no cachea API, pedidos, pagos o comprobantes privados.

Si se requiere revertir también la API, revisar ese cambio con el responsable:
una versión anterior a C5 pierde su guarda ODM de bitácora. No aplicar esa reversión
como efecto automático de un problema estático. No restaurar bases, borrar
auditorías, liberar reservas o cambiar identidades como parte del rollback de código.
La recuperación de datos es un procedimiento distinto y no se autoriza aquí.

## Salvedades que permanecen

Mínimo de 20 entidades **NO ACREDITADO**; pruebas completas productivas y dispositivo
PWA físico pendientes. Correo/Storage real, recuperación operativa de paquetes reales,
sincronización remota y revisión de historial/CI/tag semana-10 conservan sus brechas.
La aprobación de C7 no dispensa esas condiciones ni autoriza publicar.
[Matriz](M10-MATRIZ-CUMPLIMIENTO.md) e [informe C8](M10-C8-VERIFICACION.md).
